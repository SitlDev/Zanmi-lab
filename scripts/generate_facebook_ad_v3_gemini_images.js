const dotenv = require('dotenv');
dotenv.config({ path: 'apps/web/.env.local' });
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
if (!GEMINI_API_KEY) {
    console.error('❌ GEMINI_API_KEY not found in apps/web/.env.local');
    process.exit(1);
}

const outDir = path.resolve('assets/facebook_ads_v3/images');
fs.mkdirSync(outDir, { recursive: true });

const scenes = [
    {
        id: 'scene_1_couple_laughing',
        name: 'Scene 1: Young Couple Laughing Together',
        prompt: 'Cinematic 8k photograph of an attractive young couple laughing and having fun together outdoors during golden hour sunset, genuine heartfelt smiles, holding each other close, romantic chemistry, sun flares, bokeh city background, ultra photorealistic, award winning photography, 9:16 vertical aspect ratio, zero text, zero watermark, clean image'
    },
    {
        id: 'scene_2_older_couple_50s',
        name: 'Scene 2: Older Couple in their 50s Holding Hands',
        prompt: 'Cinematic photorealistic portrait of an elegant, dignified couple in their 50s sitting close together on a beautiful garden terrace, holding hands tenderly, talking and smiling at each other with deep enduring affection, soft afternoon light, timeless love, natural skin textures, highly emotional and warm, 9:16 vertical, zero text, zero watermark'
    },
    {
        id: 'scene_3_man_porch_phone',
        name: 'Scene 3: Man on Porch Typing on Phone & Smiling',
        prompt: 'High end cinematic photograph of a handsome man in his late 20s relaxing on a wooden front porch in warm morning light, holding his smartphone in his hands, typing a message with a happy genuine smile on his face, cozy coffee mug nearby, lush green garden background, shallow depth of field, 9:16 vertical, zero text, zero watermark'
    },
    {
        id: 'scene_4_man_phone_call',
        name: 'Scene 4: Man Talking on Phone Call & Smiling',
        prompt: 'Cinematic medium shot of an attractive man in modern casual clothes leaning comfortably by a sunlit loft window, holding smartphone to his ear on a phone call, laughing genuinely, expressive warm eyes, natural conversation, golden indoor lighting, photorealistic film still, 9:16 vertical, zero text, zero watermark'
    },
    {
        id: 'scene_5_lady_bed_small_box',
        name: 'Scene 5: Lady Getting in Bed with Phone & Small Box',
        prompt: 'Cinematic high-end photograph of a beautiful sensual woman in soft champagne silk sleepwear getting into a luxurious bed with plush pillows and ambient warm lamp lighting, holding a modern smartphone in one hand and reaching for a small sleek luxury matte black jewelry-style box on the bedside table, intimate peaceful nighttime atmosphere, 9:16 vertical, zero text, zero watermark'
    },
    {
        id: 'scene_6_companion_invitation',
        name: 'Scene 6: Radiant Companion Welcoming Viewer',
        prompt: 'Cinematic intimate close-up portrait of a breathtakingly gorgeous, warm AI companion woman with radiant eyes and a gentle alluring smile looking directly into camera, holding her hand softly towards the viewer in a welcoming gesture, soft ambient candlelight, high fashion luxury aesthetic, 9:16 vertical, zero text, zero watermark'
    }
];

async function generateWithGemini(prompt, destPath) {
    const modelName = 'gemini-2.5-flash-image';
    console.log(`\n🎨 Generating via Gemini [${modelName}]:`);
    console.log(`   Prompt: "${prompt.slice(0, 80)}..."`);

    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{
                parts: [{ text: prompt }]
            }]
        })
    });

    const data = await res.json();
    if (!res.ok) {
        throw new Error(`Gemini API error ${res.status}: ${JSON.stringify(data)}`);
    }

    const parts = data.candidates?.[0]?.content?.parts || [];
    const imgPart = parts.find(p => p.inlineData && p.inlineData.data);
    if (!imgPart) {
        throw new Error(`No image data returned from Gemini: ${JSON.stringify(parts)}`);
    }

    const rawBuffer = Buffer.from(imgPart.inlineData.data, 'base64');
    
    // Normalize to exact 1080x1920 (9:16) with sharp
    await sharp(rawBuffer)
        .resize(1080, 1920, { fit: 'cover', position: 'center' })
        .jpeg({ quality: 95 })
        .toFile(destPath);

    console.log(`  ✓ Successfully generated & resized: ${path.basename(destPath)}`);
}

async function main() {
    console.log('===========================================================');
    console.log('🚀 Generating 6 Photorealistic Ad Plates using Gemini AI...');
    console.log('===========================================================');

    for (let i = 0; i < scenes.length; i++) {
        const sc = scenes[i];
        const dest = path.join(outDir, `${sc.id}.jpg`);
        console.log(`\n[${i + 1}/${scenes.length}] ${sc.name}`);

        if (fs.existsSync(dest) && fs.statSync(dest).size > 10000) {
            console.log(`  ⚡ Already exists, skipping: ${path.basename(dest)}`);
            continue;
        }

        let success = false;
        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                await generateWithGemini(sc.prompt, dest);
                success = true;
                break;
            } catch (err) {
                console.error(`  ⚠️ Attempt ${attempt} failed: ${err.message}`);
                if (attempt < 3) await new Promise(r => setTimeout(r, 4000));
            }
        }

        if (!success) {
            console.error(`❌ Failed to generate scene: ${sc.id}`);
            process.exit(1);
        }

        // Small spacing between calls to respect rate limits
        await new Promise(r => setTimeout(r, 2000));
    }

    console.log('\n🎉 ALL 6 GEMINI STARTING PLATES ARE READY!');
    console.log(`Directory: ${outDir}`);
}

main().catch(err => {
    console.error('Fatal execution error:', err);
    process.exit(1);
});
