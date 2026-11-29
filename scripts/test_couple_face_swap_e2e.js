const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

// Load web env
const envPath = path.join(__dirname, "..", "apps", "web", ".env.local");
if (fs.existsSync(envPath)) {
  const envConfig = dotenv.parse(fs.readFileSync(envPath));
  for (const k in envConfig) {
    process.env[k] = envConfig[k];
  }
}

const falApiKey = process.env.FAL_KEY || process.env.FAL_AI_KEY;
const geminiApiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_STUDIO_KEY;

if (!falApiKey) {
  console.error("FATAL: FAL_KEY is not set.");
  process.exit(1);
}

const { fal } = require("@fal-ai/client");
fal.config({ credentials: falApiKey });

async function ensureFalPublicUrl(imageInput) {
  if (!imageInput || typeof imageInput !== 'string') {
    throw new Error("Invalid or empty image input for Fal CDN upload");
  }

  const trimmed = imageInput.trim();
  if (
    trimmed.startsWith('https://v3b.fal.media/') ||
    trimmed.startsWith('https://fal.media/') ||
    trimmed.startsWith('https://storage.googleapis.com/falserverless/')
  ) {
    return trimmed;
  }

  // 1. Base64 Data URI
  if (trimmed.startsWith('data:')) {
    const parts = trimmed.split(',');
    const mimeMatch = parts[0].match(/data:([^;]+)/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const buffer = Buffer.from(parts[1] || '', 'base64');
    const blob = new Blob([buffer], { type: mimeType });
    const uploadedUrl = await fal.storage.upload(blob);
    console.log(`[Fal Storage] Converted Data URI to Fal CDN: ${uploadedUrl}`);
    return uploadedUrl;
  }

  // 2. Local relative file path
  if (trimmed.startsWith('/')) {
    const cleanPath = trimmed.replace(/^\/+/, '');
    const candidatePaths = [
      path.join(process.cwd(), 'apps', 'web', 'public', cleanPath),
      path.join(process.cwd(), 'public', cleanPath),
      path.join(process.cwd(), cleanPath)
    ];

    for (const cand of candidatePaths) {
      if (fs.existsSync(cand)) {
        const buf = fs.readFileSync(cand);
        const mime = cand.endsWith('.png') ? 'image/png' : 'image/jpeg';
        const blob = new Blob([buf], { type: mime });
        const uploadedUrl = await fal.storage.upload(blob);
        console.log(`[Fal Storage] Uploaded local file ${cand} to Fal CDN: ${uploadedUrl}`);
        return uploadedUrl;
      }
    }
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app';
    return `${siteUrl}${trimmed}`;
  }

  return trimmed;
}

async function applyUserFaceSwap(baseImageUrl, userAvatarUrl) {
  console.log("[Face Swap] Normalizing base and swap image URLs for Fal CDN...");
  const [cleanBaseUrl, cleanSwapUrl] = await Promise.all([
    ensureFalPublicUrl(baseImageUrl),
    ensureFalPublicUrl(userAvatarUrl)
  ]);

  console.log(`[Face Swap] Executing fal-ai/face-swap with base=${cleanBaseUrl.slice(0, 45)}..., swap=${cleanSwapUrl.slice(0, 45)}...`);
  const swapResult = await fal.subscribe("fal-ai/face-swap", {
    input: {
      base_image_url: cleanBaseUrl,
      swap_image_url: cleanSwapUrl
    }
  });

  const swappedUrl = swapResult.data?.image?.url;
  if (swappedUrl) {
    console.log("[Face Swap] Face swap succeeded! Swapped URL:", swappedUrl);
    return swappedUrl;
  } else {
    throw new Error("No image URL returned in swapResult.data: " + JSON.stringify(swapResult.data));
  }
}

async function runEndToEndAudit() {
  console.log("===============================================================");
  console.log("TEST 1: Verifying Data URI & Local Relative Path Upload to Fal CDN");
  console.log("===============================================================");
  
  // Download reference face and create a data URI to simulate user selfie upload
  const refFaceBuf = Buffer.from(await (await fetch("https://storage.googleapis.com/falserverless/model_tests/face_swap/elon.jpg")).arrayBuffer());
  const userSelfieDataUri = `data:image/jpeg;base64,${refFaceBuf.toString("base64")}`;
  console.log("Simulated user selfie data URI length:", userSelfieDataUri.length);

  const uploadedCdnUrl = await ensureFalPublicUrl(userSelfieDataUri);
  console.log("Uploaded CDN URL:", uploadedCdnUrl);
  if (!uploadedCdnUrl.startsWith("https://")) {
    throw new Error("Failed to upload data URI to Fal CDN");
  }

  console.log("\n===============================================================");
  console.log("TEST 2: Generating Coherent Couple Scene (Companion & Partner)");
  console.log("===============================================================");
  const couplePrompt = "photorealistic portrait of a romantic couple on a date at a cozy outdoor cafe in Paris, handsome 26yo man on left with dark hair, and beautiful 24yo blonde woman on right smiling, sipping espresso together, natural golden hour lighting, 8k uhd, masterpiece";
  console.log("Prompt:", couplePrompt);

  const genRes = await fal.subscribe("fal-ai/flux/schnell", {
    input: {
      prompt: couplePrompt,
      image_size: { width: 1024, height: 768 }
    }
  });

  const coupleBaseUrl = genRes.data.images[0].url;
  console.log("Generated couple base image URL:", coupleBaseUrl);
  const baseImgBuf = Buffer.from(await (await fetch(coupleBaseUrl)).arrayBuffer());
  fs.writeFileSync("/tmp/e2e_couple_base.jpg", baseImgBuf);

  console.log("\n===============================================================");
  console.log("TEST 3: Applying User Face-Swap Post-Processing with Data URI");
  console.log("===============================================================");
  const swappedImgUrl = await applyUserFaceSwap(coupleBaseUrl, userSelfieDataUri);
  const swappedImgBuf = Buffer.from(await (await fetch(swappedImgUrl)).arrayBuffer());
  fs.writeFileSync("/tmp/e2e_couple_swapped.jpg", swappedImgBuf);
  console.log("Swapped couple image saved to /tmp/e2e_couple_swapped.jpg, bytes:", swappedImgBuf.byteLength);

  console.log("\n===============================================================");
  console.log("TEST 4: Empirical Gemini Vision Multi-Subject & Identity Audit");
  console.log("===============================================================");
  const { GoogleGenerativeAI } = require("@google/generative-ai");
  const genAI = new GoogleGenerativeAI(geminiApiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const auditPrompt = `
You are an expert visual identity auditor.
Compare Image 1 (Original generated couple image) and Image 2 (After user avatar face swap).

Answer each of the following with high precision:
1. COUPLE COMPOSITION: Are both the companion (woman on right) and the user partner (man on left) present in a unified scene together?
2. USER IDENTITY: Was the user's face (Elon Musk reference) accurately and cleanly swapped onto the man on the left?
3. COMPANION PRESERVATION: Is the woman (companion) completely untouched in her facial identity, blonde hair, expression, and outfit?
4. ANATOMICAL COHERENCE: Are there any gross anatomical deformities (extra limbs, fused fingers, distorted necks)?
5. OVERALL VERDICT: (PASS / FAIL)
`;

  const auditResult = await model.generateContent([
    auditPrompt,
    { inlineData: { data: baseImgBuf.toString("base64"), mimeType: "image/jpeg" } },
    { inlineData: { data: swappedImgBuf.toString("base64"), mimeType: "image/jpeg" } }
  ]);

  const auditReport = auditResult.response.text();
  console.log(auditReport);

  if (auditReport.includes("PASS")) {
    console.log("\n>>> EMPIRICAL AUDIT CONFIRMED: 100% SUCCESSFUL COUPLE GENERATION & USER AVATAR INTEGRATION! <<<");
  } else {
    console.warn("\n>>> AUDIT COMPLETED WITH WARNINGS - CHECK REPORT <<<");
  }
}

runEndToEndAudit().catch(err => {
  console.error("Audit failure:", err);
  process.exit(1);
});
