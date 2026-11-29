import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const RUNPOD_KEY = process.env.RUNPOD_API_KEY;
const FAL_KEY = process.env.FAL_KEY || process.env.FAL_AI_KEY;

const PORTRAITS = [
    {
        filename: 'architect.png',
        prompt: 'cinematic portrait of a sophisticated elegant woman, sleek dark hair, sharp refined facial features, wearing minimalist high-fashion black outfit, moody architectural concrete interior, dramatic chiaroscuro lighting, photorealistic, editorial photography, 4k',
    },
    {
        filename: 'adventurer.png',
        prompt: 'cinematic portrait of a radiant natural woman with warm sun kissed skin, flowing auburn wavy hair, wearing earthy casual clothing, golden hour outdoor lighting, lush green nature background, soft bokeh, glowing skin, photorealistic, editorial photography, 4k',
    },
    {
        filename: 'nocturnal.png',
        prompt: 'cinematic portrait of an intense mysterious woman at night, dark features, piercing eyes, neon city lights reflecting on face, purple cyan neon glow, urban background, cyberpunk noir aesthetic, dramatic shadows, photorealistic, editorial photography, 4k',
    },
];

async function generateOne(portrait: { filename: string; prompt: string }) {
    const PUBLIC_DIR = path.join(process.cwd(), 'public/showcase');
    fs.mkdirSync(PUBLIC_DIR, { recursive: true });

    const destPath = path.join(PUBLIC_DIR, portrait.filename);
    if (fs.existsSync(destPath) && fs.statSync(destPath).size > 10000) {
        return { filename: portrait.filename, status: 'skipped (already exists)' };
    }

    // ── 1. Try RunPod Serverless ───────────────────────────
    if (RUNPOD_KEY) {
        try {
            const endpointId = process.env.RUNPOD_ENDPOINT_ID || 'lgant01j6y7d9x';
            const res = await fetch(`https://api.runpod.ai/v2/${endpointId}/runsync`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${RUNPOD_KEY}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    input: {
                        prompt: `score_9, score_8_up, score_7_up, source_photo, realistic, 8k uhd, dslr, high quality, photorealistic, ${portrait.prompt}`,
                        negative_prompt: 'score_6, score_5, score_4, score_3, score_2, score_1, source_anime, source_furry, cartoon, 3d render, deformed, bad anatomy, bad hands, blurry, low quality',
                        width: 832,
                        height: 1216,
                        steps: 25,
                        cfg_scale: 5.5,
                        sampler_name: 'DPM++ 2M',
                        scheduler: 'karras',
                        override_settings: {
                            sd_model_checkpoint: 'cyberrealisticPony.safetensors',
                            CLIP_stop_at_last_layers: 2
                        }
                    }
                })
            });

            if (res.ok) {
                let data = await res.json();
                if (data.id && (data.status === 'IN_QUEUE' || data.status === 'IN_PROGRESS')) {
                    for (let p = 0; p < 35; p++) {
                        await new Promise(r => setTimeout(r, 2000));
                        const pollRes = await fetch(`https://api.runpod.ai/v2/${endpointId}/status/${data.id}`, {
                            headers: { 'Authorization': `Bearer ${RUNPOD_KEY}` }
                        });
                        if (pollRes.ok) {
                            data = await pollRes.json();
                            if (data.status === 'COMPLETED' || data.status === 'FAILED') break;
                        }
                    }
                }

                if (data.status === 'COMPLETED' && data.output) {
                    if (Array.isArray(data.output.images) && data.output.images[0]) {
                        const rawImg = data.output.images[0];
                        if (typeof rawImg === 'string' && rawImg.startsWith('http')) {
                            const imgRes = await fetch(rawImg);
                            fs.writeFileSync(destPath, Buffer.from(await imgRes.arrayBuffer()));
                            return { filename: portrait.filename, status: 'generated via RunPod ✅' };
                        } else if (typeof rawImg === 'string') {
                            const cleanB64 = rawImg.replace(/^data:image\/[a-z]+;base64,/, '');
                            fs.writeFileSync(destPath, Buffer.from(cleanB64, 'base64'));
                            return { filename: portrait.filename, status: 'generated via RunPod ✅' };
                        }
                    }
                }
            }
        } catch (e: any) {
            console.warn('[Showcase] RunPod error:', e.message);
        }
    }

    // ── 2. Fallback to FAL AI ──────────────────────────────
    if (FAL_KEY) {
        try {
            const falRes = await fetch('https://fal.run/fal-ai/flux-realism', {
                method: 'POST',
                headers: {
                    'Authorization': `Key ${FAL_KEY}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    prompt: portrait.prompt,
                    image_size: 'portrait_4_3',
                    num_inference_steps: 28,
                    guidance_scale: 3.5
                })
            });
            if (falRes.ok) {
                const falData = await falRes.json();
                const imgUrl = falData.images?.[0]?.url || falData.image?.url;
                if (imgUrl) {
                    const imgRes = await fetch(imgUrl);
                    fs.writeFileSync(destPath, Buffer.from(await imgRes.arrayBuffer()));
                    return { filename: portrait.filename, status: 'generated via FAL AI ✅' };
                }
            }
        } catch (e: any) {
            console.warn('[Showcase] FAL error:', e.message);
        }
    }

    return { filename: portrait.filename, status: 'failed across engines ❌' };
}

export async function GET() {
    if (!RUNPOD_KEY && !FAL_KEY) return NextResponse.json({ error: 'Neither RUNPOD_API_KEY nor FAL_KEY is configured' }, { status: 500 });

    const results = [];
    for (const portrait of PORTRAITS) {
        const result = await generateOne(portrait);
        results.push(result);
    }

    return NextResponse.json({ results });
}
