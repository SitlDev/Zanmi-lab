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

async function runOptionAE2ETest() {
  console.log("==================================================================");
  console.log("TEST: Option A — Gender-Aware Partner Pre-Generation & Deterministic Swap");
  console.log("==================================================================");

  // 1. Reference User Selfie (Elon Musk reference face for testing)
  const refFaceBuf = Buffer.from(await (await fetch("https://storage.googleapis.com/falserverless/model_tests/face_swap/elon.jpg")).arrayBuffer());
  const userSelfieDataUri = `data:image/jpeg;base64,${refFaceBuf.toString("base64")}`;

  // 2. Sylvia's Reference Avatar (f_20s_14)
  const sylviaLocalPath = path.join(__dirname, "..", "apps", "web", "public", "avatars", "f_20s_14.png");
  if (!fs.existsSync(sylviaLocalPath)) {
    throw new Error(`Sylvia avatar not found at ${sylviaLocalPath}`);
  }
  const sylviaBuf = fs.readFileSync(sylviaLocalPath);
  const sylviaDataUri = `data:image/png;base64,${sylviaBuf.toString("base64")}`;
  console.log("Sylvia avatar loaded:", sylviaLocalPath, "bytes:", sylviaBuf.byteLength);

  // 3. STEP 1: Generate Partner Solo Layer (Gender: Male)
  console.log("\n--- Step 1: Generating Solo Male Partner Body ---");
  const malePartnerPrompt = "photorealistic handsome young man in his 20s, solo 1person, athletic masculine physique, broad shoulders, dark hair, natural skin texture, sitting on right side of a cozy restaurant booth, looking slightly to the left, wearing casual dark sweater, warm ambient lighting, 8k uhd, photorealistic, masterpiece";
  const partnerRes = await fal.subscribe("fal-ai/flux/schnell", {
    input: {
      prompt: malePartnerPrompt,
      image_size: { width: 512, height: 768 }
    }
  });
  const partnerSoloUrl = partnerRes.data.images[0].url;
  console.log("Partner Solo URL:", partnerSoloUrl);

  // 4. STEP 2: Deterministic Solo Face Swap (User Selfie onto Solo Male Partner)
  console.log("\n--- Step 2: Applying Face Swap onto Solo Male Partner Layer ---");
  const swappedPartnerUrl = await applyUserFaceSwap(partnerSoloUrl, userSelfieDataUri);
  console.log("Swapped Partner URL:", swappedPartnerUrl);

  // 5. STEP 3: Generate Sylvia Solo Layer (Companion)
  console.log("\n--- Step 3: Generating Sylvia Solo Companion Layer ---");
  const sylviaPrompt = "photorealistic beautiful 24yo woman with warm brown skin, long wavy black hair, expressive dark brown eyes, radiant smile, solo 1person, sitting on left side of a cozy restaurant booth, looking slightly to the right, wearing elegant dress, warm ambient lighting, 8k uhd, photorealistic, masterpiece";
  const sylviaRes = await fal.subscribe("fal-ai/flux/schnell", {
    input: {
      prompt: sylviaPrompt,
      image_size: { width: 512, height: 768 }
    }
  });
  const sylviaSoloUrl = sylviaRes.data.images[0].url;
  console.log("Sylvia Solo URL:", sylviaSoloUrl);

  // 6. STEP 4: Composite Sylvia (left) + Swapped Partner (right) with Sharp
  console.log("\n--- Step 4: Stitching Composite Canvas with Sharp ---");
  const sharp = require("sharp");
  const [sylviaImgBuf, swappedPartnerBuf] = await Promise.all([
    fetch(sylviaSoloUrl).then(r => r.arrayBuffer()).then(b => Buffer.from(b)),
    fetch(swappedPartnerUrl).then(r => r.arrayBuffer()).then(b => Buffer.from(b))
  ]);

  const [resizedSylvia, resizedPartner] = await Promise.all([
    sharp(sylviaImgBuf).resize(512, 768, { fit: 'cover' }).toBuffer(),
    sharp(swappedPartnerBuf).resize(512, 768, { fit: 'cover' }).toBuffer()
  ]);

  const compositeCanvas = await sharp({
    create: {
      width: 1024,
      height: 768,
      channels: 3,
      background: { r: 25, g: 20, b: 22 }
    }
  })
  .composite([
    { input: resizedSylvia, top: 0, left: 0 },
    { input: resizedPartner, top: 0, left: 512 }
  ])
  .jpeg({ quality: 92 })
  .toBuffer();

  const compositeBase64 = `data:image/jpeg;base64,${compositeCanvas.toString("base64")}`;
  fs.writeFileSync("/tmp/option_a_composite_raw.jpg", compositeCanvas);
  console.log("Raw stitched composite written to /tmp/option_a_composite_raw.jpg");

  // 7. STEP 5: Harmonization Pass (img2img at 0.32 denoise)
  console.log("\n--- Step 5: Scene Harmonization Pass (img2img) ---");
  const harmPrompt = "photorealistic romantic couple together sitting at a cozy restaurant booth, seamless ambient lighting, natural contact shadows, coherent color temperature, highly detailed skin textures, masterpiece, 8k uhd";
  const harmRes = await fetch("https://fal.run/fal-ai/flux/dev/image-to-image", {
    method: "POST",
    headers: { "Authorization": `Key ${falApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      image_url: compositeBase64,
      prompt: harmPrompt,
      strength: 0.32,
      num_inference_steps: 28,
      guidance_scale: 3.5
    })
  });

  let finalCoupleUrl = compositeBase64;
  if (harmRes.ok) {
    const harmData = await harmRes.json();
    if (harmData.images?.[0]?.url) {
      finalCoupleUrl = harmData.images[0].url;
      console.log("Harmonization completed! Final URL:", finalCoupleUrl);
    }
  } else {
    console.warn("Harmonization returned non-200, status:", harmRes.status);
  }

  const finalImgBuf = Buffer.from(await (await fetch(finalCoupleUrl)).arrayBuffer());
  fs.writeFileSync("/tmp/option_a_couple_final.jpg", finalImgBuf);
  console.log("Final couple image saved to /tmp/option_a_couple_final.jpg");

  // 8. STEP 6: Gemini Vision Verification Audit
  console.log("\n==================================================================");
  console.log("STEP 6: Gemini Vision Precision Audit");
  console.log("==================================================================");
  if (geminiApiKey) {
    const { GoogleGenerativeAI } = require("@google/generative-ai");
    const genAI = new GoogleGenerativeAI(geminiApiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const auditPrompt = `
You are an expert visual identity auditor.
Inspect this generated couple image.
1. GENDER COMPOSITION: Is there 1 woman on the left (Sylvia) and 1 man on the right (user partner)?
2. SWAP ACCURACY: Is the user's face (Elon Musk reference) accurately placed on the man on the right, and is Sylvia completely UNTOUCHED by the user's face?
3. COHERENCE: Does the image look like a unified romantic couple photo in a restaurant booth?
4. OVERALL VERDICT: (PASS / FAIL)
`;

    const auditResult = await model.generateContent([
      auditPrompt,
      { inlineData: { data: finalImgBuf.toString("base64"), mimeType: "image/jpeg" } }
    ]);
    const report = auditResult.response.text();
    console.log(report);
  }
}

runOptionAE2ETest().catch(e => {
  console.error("Option A test failed:", e);
  process.exit(1);
});
