const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

const envPath = path.join(__dirname, "..", "apps", "web", ".env.local");
if (fs.existsSync(envPath)) {
  const envConfig = dotenv.parse(fs.readFileSync(envPath));
  for (const k in envConfig) process.env[k] = envConfig[k];
}

const falApiKey = process.env.FAL_KEY || process.env.FAL_AI_KEY;
const geminiApiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_STUDIO_KEY;

const { fal } = require("@fal-ai/client");
fal.config({ credentials: falApiKey });

async function ensureFalPublicUrl(imageInput) {
  if (imageInput.startsWith('data:')) {
    const parts = imageInput.split(',');
    const mimeMatch = parts[0].match(/data:([^;]+)/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const buffer = Buffer.from(parts[1] || '', 'base64');
    const blob = new Blob([buffer], { type: mimeType });
    return await fal.storage.upload(blob);
  }
  return imageInput;
}

async function runCropSwapPasteTest() {
  console.log("==================================================================");
  console.log("TEST: Partner Targeted Pre-Swap via Spatial Crop & Paste-Back");
  console.log("==================================================================");

  // 1. Reference User Selfie (Elon Musk)
  const refFaceBuf = Buffer.from(await (await fetch("https://storage.googleapis.com/falserverless/model_tests/face_swap/elon.jpg")).arrayBuffer());
  const userSelfieDataUri = `data:image/jpeg;base64,${refFaceBuf.toString("base64")}`;

  // 2. Generate Coherent Couple Scene with Sylvia (warm brown skin, dark wavy hair) and Male Partner
  console.log("\n--- Step 1: Generating Coherent Couple Scene (1man on left, 1woman on right) ---");
  const couplePrompt = "photorealistic portrait of a romantic couple on a date at a cozy candlelit restaurant, handsome 26yo athletic man on the left with dark hair in dark sweater with arm around partner, and beautiful 24yo woman with warm brown skin and long wavy black hair on the right (Sylvia) smiling warmly at camera, intimate romantic embrace, natural lighting, 8k uhd, masterpiece";
  
  const genRes = await fal.subscribe("fal-ai/flux/schnell", {
    input: {
      prompt: couplePrompt,
      image_size: { width: 1024, height: 768 }
    }
  });

  const coupleBaseUrl = genRes.data.images[0].url;
  console.log("Generated Couple Base URL:", coupleBaseUrl);
  const baseImgBuf = Buffer.from(await (await fetch(coupleBaseUrl)).arrayBuffer());
  fs.writeFileSync("/tmp/crop_couple_base.jpg", baseImgBuf);

  // 3. Crop Partner's Region (Left half: x=0 to 580, y=0 to 768)
  console.log("\n--- Step 2: Isolating Male Partner's Region (Left Crop) ---");
  const sharp = require("sharp");
  const partnerCropBuf = await sharp(baseImgBuf)
    .extract({ left: 0, top: 0, width: 550, height: 768 })
    .jpeg({ quality: 95 })
    .toBuffer();

  const partnerCropDataUri = `data:image/jpeg;base64,${partnerCropBuf.toString("base64")}`;
  fs.writeFileSync("/tmp/crop_partner_isolated.jpg", partnerCropBuf);
  console.log("Partner isolated crop written to /tmp/crop_partner_isolated.jpg");

  // 4. Face-swap strictly on the partner crop
  console.log("\n--- Step 3: Face-swapping Strictly on the Isolated Partner Crop ---");
  const [cleanCropUrl, cleanSelfieUrl] = await Promise.all([
    ensureFalPublicUrl(partnerCropDataUri),
    ensureFalPublicUrl(userSelfieDataUri)
  ]);

  const swapResult = await fal.subscribe("fal-ai/face-swap", {
    input: {
      base_image_url: cleanCropUrl,
      swap_image_url: cleanSelfieUrl
    }
  });
  const swappedCropUrl = swapResult.data?.image?.url;
  console.log("Swapped partner crop URL:", swappedCropUrl);

  const swappedCropBuf = Buffer.from(await (await fetch(swappedCropUrl)).arrayBuffer());
  const resizedSwappedCrop = await sharp(swappedCropBuf)
    .resize(550, 768, { fit: 'cover' })
    .toBuffer();

  // 5. Composite swapped partner back onto the base image
  console.log("\n--- Step 4: Re-compositing Swapped Partner onto Base Couple Scene ---");
  // Use a soft feather on the right edge of the crop for invisible seam blending
  const maskSvg = Buffer.from(`
    <svg width="550" height="768">
      <defs>
        <linearGradient id="fade" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="80%" stop-color="white" stop-opacity="1"/>
          <stop offset="100%" stop-color="white" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <rect width="550" height="768" fill="url(#fade)" />
    </svg>
  `);

  const featheredCrop = await sharp(resizedSwappedCrop)
    .composite([{ input: maskSvg, blend: 'dest-in' }])
    .png()
    .toBuffer();

  const finalComposite = await sharp(baseImgBuf)
    .composite([{ input: featheredCrop, top: 0, left: 0 }])
    .jpeg({ quality: 95 })
    .toBuffer();

  fs.writeFileSync("/tmp/crop_couple_final.jpg", finalComposite);
  console.log("Final composite image saved to /tmp/crop_couple_final.jpg");

  // 6. Gemini Vision Precision Audit
  console.log("\n==================================================================");
  console.log("STEP 5: Gemini Vision Precision Audit");
  console.log("==================================================================");
  if (geminiApiKey) {
    const { GoogleGenerativeAI } = require("@google/generative-ai");
    const genAI = new GoogleGenerativeAI(geminiApiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const auditPrompt = `
You are an expert visual identity auditor.
Compare Image 1 (Original generated couple image) and Image 2 (After targeted partner face swap).
1. COUPLE COMPOSITION: Are both the companion (Sylvia on right) and the user partner (man on left) present in a unified, natural couple scene?
2. USER IDENTITY: Was the user's face (Elon Musk reference) accurately and cleanly swapped onto the man on the left?
3. COMPANION PRESERVATION: Is Sylvia on the right completely untouched in her face, hair, and expression?
4. SEAM & BLENDING: Is the transition between the left and right halves completely seamless and invisible?
5. OVERALL VERDICT: (PASS / FAIL)
`;

    const auditResult = await model.generateContent([
      auditPrompt,
      { inlineData: { data: baseImgBuf.toString("base64"), mimeType: "image/jpeg" } },
      { inlineData: { data: finalComposite.toString("base64"), mimeType: "image/jpeg" } }
    ]);
    const report = auditResult.response.text();
    console.log(report);
  }
}

runCropSwapPasteTest().catch(e => {
  console.error("Test failed:", e);
  process.exit(1);
});
