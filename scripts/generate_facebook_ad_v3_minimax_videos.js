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

const imagesDir = path.resolve('assets/facebook_ads_v3/images');
const clipsDir = path.resolve('assets/facebook_ads_v3/clips');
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
        } else {
            console.log(`  -> Poll status HTTP ${statusRes.status}`);
        }
    }

    throw new Error(`Timeout waiting for Minimax completion`);
}

const sceneClips = [
    {
        image: 'scene_1_couple_laughing.jpg',
        output: 'clip_scene_1.mp4',
        name: 'Scene 1: Young Couple Laughing Together',
        prompt: 'Young attractive couple having fun and laughing together, gentle camera push in, sunlight glinting, natural smiles and eye contact, highly realistic cinematic motion, 4k 60fps'
    },
    {
        image: 'scene_2_older_couple_50s.jpg',
        output: 'clip_scene_2.mp4',
        name: 'Scene 2: Older Couple in 50s Holding Hands',
        prompt: 'Older couple in their 50s talking and smiling warmly, holding hands tenderly, subtle gentle breeze in hair, slow cinematic pan, heartfelt emotion, realistic motion'
    },
    {
        image: 'scene_3_man_porch_phone.jpg',
        output: 'clip_scene_3.mp4',
        name: 'Scene 3: Man on Porch Typing & Smiling',
        prompt: 'Handsome man on porch typing on his smartphone with thumbs, looking up and smiling warmly, relaxed breathing, gentle camera dolly, photorealistic motion'
    },
    {
        image: 'scene_4_man_phone_call.jpg',
        output: 'clip_scene_4.mp4',
        name: 'Scene 4: Man Talking on Phone Call',
        prompt: 'Man talking on cell phone, laughing genuinely, nodding, expressive cheerful eyes, natural head movement, realistic video'
    },
    {
        image: 'scene_5_lady_bed_small_box.jpg',
        output: 'clip_scene_5.mp4',
        name: 'Scene 5: Lady Getting in Bed with Phone & Small Box',
        prompt: 'Sensual beautiful woman in silk sleepwear getting under luxury bed sheets, setting smartphone and small luxury discreet box on bedside, gentle soft smile, cinematic evening lighting'
    },
    {
        image: 'scene_6_companion_invitation.jpg',
        output: 'clip_scene_6.mp4',
        name: 'Scene 6: Radiant Companion Invitation',
        prompt: 'Gorgeous radiant companion woman looking into camera, soft warm smile, gently reaching hand forward in invitation, blinking naturally, cinematic subtle motion'
    }
];

async function main() {
    console.log('===========================================================');
    console.log('🎬 Generating 6 High-Definition Minimax AI Video Clips (V3)...');
    console.log('===========================================================');

    for (let i = 0; i < sceneClips.length; i++) {
        const item = sceneClips[i];
        const imagePath = path.join(imagesDir, item.image);
        const destVideo = path.join(clipsDir, item.output);

        console.log(`\n[${i + 1}/${sceneClips.length}] Processing ${item.name}`);

        if (fs.existsSync(destVideo) && fs.statSync(destVideo).size > 500000) {
            console.log(`  ⚡ Already exists (${fs.statSync(destVideo).size} bytes), skipping: ${item.output}`);
            continue;
        }

        try {
            const videoUrl = await generateMinimaxClip(imagePath, item.prompt);
            console.log(`📥 Downloading video from ${videoUrl} -> ${item.output}`);
            await downloadFile(videoUrl, destVideo);
            console.log(`✓ Saved ${destVideo} (${fs.statSync(destVideo).size} bytes)`);
        } catch (err) {
            console.error(`❌ Failed to generate video for ${item.name}:`, err.message);
            process.exit(1);
        }

        // Brief pause between requests
        await new Promise(r => setTimeout(r, 4000));
    }

    console.log('\n🎉 ALL 6 MINIMAX VIDEO CLIPS ARE READY!');
    console.log(`Directory: ${clipsDir}`);
}

main().catch(err => {
    console.error('Fatal Minimax runner error:', err);
    process.exit(1);
});
