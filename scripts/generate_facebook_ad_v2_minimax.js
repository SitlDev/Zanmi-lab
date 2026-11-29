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

const clipsDir = path.resolve('assets/facebook_ads_v2/clips');
fs.mkdirSync(clipsDir, { recursive: true });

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

async function generateMinimaxClip(imagePath, prompt, endpoint = "fal-ai/minimax/video-01/image-to-video") {
    if (!fs.existsSync(imagePath)) {
        throw new Error(`Image not found: ${imagePath}`);
    }

    console.log(`\n🎬 Submitting to Fal.ai Minimax: ${path.basename(imagePath)}`);
    console.log(`   Prompt: "${prompt}"`);

    const imgBuffer = fs.readFileSync(imagePath);
    const imageUri = `data:image/jpeg;base64,${imgBuffer.toString('base64')}`;

    const payload = {
        prompt: prompt,
        image_url: imageUri,
        prompt_optimizer: true
    };

    const submitRes = await fetch(`https://queue.fal.run/${endpoint}`, {
        method: "POST",
        headers: {
            "Authorization": `Key ${falKey}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
    });

    if (!submitRes.ok) {
        const errText = await submitRes.text();
        throw new Error(`Fal.ai submission failed (${submitRes.status}): ${errText}`);
    }

    const submitData = await submitRes.json();
    console.log(`✓ Job submitted: ${submitData.request_id}`);

    const statusUrl = submitData.status_url || `https://queue.fal.run/${endpoint}/requests/${submitData.request_id}/status`;
    const responseUrl = submitData.response_url || `https://queue.fal.run/${endpoint}/requests/${submitData.request_id}`;

    const startTime = Date.now();
    while (Date.now() - startTime < 600000) {
        await new Promise(r => setTimeout(r, 8000));

        const statusRes = await fetch(statusUrl, {
            headers: { "Authorization": `Key ${falKey}` }
        });

        if (statusRes.ok) {
            const statusData = await statusRes.json();
            console.log(`  -> Status: ${statusData.status} (${Math.round((Date.now() - startTime) / 1000)}s elapsed)`);

            if (statusData.status === "COMPLETED") {
                const finalRes = await fetch(responseUrl, {
                    headers: { "Authorization": `Key ${falKey}` }
                });
                const finalData = await finalRes.json();
                const videoUrl = finalData.video?.url || finalData.output?.url;
                if (!videoUrl) {
                    throw new Error(`No video URL found in response: ${JSON.stringify(finalData)}`);
                }
                return videoUrl;
            } else if (statusData.status === "FAILED") {
                throw new Error(`Minimax generation failed: ${JSON.stringify(statusData)}`);
            }
        }
    }

    throw new Error('Timed out waiting for Fal.ai Minimax generation');
}

const scenes = [
    {
        id: 'scene_1_hook',
        cleanBase: path.resolve('assets/facebook_ads_v2/clean_plates/clean_scene_1.jpg'),
        prompt: 'Cinematic slow push-in portrait of a gorgeous 24-year-old woman looking directly into camera with soft, compassionate eyes, gentle head tilt and warm smile, natural breathing, subtle wind in hair, cozy sunlight, 8k photorealistic.',
        outFile: path.resolve('assets/facebook_ads_v2/clips/scene_1.mp4')
    },
    {
        id: 'scene_2_memory',
        cleanBase: path.resolve('assets/facebook_ads_v2/clean_plates/clean_scene_2.jpg'),
        prompt: 'First person POV hands holding modern smartphone, subtle gentle thumb movement, soft glowing phone screen displaying active chat, warm sunset light streaming across room, natural cinematic motion, 8k uhd.',
        outFile: path.resolve('assets/facebook_ads_v2/clips/scene_2.mp4')
    },
    {
        id: 'scene_3_voice',
        cleanBase: path.resolve('assets/facebook_ads_v2/clean_plates/clean_scene_3.jpg'),
        prompt: 'Happy young man holding phone on call laughing genuinely with pure joy, natural head movement, realistic smile, cozy indoor lighting, 8k uhd photorealistic video.',
        outFile: path.resolve('assets/facebook_ads_v2/clips/scene_3.mp4')
    },
    {
        id: 'scene_4_intimacy',
        cleanBase: path.resolve('assets/facebook_ads_v2/clean_plates/clean_scene_4.jpg'),
        prompt: 'Attractive woman comfortably lounging on sofa looking at phone and smiling softly at camera, sleek smart hardware device on the wooden table with soft indicator glow, cozy evening lamp light, subtle natural breathing, 8k photorealistic.',
        outFile: path.resolve('assets/facebook_ads_v2/clips/scene_4.mp4')
    },
    {
        id: 'scene_5_hero',
        cleanBase: path.resolve('assets/facebook_ads_v2/clean_plates/clean_scene_5.jpg'),
        prompt: 'Radiant smiling woman reaching her hand forward towards the camera in a warm inviting connection, glowing golden hour flare, gentle hair motion, 8k cinematic.',
        outFile: path.resolve('assets/facebook_ads_v2/clips/scene_5.mp4')
    }
];

async function main() {
    console.log('🚀 Starting Clean Base Minimax Video Generation (Companions + Users with Phones)...');

    const forceRegen = process.argv.includes('--force');

    for (let i = 0; i < scenes.length; i++) {
        const sc = scenes[i];
        console.log(`\n======================================================`);
        console.log(`▶ V2 Scene ${i + 1}/5: ${sc.id}`);
        console.log(`======================================================`);

        if (!forceRegen && fs.existsSync(sc.outFile) && fs.statSync(sc.outFile).size > 100000) {
            console.log(`⏩ Clip already exists: ${sc.outFile} (use --force to overwrite), skipping.`);
            continue;
        }

        try {
            const vidUrl = await generateMinimaxClip(sc.cleanBase, sc.prompt);
            console.log(`⬇️ Downloading video from ${vidUrl}...`);
            await downloadFile(vidUrl, sc.outFile);
            console.log(`✓ Saved clip to ${sc.outFile} (${fs.statSync(sc.outFile).size} bytes)`);
        } catch (e) {
            console.error(`❌ Error on ${sc.id}:`, e);
            throw e;
        }
    }

    console.log('\n======================================================');
    console.log('🎉 ALL 5 CLEAN V2 MINIMAX CLIPS GENERATED SUCCESSFULLY!');
    console.log('======================================================');
}

main().catch(err => {
    console.error('Fatal execution error:', err);
    process.exit(1);
});
