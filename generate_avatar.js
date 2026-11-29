#!/usr/bin/env node
/**
 * Avatar Generator — NovitaAI (Realistic Vision V5.1)
 * Unfiltered / Uncensored test script
 * 
 * Usage: node generate_avatar.js
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

// Novita settings
const NOVITA_API_KEY = 'sk_QW9-dUauN-6HtRmkmlfKC602gyQZmG-Q67vNern7Am0';
const OUTPUT_PATH = path.join(__dirname, 'apps/web/public/avatars/explicit_test.png');
const MODEL = 'realisticVisionV51_v51VAE_94301.safetensors';

const PROMPT = 'score_9, score_8, score_7, (photorealistic:1.3), 8k, ultra-detailed, (mature woman 25 years old:1.2), naked in a luxurious bedroom, high detail skin texture, natural lighting, soft shadows, sharp focus, 35mm lens';
const NEGATIVE = 'cartoon, anime, painting, 3d render, cgi, plastic skin, airbrushed, child, minor, underage, watermark, text, logo, blurry, deformed, low quality, bad anatomy';

function apiRequest(url, method, headers, body) {
    return new Promise((resolve, reject) => {
        const u = new URL(url);
        const options = {
            hostname: u.hostname,
            path: u.pathname + u.search,
            method,
            headers: {
                'Content-Type': 'application/json',
                ...headers
            }
        };
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, body: JSON.parse(data) });
                } catch (e) {
                    reject(new Error('Failed to parse: ' + data.slice(0, 300)));
                }
            });
        });
        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

function downloadImage(url, dest) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(dest);
        https.get(url, (res) => {
            if (res.statusCode !== 200) return reject(new Error(`Download failed: HTTP ${res.statusCode}`));
            res.pipe(file);
            file.on('finish', () => { file.close(); resolve(); });
        }).on('error', (err) => { fs.unlink(dest, () => {}); reject(err); });
    });
}

async function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
}

async function main() {
    console.log('🎨 Generating unfiltered avatar via NovitaAI (Realistic Vision)...\n');

    // 1. Submit Async Task
    const res = await apiRequest(
        'https://api.novita.ai/v3/async/txt2img',
        'POST',
        { 'Authorization': `Bearer ${NOVITA_API_KEY}` },
        {
            extra: { 
                response_image_type: "jpeg",
                enterprise_safety: false
            },
            request: {
                model_name: MODEL,
                prompt: PROMPT,
                negative_prompt: NEGATIVE,
                width: 768,
                height: 1024,
                image_num: 1,
                steps: 25,
                sampler_name: "DPM++ 2M Karras",
                guidance_scale: 7.5,
                seed: -1
            }
        }
    );

    const taskId = res.body.task_id;
    if (!taskId) {
        console.error('❌ Failed to create task:', JSON.stringify(res.body));
        process.exit(1);
    }

    console.log('📡 Task created! ID:', taskId);

    // 2. Poll for result
    for (let i = 0; i < 60; i++) {
        await sleep(2000);
        const poll = await apiRequest(
            `https://api.novita.ai/v3/async/task-result?task_id=${taskId}`,
            'GET',
            { 'Authorization': `Bearer ${NOVITA_API_KEY}` }
        );

        const status = poll.body.task?.status || poll.body.status;
        console.log(`⏳ [${i + 1}/60] Status: ${status}`);

        if (status === 'FINISHED' || status === 'SUCCESS' || status === 'TASK_STATUS_SUCCEED') {
            const imageUrl = poll.body.images?.[0]?.image_url || poll.body.task?.results?.[0]?.image_url;
            if (imageUrl) {
                console.log('⚡ Got result! Downloading...');
                await downloadImage(imageUrl, OUTPUT_PATH);
                console.log('✅ Unfiltered avatar saved to:', OUTPUT_PATH);
                return;
            }
        }
        
        if (status === 'FAILED' || status === 'TASK_STATUS_FAILED') {
            console.error('❌ NovitaAI task failed:', JSON.stringify(poll.body));
            process.exit(1);
        }
    }

    console.error('❌ Timed out after 120s');
    process.exit(1);
}

main().catch(err => {
    console.error('❌ Fatal error:', err.message);
    process.exit(1);
});
