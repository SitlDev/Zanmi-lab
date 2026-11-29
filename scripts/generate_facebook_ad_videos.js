const dotenv = require('dotenv');
dotenv.config({ path: '/Users/amn/Documents/GitHub/Claude/VirtualHeart/apps/web/.env.local' });
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const falKey = process.env.FAL_KEY || process.env.FAL_AI_KEY;
if (!falKey) {
    console.error('❌ FAL_KEY not found in .env.local');
    process.exit(1);
}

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

async function generateFalVideo(imageUrl, prompt, endpoint = "fal-ai/minimax/video-01/image-to-video") {
    console.log(`[Fal AI] Submitting to ${endpoint}...`);
    
    let bodyPayload = {
        prompt: prompt,
        image_url: imageUrl
    };

    const submitRes = await fetch(`https://queue.fal.run/${endpoint}`, {
        method: "POST",
        headers: {
            "Authorization": `Key ${falKey}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify(bodyPayload)
    });

    if (!submitRes.ok) {
        const errTxt = await submitRes.text();
        throw new Error(`FAL AI submission failed HTTP ${submitRes.status}: ${errTxt}`);
    }

    const submitData = await submitRes.json();
    const requestId = submitData.request_id;
    const responseUrl = submitData.response_url || `https://queue.fal.run/${endpoint}/requests/${requestId}`;
    const statusUrl = submitData.status_url || `https://queue.fal.run/${endpoint}/requests/${requestId}/status`;

    console.log(`[Fal AI] Request ID: ${requestId}`);

    for (let i = 0; i < 90; i++) {
        await new Promise(r => setTimeout(r, 4000));
        const statusRes = await fetch(statusUrl, {
            headers: { "Authorization": `Key ${falKey}` }
        });
        if (statusRes.ok) {
            const statusData = await statusRes.json();
            console.log(`[Fal AI] Polling (${i + 1}/90): status = ${statusData.status}`);
            if (statusData.status === "COMPLETED") {
                const resultRes = await fetch(responseUrl, {
                    headers: { "Authorization": `Key ${falKey}` }
                });
                if (resultRes.ok) {
                    const resultData = await resultRes.json();
                    const vidUrl = resultData.video?.url || resultData.videos?.[0]?.url || resultData.video_url || resultData.file?.url;
                    if (vidUrl) {
                        return { success: true, url: vidUrl };
                    }
                }
            } else if (statusData.status === "FAILED") {
                throw new Error(`FAL AI video generation failed: ${JSON.stringify(statusData)}`);
            }
        }
    }
    throw new Error('Timed out waiting for Fal AI video generation');
}

async function main() {
    console.log('🚀 Starting Facebook Ad Video Generation via Fal AI...');

    const targetDirs = [
        path.resolve('assets/facebook_ads/videos'),
        path.resolve('facebook_marketing_assets'),
        path.resolve('apps/web/public/assets/facebook')
    ];

    for (const dir of targetDirs) {
        fs.mkdirSync(dir, { recursive: true });
    }

    const videoAds = [
        {
            filename: 'ad_video_1_deep_connection_sylvia.mp4',
            prompt: 'cinematic motion portrait of a gorgeous 26-year-old woman in cozy evening candlelight, subtle natural smile, direct eye contact with the viewer, soft gentle breathing, cinematic lighting, 8k uhd photorealistic, warm romantic connection',
            imagePath: '/Users/amn/Documents/GitHub/Claude/VirtualHeart/assets/facebook_ads/images/ad_1_deep_connection_1x1.jpg'
        },
        {
            filename: 'ad_video_2_voice_call_speaking.mp4',
            prompt: 'cinematic motion portrait of a beautiful woman speaking warmly with natural subtle expressions, eye contact, cozy atmospheric room lighting, photorealistic 8k video',
            imagePath: '/Users/amn/Documents/GitHub/Claude/VirtualHeart/assets/facebook_ads/images/ad_2_realtime_voice_1x1.jpg'
        },
        {
            filename: 'ad_video_3_couple_video_moment.mp4',
            prompt: 'cinematic vertical video of an affectionate couple on a twilight balcony overlooking city lights, gentle warm embrace, laughing softly together, golden hour glow, 8k uhd photorealistic',
            imagePath: '/Users/amn/Documents/GitHub/Claude/VirtualHeart/assets/facebook_ads/images/ad_4_video_moments_story_9x16.jpg'
        }
    ];

    for (const ad of videoAds) {
        console.log(`\n🎬 Starting: ${ad.filename}`);
        if (!fs.existsSync(ad.imagePath)) {
            console.error(`❌ Image not found: ${ad.imagePath}`);
            continue;
        }

        const imgBuffer = fs.readFileSync(ad.imagePath);
        const imageUri = `data:image/jpeg;base64,${imgBuffer.toString('base64')}`;

        try {
            const res = await generateFalVideo(imageUri, ad.prompt);
            console.log(`✓ Video generated: ${res.url}`);

            const primaryDest = path.join(targetDirs[0], ad.filename);
            console.log(`⬇️ Downloading to ${primaryDest}...`);
            await downloadFile(res.url, primaryDest);
            console.log(`✓ Saved ${primaryDest}`);

            // Copy to secondary target directories
            for (let i = 1; i < targetDirs.length; i++) {
                const secondaryDest = path.join(targetDirs[i], ad.filename);
                fs.copyFileSync(primaryDest, secondaryDest);
                console.log(`✓ Synchronized to ${secondaryDest}`);
            }
        } catch (e) {
            console.error(`❌ Error generating ${ad.filename}:`, e);
        }
    }

    console.log('\n================================================================');
    console.log('🎉 ALL FACEBOOK AD VIDEOS GENERATED AND SAVED TO ASSETS!');
    console.log('================================================================');
}

main();
