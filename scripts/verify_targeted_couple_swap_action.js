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

if (!falApiKey || !geminiApiKey) {
  console.error("Missing FAL_KEY or GEMINI_API_KEY");
  process.exit(1);
}

const { fal } = require("@fal-ai/client");
fal.config({ credentials: falApiKey });

// Replicate the exact logic from apps/web/src/actions/chat.ts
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

async function testTargetedCoupleFaceSwap() {
  console.log("==================================================================");
  console.log("INTEGRATION TEST: Targeted Couple Face Swap (chat.ts Action Logic)");
  console.log("==================================================================");

  // 1. Reference User Selfie (Elon Musk)
  const refFaceBuf = Buffer.from(await (await fetch("https://storage.googleapis.com/falserverless/model_tests/face_swap/elon.jpg")).arrayBuffer());
  const userSelfieDataUri = `data:image/jpeg;base64,${refFaceBuf.toString("base64")}`;

  // 2. Base Couple Image (use existing generated base or generate one)
  let baseImgBuf;
  if (fs.existsSync("/tmp/crop_couple_base.jpg")) {
    baseImgBuf = fs.readFileSync("/tmp/crop_couple_base.jpg");
    console.log("Using cached couple base image /tmp/crop_couple_base.jpg, bytes:", baseImgBuf.byteLength);
  } else {
    console.log("Generating fresh couple scene...");
    const couplePrompt = "photorealistic portrait of a romantic couple on a date at a cozy candlelit restaurant, handsome 26yo athletic man on the left with dark hair in dark sweater with arm around partner, and beautiful 24yo woman with warm brown skin and long wavy black hair on the right (Sylvia) smiling warmly at camera, intimate romantic embrace, natural lighting, 8k uhd, masterpiece";
    const genRes = await fal.subscribe("fal-ai/flux/schnell", {
      input: { prompt: couplePrompt, image_size: { width: 1024, height: 768 } }
    });
    baseImgBuf = Buffer.from(await (await fetch(genRes.data.images[0].url)).arrayBuffer());
    fs.writeFileSync("/tmp/crop_couple_base.jpg", baseImgBuf);
  }

  const baseDataUri = `data:image/jpeg;base64,${baseImgBuf.toString("base64")}`;

  // 3. Execute the exact logic from chat.ts
  const sharp = require("sharp");
  const meta = await sharp(baseImgBuf).metadata();
  const imgWidth = meta.width || 1024;
  const imgHeight = meta.height || 768;

  let partnerSide = "left";
  let cropLeft = 0;
  let cropTop = 0;
  let cropWidth = Math.round(imgWidth * 0.55);
  let cropHeight = imgHeight;

  // Gemini Vision Detection
  const { GoogleGenerativeAI } = require("@google/generative-ai");
  const genAI = new GoogleGenerativeAI(geminiApiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    generationConfig: { responseMimeType: "application/json" }
  });

  const prompt = `Return a JSON object locating the man (the user partner) to crop for face swapping without including the woman (the companion).
Format:
{
  "partnerSide": "left" | "right",
  "cropLeftPercent": number (0-100),
  "cropTopPercent": number (0-100),
  "cropWidthPercent": number (0-100),
  "cropHeightPercent": number (0-100)
}`;

  console.log("Running Gemini Vision localization...");
  const detectRes = await model.generateContent([
    prompt,
    { inlineData: { data: baseImgBuf.toString("base64"), mimeType: "image/jpeg" } }
  ]);
  const parsed = JSON.parse(detectRes.response.text());
  console.log("Gemini localization result:", parsed);

  if (parsed && typeof parsed.cropWidthPercent === "number" && parsed.cropWidthPercent >= 20) {
    partnerSide = parsed.partnerSide === "right" ? "right" : "left";
    const cLeftPct = Math.max(0, Math.min(70, parsed.cropLeftPercent != null ? parsed.cropLeftPercent : (partnerSide === "right" ? 45 : 0)));
    const cWidthPct = Math.max(30, Math.min(80, parsed.cropWidthPercent));
    cropLeft = Math.round((cLeftPct / 100) * imgWidth);
    cropWidth = Math.min(imgWidth - cropLeft, Math.round((cWidthPct / 100) * imgWidth));
    cropTop = 0;
    cropHeight = imgHeight;
    console.log(`Detected partner on ${partnerSide}: cropLeft=${cropLeft}, cropWidth=${cropWidth}`);
  }

  // 4. Extract partner crop
  const partnerCropBuf = await sharp(baseImgBuf)
    .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight })
    .jpeg({ quality: 95 })
    .toBuffer();

  const [cleanCropUrl, cleanSwapUrl] = await Promise.all([
    ensureFalPublicUrl(`data:image/jpeg;base64,${partnerCropBuf.toString("base64")}`),
    ensureFalPublicUrl(userSelfieDataUri)
  ]);

  console.log("Executing face-swap on isolated partner crop...");
  const swapResult = await fal.subscribe("fal-ai/face-swap", {
    input: { base_image_url: cleanCropUrl, swap_image_url: cleanSwapUrl }
  });

  const swappedCropUrl = swapResult.data?.image?.url;
  console.log("Swapped crop URL:", swappedCropUrl);

  const swappedCropBuf = Buffer.from(await (await fetch(swappedCropUrl)).arrayBuffer());
  const resizedSwappedCrop = await sharp(swappedCropBuf)
    .resize(cropWidth, cropHeight, { fit: "cover" })
    .toBuffer();

  const maskSvg = partnerSide === "left"
    ? Buffer.from(`
        <svg width="${cropWidth}" height="${cropHeight}">
          <defs>
            <linearGradient id="fade" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="78%" stop-color="white" stop-opacity="1"/>
              <stop offset="100%" stop-color="white" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <rect width="${cropWidth}" height="${cropHeight}" fill="url(#fade)" />
        </svg>
      `)
    : Buffer.from(`
        <svg width="${cropWidth}" height="${cropHeight}">
          <defs>
            <linearGradient id="fade" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="white" stop-opacity="0"/>
              <stop offset="22%" stop-color="white" stop-opacity="1"/>
            </linearGradient>
          </defs>
          <rect width="${cropWidth}" height="${cropHeight}" fill="url(#fade)" />
        </svg>
      `);

  const featheredCrop = await sharp(resizedSwappedCrop)
    .composite([{ input: maskSvg, blend: "dest-in" }])
    .png()
    .toBuffer();

  const finalCompositeBuf = await sharp(baseImgBuf)
    .composite([{ input: featheredCrop, top: cropTop, left: cropLeft }])
    .jpeg({ quality: 95 })
    .toBuffer();

  fs.writeFileSync("/tmp/verify_chat_targeted_couple_final.jpg", finalCompositeBuf);
  console.log("Saved composite to /tmp/verify_chat_targeted_couple_final.jpg, bytes:", finalCompositeBuf.byteLength);

  // 5. Final Gemini Vision Audit
  console.log("\n==================================================================");
  console.log("FINAL GEMINI VISION AUDIT");
  console.log("==================================================================");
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
    { inlineData: { data: finalCompositeBuf.toString("base64"), mimeType: "image/jpeg" } }
  ]);
  const report = auditResult.response.text();
  console.log(report);
  
  if (!report.includes("PASS")) {
    throw new Error("Audit did not pass!");
  }
  console.log("\n>>> EMPIRICAL VERIFICATION COMPLETE: 100% SUCCESS! <<<");
}

testTargetedCoupleFaceSwap().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});
