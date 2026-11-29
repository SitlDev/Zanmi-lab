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

const clipsDir = path.resolve('assets/facebook_ads/clips');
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
        const errTxt = await submitRes.text();
        throw new Error(`FAL AI submission failed HTTP ${submitRes.status}: ${errTxt}`);
    }

    const submitData = await submitRes.json();
    const requestId = submitData.request_id;
    const statusUrl = submitData.status_url || `https://queue.fal.run/fal-ai/minimax/requests/${requestId}/status`;
    const responseUrl = submitData.response_url || `https://queue.fal.run/fal-ai/minimax/requests/${requestId}`;

    console.log(`📋 Queued Minimax Request ID: ${requestId}`);

    for (let i = 0; i < 90; i++) {
        await new Promise(r => setTimeout(r, 5000));
        const statusRes = await fetch(statusUrl, {
            headers: { "Authorization": `Key ${falKey}` }
        });

        if (statusRes.ok) {
            const statusData = await statusRes.json();
            console.log(`⏳ Minimax Polling (${(i + 1) * 5}s): status = ${statusData.status}`);

            if (statusData.status === "COMPLETED") {
                const resultRes = await fetch(responseUrl, {
                    headers: { "Authorization": `Key ${falKey}` }
                });

                if (resultRes.ok) {
                    const resultData = await resultRes.json();
                    const vidUrl = resultData.video?.url || resultData.videos?.[0]?.url || resultData.video_url || resultData.file?.url;
                    if (vidUrl) {
                        return vidUrl;
                    }
                }
            } else if (statusData.status === "FAILED") {
                throw new Error(`Minimax generation failed: ${JSON.stringify(statusData)}`);
            }
        }
    }

    throw new Error('Timed out waiting for Fal.ai Minimax generation');
}

const scenes = [
    {
        id: 'scene_1',
        storyboard: path.resolve('assets/facebook_ads/storyboards/storyboard_scene_1.jpg'),
        prompt: 'Cinematic dynamic camera motion, beautiful woman with subtle natural smile making intimate eye contact with viewer, gentle breathing and hair movement, warm candlelight glow, photorealistic 8k video.',
        outFile: path.resolve('assets/facebook_ads/clips/scene_1.mp4')
    },
    {
        id: 'scene_2',
        storyboard: path.resolve('assets/facebook_ads/storyboards/storyboard_scene_2.jpg'),
        prompt: 'Smooth cinematic camera push-in on mobile app interface, glowing memory indicator lights, subtle floating particles, premium glassmorphism depth, 8k vertical video.',
        outFile: path.resolve('assets/facebook_ads/clips/scene_2.mp4')
    },
    {
        id: 'scene_3',
        storyboard: path.resolve('assets/facebook_ads/storyboards/storyboard_scene_3.jpg'),
        prompt: 'Dynamic pulsing audio waveform visualizer expanding outwards with smooth holographic glow, gentle ambient motion on the live voice call interface, 8k crisp details.',
        outFile: path.resolve('assets/facebook_ads/clips/scene_3.mp4')
    },
    {
        id: 'scene_4',
        storyboard: path.resolve('assets/facebook_ads/storyboards/storyboard_scene_4.jpg'),
        prompt: 'Sleek luxury camera sweep across tactile hardware cards and glowing encrypted shield lock emblem, subtle atmospheric lighting shift, 8k cinematic motion.',
        outFile: path.resolve('assets/facebook_ads/clips/scene_4.mp4')
    },
    {
        id: 'scene_5',
        storyboard: path.resolve('assets/facebook_ads/storyboards/storyboard_scene_5.jpg'),
        prompt: 'Radiant glowing heart emblem pulsing with energy, gentle shimmer on the call to action button, bright professional branding animation, 8k video.',
        outFile: path.resolve('assets/facebook_ads/clips/scene_5.mp4')
    }
];

async function main() {
    console.log('🚀 Starting 5-Scene Minimax Hailuo Video Generation via Fal.ai...');

    for (let i = 0; i < scenes.length; i++) {
        const sc = scenes[i];
        console.log(`\n======================================================`);
        console.log(`▶ Scene ${i + 1}/5: ${sc.id}`);
        console.log(`======================================================`);

        if (fs.existsSync(sc.outFile) && fs.statSync(sc.outFile).size > 100000) {
            console.log(`⏩ Clip already generated: ${sc.outFile} (${fs.statSync(sc.outFile).size} bytes), skipping.`);
            continue;
        }

        try {
            const vidUrl = await generateMinimaxClip(sc.storyboard, sc.prompt);
            console.log(`⬇️ Downloading video from ${vidUrl}...`);
            await downloadFile(vidUrl, sc.outFile);
            console.log(`✓ Saved clip to ${sc.outFile} (${fs.statSync(sc.outFile).size} bytes)`);
        } catch (e) {
            console.error(`❌ Error on ${sc.id}:`, e);
            throw e;
        }
    }

    console.log('\n======================================================');
    console.log('🎉 ALL 5 MINIMAX SCENE CLIPS GENERATED SUCCESSFULLY!');
    console.log('======================================================');
}

main().catch(err => {
    console.error('Fatal execution error:', err);
    process.exit(1);
});
