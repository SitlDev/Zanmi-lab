"use server";

import { sql } from '@/lib/db';
import { resolveCompanionIdForWrite, activePartnerIdSql } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';
import { promptDepictsNudity } from '@/lib/explicit-intent';
import { executeUserProfileUpdate } from '@/lib/user-profile';
import { screenPromptForMinors } from '@/lib/image-safety';

/**
 * Universal portrait renderer:
 * Priority cascade: #1 ModelsLab (Juggernaut XL Ragnarok) -> #2 RunPod -> #3 FAL AI -> #4 Segmind
 */
async function renderAvatarPortrait(fullPrompt: string, negativePrompt: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
    const modelslabKey = process.env.MODELSLAB_API_KEY;
    const runpodKey = process.env.RUNPOD_API_KEY;
    const falKey = process.env.FAL_KEY || process.env.FAL_AI_KEY;
    const segmindKey = process.env.SEGMIND_API_KEY;

    // ── 1. ModelsLab #1 Primary (Juggernaut XL Ragnarok) ──────────────────────
    if (modelslabKey) {
        try {
            console.log('[AvatarGen] Attempting ModelsLab Juggernaut XL portrait...');
            const res = await fetch("https://modelslab.com/api/v6/images/text2img", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    key: modelslabKey,
                    model_id: "juggernaut-xl-ragnarok",
                    prompt: `photorealistic portrait, 8k uhd, dslr, high quality, ${fullPrompt}`,
                    negative_prompt: negativePrompt,
                    width: "768",
                    height: "1024",
                    samples: "1",
                    num_inference_steps: "30",
                    safety_checker: "no",
                    enhance_prompt: "no",
                    guidance_scale: 7.0
                }),
                signal: AbortSignal.timeout(30000)
            });
            if (res.ok) {
                const data = await res.json();
                const imgUrl = data.output?.[0] || data.future_links?.[0];
                if (imgUrl) {
                    const fetchRes = await fetch(imgUrl);
                    if (fetchRes.ok) {
                        return {
                            buffer: Buffer.from(await fetchRes.arrayBuffer()),
                            mimeType: 'image/jpeg'
                        };
                    }
                }
            }
        } catch (e: any) {
            console.warn('[AvatarGen] ModelsLab attempt failed:', e.message);
        }
    }

    // ── 2. RunPod #2 Backup (CyberRealistic Pony / Pony V6 XL) ────────────────
    if (runpodKey) {
        const endpointId = process.env.RUNPOD_CYBERREALISTIC_ENDPOINT_ID || process.env.RUNPOD_ENDPOINT_ID || 'lgant01j6y7d9x';
        try {
            console.log(`[AvatarGen] Attempting RunPod CyberRealistic Pony on ${endpointId}...`);
            const enhancedPrompt = `score_9, score_8_up, score_7_up, source_photo, realistic, 8k uhd, dslr, high quality, photorealistic, ${fullPrompt}`.slice(0, 1024);
            const enhancedNegative = `score_6, score_5, score_4, score_3, score_2, score_1, source_anime, cartoon, deformed, ${negativePrompt}`.slice(0, 1024);

            const res = await fetch(`https://api.runpod.ai/v2/${endpointId}/runsync`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${runpodKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    input: {
                        prompt: enhancedPrompt,
                        negative_prompt: enhancedNegative,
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
                let jobData = await res.json();
                if (jobData.id && (jobData.status === 'IN_QUEUE' || jobData.status === 'IN_PROGRESS')) {
                    for (let p = 0; p < 35; p++) {
                        await new Promise(r => setTimeout(r, 2000));
                        const pollRes = await fetch(`https://api.runpod.ai/v2/${endpointId}/status/${jobData.id}`, {
                            headers: { 'Authorization': `Bearer ${runpodKey}` }
                        });
                        if (pollRes.ok) {
                            jobData = await pollRes.json();
                            if (jobData.status === 'COMPLETED' || jobData.status === 'FAILED') break;
                        }
                    }
                }

                if (jobData.status === 'COMPLETED' && jobData.output) {
                    let rawImageBuffer: Buffer | null = null;
                    if (Array.isArray(jobData.output.images) && jobData.output.images[0]) {
                        const rawImg = jobData.output.images[0];
                        if (typeof rawImg === 'string' && rawImg.startsWith('http')) {
                            const fetchRes = await fetch(rawImg);
                            if (fetchRes.ok) rawImageBuffer = Buffer.from(await fetchRes.arrayBuffer());
                        } else if (typeof rawImg === 'string') {
                            const cleanB64 = rawImg.replace(/^data:image\/[a-z]+;base64,/, '');
                            rawImageBuffer = Buffer.from(cleanB64, 'base64');
                        }
                    } else if (jobData.output.image_url) {
                        const fetchRes = await fetch(jobData.output.image_url);
                        if (fetchRes.ok) rawImageBuffer = Buffer.from(await fetchRes.arrayBuffer());
                    }
                    if (rawImageBuffer) return { buffer: rawImageBuffer, mimeType: 'image/png' };
                }
            }
        } catch (runpodErr: any) {
            console.warn('[AvatarGen] RunPod attempt failed:', runpodErr.message);
        }
    }

    // ── 3. FAL AI #3 Backup (Flux Realism) ────────────────────────────────────
    if (falKey) {
        try {
            console.log('[AvatarGen] Attempting FAL AI fallback for avatar portrait...');
            const falRes = await fetch('https://fal.run/fal-ai/flux-realism', {
                method: 'POST',
                headers: {
                    'Authorization': `Key ${falKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    prompt: fullPrompt,
                    image_size: 'portrait_4_3',
                    num_inference_steps: 28,
                    guidance_scale: 3.5,
                    enable_safety_checker: false
                })
            });

            if (falRes.ok) {
                const falData = await falRes.json();
                const imgUrl = falData.images?.[0]?.url || falData.image?.url;
                if (imgUrl) {
                    const fetchRes = await fetch(imgUrl);
                    if (fetchRes.ok) {
                        return {
                            buffer: Buffer.from(await fetchRes.arrayBuffer()),
                            mimeType: 'image/jpeg'
                        };
                    }
                }
            }
        } catch (falErr: any) {
            console.warn('[AvatarGen] FAL AI fallback failed:', falErr.message);
        }
    }

    // ── 4. Segmind #4 Backup ──────────────────────────────────────────────────
    if (segmindKey) {
        try {
            console.log('[AvatarGen] Attempting Segmind fallback for avatar portrait...');
            const segmindRes = await fetch('https://api.segmind.com/v1/sdxl1.0-txt2img', {
                method: 'POST',
                headers: {
                    'x-api-key': segmindKey,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    prompt: `photorealistic, ultra high res RAW photo, 8k uhd, ${fullPrompt}`,
                    negative_prompt: negativePrompt,
                    samples: 1,
                    scheduler: 'dpmpp_2m',
                    num_inference_steps: 25,
                    guidance_scale: 6.0,
                    seed: Math.floor(Math.random() * 1000000000),
                    img_width: 832,
                    img_height: 1216,
                    base64: true
                })
            });

            if (segmindRes.ok) {
                const segData = await segmindRes.json();
                if (segData.image) {
                    return {
                        buffer: Buffer.from(segData.image, 'base64'),
                        mimeType: 'image/jpeg'
                    };
                }
            }
        } catch (segErr: any) {
            console.warn('[AvatarGen] Segmind fallback failed:', segErr.message);
        }
    }

    return null;
}

/**
 * Generates a custom avatar portrait from a user-written description.
 * Persists the resulting image to media table and stores the durable URL
 * in the partners table (custom_avatar_url).
 */
export async function generateCustomAvatar(
    description: string,
    gender: 'f' | 'm' | 'nb' = 'f'
): Promise<{ success: boolean; url?: string; error?: string; isLocked?: boolean }> {
    if (!description.trim()) return { success: false, error: 'Please describe your partner.' };

    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Unauthorized.' };

    const screen = await screenPromptForMinors(description);
    if (screen.blocked) {
        return { success: false, error: screen.reason || 'Avatar description contains prohibited content.' };
    }

    // Build a portrait-optimised prompt from the user's description
    const gLower = String(gender || 'f').toLowerCase();
    const isMale = gLower === 'm' || gLower === 'male' || gLower.startsWith('m');
    const isNB = gLower === 'nb' || gLower === 'non-binary' || gLower.includes('fluid') || gLower.startsWith('non');

    const genderHint = isMale ? 'handsome man' : isNB ? 'androgynous person' : 'beautiful woman';

    // ── BASE anatomy — always injected (clothed or not) ──────────────────────
    const baseAnatomy = isMale
        ? [
            "male body",
            "angular jaw, masculine facial structure, pronounced brow",
            "broad shoulders, wide clavicle, muscular neck",
            "flat chest, defined pectoral muscles",
            "toned abs, narrow waist, masculine torso",
            "narrow male hips, male pelvis structure",
            "muscular thighs, defined calves, masculine legs",
            "male physique, testosterone-typical proportions"
          ].join(", ")
        : isNB
        ? [
            "androgynous body",
            "soft neutral facial features",
            "slender shoulders, slim neck",
            "flat or lightly defined chest",
            "slim waist, natural proportioned torso",
            "natural proportioned hips",
            "slim thighs, lean legs, consistent body structure"
          ].join(", ")
        : [
            "female body",
            "soft feminine facial features, delicate jaw, full lips",
            "feminine neck, slender shoulders",
            "full natural breasts, realistic breast shape",
            "soft curved waist, hourglass silhouette, feminine abdomen",
            "wide feminine hips, female pelvis, round buttocks",
            "feminine inner thighs, smooth legs, female physique"
          ].join(", ");

    // ── EXPLICIT anatomy — only added when description implies nudity ─────────
    // Shared nudity check (lib/explicit-intent): 'bare'/'intimate'/'exposed' alone no longer add genital anatomy.
    const isNudeScene = promptDepictsNudity(description) || /\b(erotic|nsfw)\b/i.test(description);
    const explicitAnatomy = isNudeScene
        ? isMale
            ? [
                "correct male genitalia",
                "anatomically accurate penis",
                "scrotum, testicles",
                "male pubic region, male perineum",
                "anatomically accurate male anatomy"
              ].join(", ")
            : isNB
            ? "anatomically consistent genitalia matching body type"
            : [
                "correct female genitalia",
                "anatomically accurate vulva, labia majora, labia minora",
                "clitoris, clitoral hood",
                "female pubic region",
                "anatomically accurate female anatomy"
              ].join(", ")
        : '';

    const fullPrompt = [
        `photorealistic portrait of a single ${genderHint}, one person, solo subject`,
        description.trim(),
        baseAnatomy,
        explicitAnatomy || null,
        'looking at camera, soft studio lighting, sharp focus, bokeh background, high fidelity, 8k, cinematic'
    ].filter(Boolean).join(', ');

    const genderNegative = isMale
        ? 'female, woman, girl, breasts, female body, feminine facial features, female chest, dress, skirt, female face, long feminine hair, makeup'
        : isNB
        ? ''
        : 'male, man, boy, facial hair, beard, stubble, male body, masculine facial features, male chest';

    const negativePrompt = [
        genderNegative,
        'child, minor, underage, baby face, teenager, youthful teen',
        'cruelty, gore, blood, violence, weapon, injury, animal abuse, horror, grotesque, terrorism',
        'cartoon, anime, painting, 3d render, cgi, blurry, watermark, text, signature',
        'two heads, duplicate face, cloned face, multiple people, two bodies, duplicate torso, mirrored person',
        'wrong genitalia for gender, male chest on female body, female chest on male body, extra breasts, three breasts',
        'deformed, ugly, bad anatomy, bad proportions, missing limbs, extra limbs, disjointed limbs, fused limbs',
        'mutated hands, extra fingers, fewer fingers, malformed limbs',
        'poorly drawn face, poorly drawn hands, weird eyes, artifacts on skin, unnatural, cropped, low quality, worst quality, jpeg artifacts, glitch'
    ].filter(Boolean).join(', ');


    try {
        const rendered = await renderAvatarPortrait(fullPrompt, negativePrompt);
        if (!rendered) {
            return { success: false, error: 'Avatar generation failed across all available rendering pipelines. Please try again.' };
        }

        const fileName = `avatars/custom_${user.id}_${Date.now()}.${rendered.mimeType.includes('png') ? 'png' : 'jpg'}`;
        const avatarPartnerId = await resolveCompanionIdForWrite(user.id);
        const rows = await sql`
            INSERT INTO media (filename, content_type, data, user_id, partner_id)
            VALUES (${fileName}, ${rendered.mimeType}, ${rendered.buffer}, ${user.id}, ${avatarPartnerId})
            RETURNING id
        `;
        const mediaId = rows[0].id;
        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || '';
        const durableUrl = `${siteUrl}/api/media/${mediaId}`;
        console.log('[CustomAvatar] Avatar successfully created and stored:', durableUrl);

        // Persist durable URL to database
        await saveCustomAvatarUrl(durableUrl, user.id);
        return { success: true, url: durableUrl };

    } catch (err: any) {
        console.error('[CustomAvatar] Exception:', err.message);
        return { success: false, error: err.message };
    }
}

/**
 * Generates a user's own avatar (profile photo / likeness anchor) from a simple description.
 * Enforces adult 21+ characteristics, saves image to media storage, and updates user profile.
 */
export async function generateUserAvatar(
    description: string,
    gender: 'f' | 'm' | 'nb' = 'm'
): Promise<{ success: boolean; url?: string; error?: string }> {
    if (!description.trim()) return { success: false, error: 'Please describe your desired avatar.' };

    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Unauthorized.' };

    const screen = await screenPromptForMinors(description);
    if (screen.blocked) {
        return { success: false, error: screen.reason || 'Avatar description contains prohibited content.' };
    }

    const gLower = String(gender || 'm').toLowerCase();
    const isMale = gLower === 'm' || gLower === 'male' || gLower.startsWith('m');
    const isNB = gLower === 'nb' || gLower === 'non-binary' || gLower.includes('fluid') || gLower.startsWith('non');
    const genderHint = isMale ? 'handsome adult man' : isNB ? 'adult androgynous person' : 'attractive adult woman';

    const fullPrompt = [
        `photorealistic portrait photograph of a 25-year-old adult ${genderHint}, mature adult facial features, single solo person`,
        description.trim(),
        'looking directly into camera, eye level, natural smile, natural skin texture, soft ambient lighting, high resolution, sharp focus, 8k uhd, cinematic portrait'
    ].filter(Boolean).join(', ');

    const genderNegative = isMale
        ? 'female, woman, girl, breasts, dress, skirt, female face, long feminine hair, makeup'
        : isNB
        ? ''
        : 'male, man, boy, facial hair, beard, stubble, male body, male chest';

    const negativePrompt = [
        genderNegative,
        'child, minor, underage, baby face, teenager, youthful teen',
        'cruelty, gore, blood, violence, weapon, injury, animal abuse, horror, grotesque, terrorism',
        'cartoon, anime, 3d render, illustration, drawing, painting, blurry, watermark, signature',
        'two heads, duplicate face, cloned face, multiple people',
        'deformed, bad eyes, extra eyes, bad anatomy, low quality'
    ].filter(Boolean).join(', ');

    try {
        const rendered = await renderAvatarPortrait(fullPrompt, negativePrompt);
        if (!rendered) {
            return { success: false, error: 'Avatar generation failed across all available rendering pipelines. Please try again.' };
        }

        const fileName = `avatars/user_${user.id}_${Date.now()}.${rendered.mimeType.includes('png') ? 'png' : 'jpg'}`;
        const rows = await sql`
            INSERT INTO media (filename, content_type, data, user_id)
            VALUES (${fileName}, ${rendered.mimeType}, ${rendered.buffer}, ${user.id})
            RETURNING id
        `;
        const mediaId = rows[0].id;
        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || '';
        const durableUrl = `${siteUrl}/api/media/${mediaId}`;

        // Update user profile metadata
        await executeUserProfileUpdate(user.id, {
            selfie_image: durableUrl,
            canonical_reference_url: durableUrl,
        });

        return { success: true, url: durableUrl };
    } catch (err: any) {
        console.error('[UserAvatar] Exception:', err.message);
        return { success: false, error: err.message };
    }
}

async function saveCustomAvatarUrl(url: string, userId: string) {
    try {
        const result = await sql`
            UPDATE partners
            SET custom_avatar_url = ${url}
            WHERE user_id = ${userId} AND id = ${activePartnerIdSql(userId)}
        `;
        if ((result as any).count === 0) {
            // Normal during onboarding: the companion row is created by savePartnerProfile, which picks up
            // this portrait (client-sent URL, or the newest avatars/custom_<userId>_* media row).
            console.log('[CustomAvatar] No companion row yet; the portrait will be attached when onboarding saves the companion');
        }
    } catch (err: any) {
        console.error('[CustomAvatar] Failed to save URL to DB:', err.message);
    }
}

/**
 * Upload a user-provided image file.
 * Stores in database media storage (replaces Vercel Blob).
 */
export async function uploadImageAction(formData: FormData) {
    const file = formData.get('file') as File;
    if (!file) return { success: false, error: 'No file provided' };

    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Unauthorized' };

    try {
        const fileBuffer = await file.arrayBuffer();
        const extension = file.name.split('.').pop() || 'jpg';
        const contentType = file.type || 'image/jpeg';
        const fileName = `chat-images/${user.id}_${Date.now()}.${extension}`;
        const uploadPartnerId = await resolveCompanionIdForWrite(user.id);

        const rows = await sql`
            INSERT INTO media (filename, content_type, data, user_id, partner_id)
            VALUES (${fileName}, ${contentType}, ${Buffer.from(fileBuffer)}, ${user.id}, ${uploadPartnerId})
            RETURNING id
        `;
        const mediaId = rows[0].id;
        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || '';
        const url = `${siteUrl}/api/media/${mediaId}`;
        
        return { success: true, url };
    } catch (err: any) {
        console.error('[Upload] Database media upload failed:', err.message);
        return { success: false, error: err.message };
    }
}
