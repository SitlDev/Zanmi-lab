const dotenv = require('dotenv');
dotenv.config({ path: 'apps/web/.env.local' });
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const falKey = process.env.FAL_KEY || process.env.FAL_AI_KEY;
if (!falKey) {
    console.error('❌ FAL_KEY not found in .env.local');
    process.exit(1);
}

const outDir = path.resolve('assets/facebook_ads_v2/raw_portraits');
fs.mkdirSync(outDir, { recursive: true });

async function downloadFile(url, destPath) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(destPath);
        const client = url.startsWith('https') ? https : http;
        client.get(url, (response) => {
            if (response.statusCode === 301 || response.statusCode === 302) {
                return downloadFile(response.headers.location, destPath).then(resolve).catch(reject);
            }
            if (response.statusCode !== 200) {
                return reject(new Error(`Failed to download ${url}: status code ${response.statusCode}`));
            }
            response.pipe(file);
            file.on('finish', () => {
                file.close(() => resolve(destPath));
            });
        }).on('error', (err) => {
            fs.unlink(destPath, () => {});
            reject(err);
        });
    });
}

async function generateFluxImage(prompt, outPath, imageSize = "portrait_16_9") {
    console.log(`🎨 Generating fresh AI portrait: "${prompt.substring(0, 60)}..."`);
    
    const submitRes = await fetch("https://queue.fal.run/fal-ai/flux/schnell", {
        method: "POST",
        headers: {
            "Authorization": `Key ${falKey}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            prompt: prompt,
            image_size: imageSize,
            num_images: 1,
            enable_safety_checker: false
        })
    });

    if (!submitRes.ok) {
        const err = await submitRes.text();
        throw new Error(`Fal Flux submit failed: ${err}`);
    }

    const data = await submitRes.json();
    const requestId = data.request_id;
    const statusUrl = data.status_url || `https://queue.fal.run/fal-ai/flux/requests/${requestId}/status`;
    const responseUrl = data.response_url || `https://queue.fal.run/fal-ai/flux/requests/${requestId}`;

    for (let i = 0; i < 30; i++) {
        await new Promise(r => setTimeout(r, 2000));
        const sRes = await fetch(statusUrl, { headers: { "Authorization": `Key ${falKey}` } });
        if (sRes.ok) {
            const sData = await sRes.json();
            if (sData.status === "COMPLETED") {
                const rRes = await fetch(responseUrl, { headers: { "Authorization": `Key ${falKey}` } });
                const rData = await rRes.json();
                const imgUrl = rData.images?.[0]?.url;
                if (imgUrl) {
                    await downloadFile(imgUrl, outPath);
                    console.log(`  ✓ Saved fresh image: ${outPath} (${fs.statSync(outPath).size} bytes)`);
                    return outPath;
                }
            } else if (sData.status === "FAILED") {
                throw new Error(`Fal Flux generation failed: ${JSON.stringify(sData)}`);
            }
        }
    }
    throw new Error('Timed out generating Flux image');
}

const portraitPrompts = [
    {
        id: 'scene_1_hook',
        prompt: 'cinematic close-up portrait of an enchanting 24-year-old woman looking straight at camera with soft gentle smile and warm empathetic eyes, cozy warm sunlight streaming in, natural realistic skin texture, 8k uhd photorealistic, cinematic shallow depth of field',
        file: path.join(outDir, 'portrait_1_hook.jpg')
    },
    {
        id: 'scene_2_memory',
        prompt: 'cinematic first person POV looking down at hands holding a modern smartphone in a cozy aesthetic living room at sunset, the smartphone screen clearly displays a sleek messaging app with an avatar photo of a lovely companion and glowing text bubbles, natural atmospheric lighting, candid photorealistic, 8k uhd',
        file: path.join(outDir, 'portrait_2_memory.jpg')
    },
    {
        id: 'scene_3_voice',
        prompt: 'cinematic portrait of a person holding their smartphone on speakerphone while laughing warmly, phone screen shows an active incoming call with glowing waveform, warm apartment interior at evening, cozy ambient lighting, authentic candid moment, 8k uhd',
        file: path.join(outDir, 'portrait_3_voice.jpg')
    },
    {
        id: 'scene_4_intimacy',
        prompt: 'cinematic medium shot of an attractive woman lounging comfortably on sofa in mood lighting, holding a phone and smiling warmly at camera, intimate cozy ambiance, soft warm tones, 8k photorealistic',
        file: path.join(outDir, 'portrait_4_intimacy.jpg')
    },
    {
        id: 'scene_5_hero',
        prompt: 'radiant cinematic portrait of a stunning smiling companion reaching her hand forward towards the viewer with an inviting warm smile, golden hour backlight, cinematic flare, 8k uhd photorealistic',
        file: path.join(outDir, 'portrait_5_hero.jpg')
    }
];

async function main() {
    console.log('🚀 Generating 5 100% Brand-New Clean Base Visuals (Users + Phones + Companions)...');
    for (const p of portraitPrompts) {
        // Always generate fresh images
        await generateFluxImage(p.prompt, p.file);
    }
    console.log('🎉 ALL 5 FRESH BASE IMAGES GENERATED SUCCESSFULLY!');
}

main().catch(err => {
    console.error('Fatal portrait generation error:', err);
    process.exit(1);
});
