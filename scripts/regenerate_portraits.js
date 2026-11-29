#!/usr/bin/env node
/**
 * Portrait Regeneration Script — Batch Mode
 * 
 * Regenerates the first 5 avatar portraits for each gender/age combination
 * based on the deterministic visual anchors.
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const NOVITA_API_KEY = process.env.NOVITA_API_KEY || 'sk_QW9-dUauN-6HtRmkmlfKC602gyQZmG-Q67vNern7Am0';
const MODEL = 'realisticVisionV51_v51VAE_94301.safetensors';
const AVATARS_DIR = path.join(__dirname, '../apps/web/public/avatars');

// FULL ANCHOR TABLE (Mating accurately with core/constants/avatar-visuals.ts)
const VISUAL_ANCHORS = {
    // ── FEMALE 18-19 ─────────────────────
    'f_18_19_1':  { skin: 'pale ivory skin', hair: 'platinum blonde hair', hairStyle: 'long straight', eyes: 'blue eyes', face: 'soft round face, delicate features', body: 'slender', age: '18 year old' },
    'f_18_19_2':  { skin: 'warm tan skin', hair: 'chestnut brown hair', hairStyle: 'long wavy with bangs', eyes: 'hazel eyes', face: 'heart-shaped face, dimples', body: 'petite', age: '19 year old' },
    'f_18_19_3':  { skin: 'medium brown skin', hair: 'black curly hair', hairStyle: 'natural afro style', eyes: 'dark brown eyes', face: 'oval face, full lips', body: 'curvy', age: '18 year old' },
    'f_18_19_4':  { skin: 'light olive skin', hair: 'dark black hair', hairStyle: 'shoulder length bob', eyes: 'green eyes', face: 'sharp angular features', body: 'slender', age: '19 year old' },
    'f_18_19_5':  { skin: 'fair skin with freckles', hair: 'strawberry blonde hair', hairStyle: 'messy ponytail', eyes: 'blue-grey eyes', face: 'round face, button nose', body: 'athletic', age: '18 year old' },
    // ── FEMALE 20s ───────────────────────
    'f_20s_1':  { skin: 'fair porcelain skin', hair: 'light golden blonde', hairStyle: 'long luxurious waves', eyes: 'piercing blue eyes', face: 'classic oval face, refined profile', body: 'slender', age: '24 year old' },
    'f_20s_2':  { skin: 'medium olive skin', hair: 'mahogany brown hair', hairStyle: 'straight long hair', eyes: 'amber eyes', face: 'defined cheekbones, high brow', body: 'toned and athletic', age: '26 year old' },
    'f_20s_3':  { skin: 'warm golden skin', hair: 'dark espresso hair', hairStyle: 'high fashion bun', eyes: 'dark brown eyes', face: 'striking angular features', body: 'modelesque slim', age: '23 year old' },
    'f_20s_4':  { skin: 'deep ebony skin', hair: 'black natural coils', hairStyle: 'braided crown', eyes: 'warm brown eyes', face: 'round face, radiant smile', body: 'voluptuous', age: '25 year old' },
    'f_20s_5':  { skin: 'light tan skin', hair: 'honey blonde highlights', hairStyle: 'beach waves', eyes: 'sea green eyes', face: 'soft features, freckled nose', body: 'petite', age: '22 year old' },
    // ── FEMALE 30s ───────────────────────
    'f_30s_1':  { skin: 'fair ivory skin', hair: 'raven black hair', hairStyle: 'sleek shoulder-length cut', eyes: 'intense grey eyes', face: 'mature refined oval face', body: 'elegant slender', age: '34 year old' },
    'f_30s_2':  { skin: 'warm honey skin', hair: 'caramel brown hair', hairStyle: 'long soft layers', eyes: 'warm hazel eyes', face: 'kind features, subtle laugh lines', body: 'soft curvy', age: '32 year old' },
    'f_30s_3':  { skin: 'medium olive skin', hair: 'dark wavy hair', hairStyle: 'undone messy waves', eyes: 'dark espresso eyes', face: 'sophisticated angular face', body: 'fit and toned', age: '36 year old' },
    'f_30s_4':  { skin: 'deep brown skin', hair: 'natural black hair', hairStyle: 'elegant twist-out', eyes: 'dark chocolate eyes', face: 'strong cheekbones, beautiful skin', body: 'athletic', age: '35 year old' },
    'f_30s_5':  { skin: 'light fair skin', hair: 'copper red hair', hairStyle: 'classic bob', eyes: 'sky blue eyes', face: 'classic porcelain features', body: 'slim', age: '33 year old' },
    // ── FEMALE 40s ───────────────────────
    'f_40s_1':  { skin: 'fair mature skin', hair: 'silver-streaked brown hair', hairStyle: 'chic shoulder-length cut', eyes: 'wise green eyes', face: 'distinguished elegant features', body: 'slender', age: '44 year old' },
    'f_40s_2':  { skin: 'warm golden tan', hair: 'honey blonde hair', hairStyle: 'long elegant waves', eyes: 'blue eyes', face: 'confident refined face', body: 'toned', age: '42 year old' },
    'f_40s_3':  { skin: 'medium olive skin', hair: 'dark salt and pepper hair', hairStyle: 'short sophisticated crop', eyes: 'expressive dark eyes', face: 'strong classic features', body: 'athletic', age: '46 year old' },
    'f_40s_4':  { skin: 'deep rich mahogany skin', hair: 'black natural hair', hairStyle: 'short coils', eyes: 'dark large eyes', face: 'ageless radiant face', body: 'curvy', age: '45 year old' },
    'f_40s_5':  { skin: 'fair skin with character', hair: 'warm auburn hair', hairStyle: 'long layered silk', eyes: 'amber eyes', face: 'soft dignified features', body: 'soft build', age: '48 year old' },
    // ── FEMALE 50s ───────────────────────
    'f_50s_1':  { skin: 'pale elegant skin', hair: 'full silver hair', hairStyle: 'long flowing waves', eyes: 'light blue eyes', face: 'noble distinguished profile', body: 'slender', age: '54 year old' },
    'f_50s_2':  { skin: 'warm olive skin', hair: 'steel grey hair', hairStyle: 'neat bob cut', eyes: 'kind grey eyes', face: 'refined symmetric features', body: 'graceful build', age: '52 year old' },
    'f_50s_3':  { skin: 'deep chocolate skin', hair: 'natural silvering coils', hairStyle: 'close cropped', eyes: 'dark thoughtful eyes', face: 'striking regal features', body: 'full figured', age: '56 year old' },
    'f_50s_4':  { skin: 'medium tan skin', hair: 'ash blonde highlights on grey', hairStyle: 'shoulder length wavy', eyes: 'hazel eyes', face: 'warm welcoming face', body: 'fit', age: '53 year old' },
    'f_50s_5':  { skin: 'ivory skin', hair: 'salt and pepper dark hair', hairStyle: 'classic medium length', eyes: 'green eyes', face: 'elegant high cheekbones', body: 'slender', age: '58 year old' },
    // ── FEMALE 60s ───────────────────────
    'f_60s_1':  { skin: 'fair skin, fine lines', hair: 'pure white hair', hairStyle: 'elegant long waves', eyes: 'clear blue eyes', face: 'graceful dignified face', body: 'slender', age: '64 year old' },
    'f_60s_2':  { skin: 'medium olive skin', hair: 'silver hair', hairStyle: 'chic short pixie cut', eyes: 'warm brown eyes', face: 'defined elegant features', body: 'fit', age: '62 year old' },
    'f_60s_3':  { skin: 'deep brown skin', hair: 'natural white coils', hairStyle: 'braided crown', eyes: 'dark intelligent eyes', face: 'noble regal profile', body: 'graceful', age: '66 year old' },
    'f_60s_4':  { skin: 'warm honey skin', hair: 'golden grey hair', hairStyle: 'shoulder length layers', eyes: 'hazel eyes', face: 'radiant mature beauty', body: 'soft build', age: '65 year old' },
    'f_60s_5':  { skin: 'light ivory skin', hair: 'ash silver hair', hairStyle: 'straight medium length', eyes: 'grey eyes', face: 'refined classic face', body: 'slender', age: '61 year old' },

    // ── MALE 20s ─────────────────────────
    'm_20s_1':  { skin: 'fair skin', hair: 'dark brown hair', hairStyle: 'short messy waves', eyes: 'brown eyes', face: 'square jaw, strong brow', body: 'muscular athletic', age: '24 year old' },
    'm_20s_2':  { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'taper fade, short', eyes: 'dark eyes', face: 'sharp angular jawline', body: 'lean and athletic', age: '26 year old' },
    'm_20s_3':  { skin: 'wash beige skin', hair: 'dirty blonde hair', hairStyle: 'medium length textured', eyes: 'blue eyes', face: 'boyish handsome features', body: 'slim fit', age: '22 year old' },
    'm_20s_4':  { skin: 'deep brown skin', hair: 'black natural hair', hairStyle: 'short buzz cut', eyes: 'dark brown eyes', face: 'warm symmetrical face', body: 'broad shoulders', age: '25 year old' },
    'm_20s_5':  { skin: 'light golden skin', hair: 'sandy hair', hairStyle: 'man bun', eyes: 'green eyes', face: 'soft features, light stubble', body: 'toned', age: '28 year old' },
    // ── MALE 30s ─────────────────────────
    'm_30s_1':  { skin: 'fair skin', hair: 'dark espresso hair', hairStyle: 'classic side part', eyes: 'grey eyes', face: 'refined professional jawline', body: 'fit and broad', age: '34 year old' },
    'm_30s_2':  { skin: 'warm olive skin', hair: 'black hair', hairStyle: 'tapered with short beard', eyes: 'brown eyes', face: 'rugged handsome features', body: 'muscular', age: '32 year old' },
    'm_30s_3':  { skin: 'medium tan skin', hair: 'brown hair', hairStyle: 'medium length swept back', eyes: 'hazel eyes', face: 'defined sharp features', body: 'athletic', age: '36 year old' },
    'm_30s_4':  { skin: 'deep black skin', hair: 'black natural hair', hairStyle: 'short fade', eyes: 'dark eyes', face: 'strong bone structure', body: 'v-taper build', age: '35 year old' },
    'm_30s_5':  { skin: 'light fair skin', hair: 'dark blonde hair', hairStyle: 'messy short textured', eyes: 'blue eyes', face: 'square jaw, expressive brow', body: 'lean', age: '31 year old' },
    // ── MALE 40s ─────────────────────────
    'm_40s_1':  { skin: 'fair distinguished skin', hair: 'salt and pepper dark hair', hairStyle: 'short clean cut', eyes: 'wise blue eyes', face: 'strong masculine jaw', body: 'fit and broad', age: '44 year old' },
    'm_40s_2':  { skin: 'medium olive skin', hair: 'dark silver hair', hairStyle: 'short with groomed beard', eyes: 'dark intense eyes', face: 'rugged distinguished face', body: 'muscular', age: '46 year old' },
    'm_40s_3':  { skin: 'warm tan skin', hair: 'chestnut hair with grey', hairStyle: 'medium swept back', eyes: 'amber eyes', face: 'refined handsome features', body: 'toned', age: '42 year old' },
    'm_40s_4':  { skin: 'deep chocolate skin', hair: 'black and grey hair', hairStyle: 'short locs', eyes: 'dark brown eyes', face: 'noble dignified features', body: 'broad build', age: '48 year old' },
    'm_40s_5':  { skin: 'ivory skin', hair: 'dark grey hair', hairStyle: 'classic professional', eyes: 'grey eyes', face: 'sophisticated profile', body: 'lean fit', age: '41 year old' },
    // ── MALE 50s ─────────────────────────
    'm_50s_1':  { skin: 'fair skin, refined lines', hair: 'full silver hair', hairStyle: 'short elegant cut', eyes: 'clear grey eyes', face: 'noble distinguished profile', body: 'fit and broad', age: '54 year old' },
    'm_50s_2':  { skin: 'medium olive skin', hair: 'silver grey hair', hairStyle: 'neatly cropped', eyes: 'warm brown eyes', face: 'refined symmetric features', body: 'graceful', age: '52 year old' },
    'm_50s_3':  { skin: 'deep brown skin', hair: 'natural white hair', hairStyle: 'close cropped', eyes: 'dark thoughtful eyes', face: 'striking regal features', body: 'sturdy build', age: '56 year old' },
    'm_50s_4':  { skin: 'warm tan skin', hair: 'ash silver hair', hairStyle: 'medium length swept back', eyes: 'hazel eyes', face: 'warm seasoned beauty', body: 'fit', age: '53 year old' },
    'm_50s_5':  { skin: 'light ivory skin', hair: 'salt and pepper white', hairStyle: 'classic crop', eyes: 'blue eyes', face: 'sharp high cheekbones', body: 'lean', age: '58 year old' },
    // ── MALE 60s ─────────────────────────
    'm_60s_1':  { skin: 'fair distinguished skin', hair: 'pure white hair', hairStyle: 'short tidy cut', eyes: 'bright blue eyes', face: 'graceful elderly features', body: 'fit', age: '64 year old' },
    'm_60s_2':  { skin: 'medium olive skin', hair: 'silver white hair', hairStyle: 'short with tidy beard', eyes: 'warm intelligent eyes', face: 'kind seasoned face', body: 'broad shoulders', age: '62 year old' },
    'm_60s_3':  { skin: 'deep ebony skin', hair: 'snow white natural hair', hairStyle: 'very short cropped', eyes: 'dark wise eyes', face: 'noble strong features', body: 'sturdy', age: '67 year old' },
    'm_60s_4':  { skin: 'warm honey skin', hair: 'golden silver hair', hairStyle: 'medium swept back', eyes: 'hazel eyes', face: 'handsome elderly profile', body: 'luminous build', age: '65 year old' },
    'm_60s_5':  { skin: 'ivory skin', hair: 'ash white hair', hairStyle: 'classic professional cut', eyes: 'grey eyes', face: 'refined scholarly look', body: 'lean', age: '61 year old' },

    // ── NON-BINARY ──────────────────────
    'nb_20s_1': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', hairStyle: 'undercut with long top', eyes: 'blue eyes', face: 'strikingly androgynous, sharp features', body: 'lean and athletic', age: '24 year old' },
    'nb_20s_2': { skin: 'warm tan skin', hair: 'dark brown hair', hairStyle: 'medium length shag cut', eyes: 'hazel eyes', face: 'soft androgynous features, freckles', body: 'slim build', age: '22 year old' },
    'nb_20s_3': { skin: 'medium olive skin', hair: 'black hair', hairStyle: 'short textured crop', eyes: 'dark brown eyes', face: 'angular jaw, soft eyes', body: 'toned', age: '25 year old' },
    'nb_20s_4': { skin: 'deep brown skin', hair: 'natural black hair', hairStyle: 'short twisted coils', eyes: 'dark eyes', face: 'beautifully androgynous, round face', body: 'slim athletic', age: '23 year old' },
    'nb_20s_5': { skin: 'light ivory skin', hair: 'blue pastel hair', hairStyle: 'asymmetric bob', eyes: 'grey eyes', face: 'striking unique features', body: 'lean', age: '26 year old' },
    'nb_30s_1': { skin: 'fair porcelain skin', hair: 'raven hair', hairStyle: 'slicked back medium length', eyes: 'green eyes', face: 'sophisticated androgynous profile', body: 'elegant slender', age: '34 year old' },
    'nb_30s_2': { skin: 'warm olive skin', hair: 'dark chestnut hair', hairStyle: 'shoulder length layers', eyes: 'warm brown eyes', face: 'refined balanced features', body: 'fit', age: '32 year old' },
    'nb_30s_3': { skin: 'deep ebony skin', hair: 'black coily hair', hairStyle: 'natural short taper', eyes: 'dark large eyes', face: 'noble androgynous features', body: 'sturdy lean', age: '35 year old' },
    'nb_40s_1': { skin: 'fair mature skin', hair: 'silver and dark hair', hairStyle: 'short textured pixie', eyes: 'wise grey eyes', face: 'distinguished androgynous look', body: 'toned', age: '44 year old' },
    'nb_50s_1': { skin: 'medium warm skin', hair: 'full silver hair', hairStyle: 'neatly cropped', eyes: 'amber eyes', face: 'graceful balanced features', body: 'lean build', age: '54 year old' },
};

function apiRequest(url, method, headers, body) {
    return new Promise((resolve, reject) => {
        const u = new URL(url);
        const options = {
            hostname: u.hostname,
            path: u.pathname + u.search,
            method,
            headers: { 'Content-Type': 'application/json', ...headers }
        };
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(data) }); } 
                catch (e) { reject(new Error('Failed to parse response')); }
            });
        });
        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

function getPrompt(anchor, id) {
    const isMale = id.startsWith('m_');
    const isNB = id.startsWith('nb_');
    const gender = isMale ? 'man' : isNB ? 'person' : 'woman';

    return [
        `score_9, score_8, score_7, (${anchor.age} ${gender}:1.3)`,
        `(${anchor.skin}:1.2)`,
        `(${anchor.hair}:1.1)`,
        `(${anchor.hairStyle}:1.1)`,
        `(${anchor.eyes}:1.1)`,
        `(${anchor.face}:1.1)`,
        anchor.body,
        "cinematic boutique portrait photography, (sharp focus:1.2), high detail skin texture, 8k, raw photo, studio light, blurred soft background"
    ].join(', ');
}

async function generateAvatar(id, anchor) {
    console.log(`🎨 Generating portrait for ${id}...`);
    const prompt = getPrompt(anchor, id);

    const res = await apiRequest(
        'https://api.novita.ai/v3/async/txt2img',
        'POST',
        { 'Authorization': `Bearer ${NOVITA_API_KEY}` },
        {
            extra: { response_image_type: "jpeg", enterprise_safety: false },
            request: {
                model_name: MODEL,
                prompt: prompt,
                negative_prompt: "cartoon, anime, 3d, cgi, blurry, deformed, child, minor, underage, text, watermark, bad anatomy, bad hands",
                width: 768,
                height: 1024,
                image_num: 1,
                steps: 30, // Increased for portraits
                sampler_name: "DPM++ 2M Karras",
                guidance_scale: 8.0,
                seed: -1
            }
        }
    );

    const taskId = res.body.task_id;
    if (!taskId) return console.error(`❌ Task failed for ${id}`);

    for (let i = 0; i < 60; i++) {
        await new Promise(r => setTimeout(r, 2000));
        const poll = await apiRequest(
            `https://api.novita.ai/v3/async/task-result?task_id=${taskId}`,
            'GET',
            { 'Authorization': `Bearer ${NOVITA_API_KEY}` }
        );

        const status = poll.body.task?.status || poll.body.status;
        if (status === 'FINISHED' || status === 'SUCCESS' || status === 'TASK_STATUS_SUCCEED') {
            const imageUrl = poll.body.images?.[0]?.image_url || poll.body.task?.results?.[0]?.image_url;
            const dest = path.join(AVATARS_DIR, `${id}.png`);
            
            await new Promise((resolve, reject) => {
                const file = fs.createWriteStream(dest);
                https.get(imageUrl, (res) => {
                    res.pipe(file);
                    file.on('finish', () => { file.close(); resolve(); });
                }).on('error', reject);
            });
            console.log(`✅ Saved ${id}.png`);
            return;
        }
        if (status === 'FAILED' || status === 'TASK_STATUS_FAILED') break;
    }
    console.error(`❌ Timeout or failure for ${id}`);
}

async function main() {
    const ids = Object.keys(VISUAL_ANCHORS);
    console.log(`🚀 Starting batch generation for ${ids.length} portraits...\n`);
    
    // Process in small serial chunks to avoid rate limits
    for (const id of ids) {
        await generateAvatar(id, VISUAL_ANCHORS[id]);
        await new Promise(r => setTimeout(r, 1000)); // Rate limit safety
    }
    
    console.log('\n✨ Batch generation complete!');
}

main();
