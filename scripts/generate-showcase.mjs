#!/usr/bin/env node
/**
 * Generate showcase portrait images using NovitaAI and save to public/showcase/
 */

import fs from 'fs';
import path from 'path';
import https from 'https';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '../apps/web/public/showcase');
const API_KEY = process.env.NOVITA_API_KEY || 'sk_QW9-dUauN-6HtRmkmlfKC602gyQZmG-Q67vNern7Am0';

const PORTRAITS = [
    {
        filename: 'architect.png',
        prompt: 'cinematic portrait of a sophisticated elegant woman, sleek dark hair, sharp refined facial features, wearing minimalist high-fashion black outfit, moody architectural concrete interior, dramatic chiaroscuro lighting, photorealistic, editorial photography, 4k',
        negative: 'cartoon, anime, illustration, deformed, ugly, blurry, low quality',
    },
    {
        filename: 'adventurer.png',
        prompt: 'cinematic portrait of a radiant natural woman with warm sun-kissed skin, flowing auburn wavy hair, wearing earthy casual clothing, golden hour outdoor lighting, lush green nature background, soft bokeh, glowing skin, photorealistic, editorial photography, 4k',
        negative: 'cartoon, anime, illustration, deformed, ugly, blurry, low quality',
    },
    {
        filename: 'nocturnal.png',
        prompt: 'cinematic portrait of an intense mysterious woman at night, dark features, piercing eyes, neon city lights reflecting on face, purple cyan magenta neon glow, rain-slicked urban background, cyberpunk noir aesthetic, dramatic shadows, photorealistic, editorial photography, 4k',
        negative: 'cartoon, anime, illustration, deformed, ugly, blurry, low quality',
    },
];

async function post(url, body) {
    return new Promise((resolve, reject) => {
        const data = JSON.stringify(body);
        const opts = {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${API_KEY}`,
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(data),
            },
        };
        const req = https.request(url, opts, (res) => {
            let buf = '';
            res.on('data', d => buf += d);
            res.on('end', () => {
                try { resolve(JSON.parse(buf)); } catch { resolve(buf); }
            });
        });
        req.on('error', reject);
        req.write(data);
        req.end();
    });
}

async function get(url) {
    return new Promise((resolve, reject) => {
        https.get(url, { headers: { 'Authorization': `Bearer ${API_KEY}` } }, (res) => {
            let buf = '';
            res.on('data', d => buf += d);
            res.on('end', () => {
                try { resolve(JSON.parse(buf)); } catch { resolve(buf); }
            });
        }).on('error', reject);
    });
}

async function downloadFile(url, dest) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(dest);
        https.get(url, (res) => {
            if (res.statusCode === 301 || res.statusCode === 302) {
                return downloadFile(res.headers.location, dest).then(resolve).catch(reject);
            }
            res.pipe(file);
            file.on('finish', () => file.close(resolve));
        }).on('error', (err) => { fs.unlink(dest, () => {}); reject(err); });
    });
}

async function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
}

async function generateImage(portrait) {
    console.log(`\n🎨 Generating: ${portrait.filename}`);

    // Submit task
    const task = await post('https://api.novita.ai/v3/async/txt2img', {
        extra: {
            response_image_type: 'jpeg',
            enterprise_safety: false,
        },
        request: {
            model_name: 'epicphotogasm_xPlusPlus_135412.safetensors',
            prompt: portrait.prompt,
            negative_prompt: portrait.negative,
            width: 512,
            height: 768,
            steps: 25,
            guidance_scale: 7.5,
            sampler_name: 'DPM++ 2M Karras',
            image_num: 1,
            seed: -1,
        },
    });

    if (!task.task_id) {
        console.error('  ❌ Failed to submit task:', JSON.stringify(task));
        return false;
    }

    console.log(`  ⏳ Task submitted: ${task.task_id}`);

    // Poll for result
    for (let i = 0; i < 30; i++) {
        await sleep(3000);
        const result = await get(`https://api.novita.ai/v3/async/task-result?task_id=${task.task_id}`);

        if (result.task?.status === 'TASK_STATUS_SUCCEED') {
            const imgUrl = result.images_encoded?.[0]
                ? `data:image/png;base64,${result.images_encoded[0]}`
                : result.images?.[0]?.image_url;

            if (result.images_encoded?.[0]) {
                // base64 — write directly
                const destPath = path.join(PUBLIC_DIR, portrait.filename);
                fs.writeFileSync(destPath, Buffer.from(result.images_encoded[0], 'base64'));
                console.log(`  ✅ Saved: ${destPath}`);
                return true;
            } else if (result.images?.[0]?.image_url) {
                const destPath = path.join(PUBLIC_DIR, portrait.filename);
                await downloadFile(result.images[0].image_url, destPath);
                console.log(`  ✅ Saved: ${destPath}`);
                return true;
            }
        } else if (result.task?.status === 'TASK_STATUS_FAILED') {
            console.error('  ❌ Task failed:', result.task.reason);
            return false;
        }

        process.stdout.write(`  ⏳ Polling... (${(i + 1) * 3}s)\r`);
    }

    console.error('  ❌ Timed out');
    return false;
}

async function main() {
    fs.mkdirSync(PUBLIC_DIR, { recursive: true });
    console.log(`📂 Output: ${PUBLIC_DIR}`);

    for (const portrait of PORTRAITS) {
        const destPath = path.join(PUBLIC_DIR, portrait.filename);
        if (fs.existsSync(destPath) && fs.statSync(destPath).size > 10000) {
            console.log(`⏭  ${portrait.filename} — already exists, skipping`);
            continue;
        }
        await generateImage(portrait);
    }

    console.log('\n✨ Done!\n');
}

main().catch(console.error);
