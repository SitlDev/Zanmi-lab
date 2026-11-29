const https = require('https');
const fs = require('fs');
const path = require('path');

const NOVITA_API_KEY = 'sk_QW9-dUauN-6HtRmkmlfKC602gyQZmG-Q67vNern7Am0';
const MODEL = 'realisticVisionV51_v51VAE_94301.safetensors';
const OUTPUT_DIR = path.join(__dirname, 'apps/web/public/avatars');

if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Visual Anchors for NBs based on core/src/constants/avatar-visuals.ts
const ANCHORS = {
    'nb_18_19': { skin: 'fair androgynous skin', hair: 'platinum blonde hair', eyes: 'blue eyes', face: 'strikingly androgynous, sharp features' },
    'nb_20s': { skin: 'warm tan skin', hair: 'dark brown hair', eyes: 'hazel eyes', face: 'soft androgynous features, freckles' },
    'nb_30s': { skin: 'fair porcelain skin', hair: 'raven hair', eyes: 'green eyes', face: 'sophisticated androgynous profile' },
    'nb_40s': { skin: 'fair mature skin', hair: 'silver and dark hair', eyes: 'wise grey eyes', face: 'distinguished androgynous look' },
    'nb_50s': { skin: 'medium warm skin', hair: 'full silver hair', eyes: 'amber eyes', face: 'graceful balanced features' },
    'nb_60s': { skin: 'fair skin fine lines', hair: 'pure white hair', eyes: 'warm hazel eyes', face: 'noble androgynous profile' },
};

function apiRequest(url, method, body) {
    return new Promise((resolve, reject) => {
        const u = new URL(url);
        const options = {
            hostname: u.hostname,
            path: u.pathname + u.search,
            method,
            headers: {
                'Authorization': `Bearer ${NOVITA_API_KEY}`,
                'Content-Type': 'application/json'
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

async function generate(id, prompt) {
    console.log(`🎨 Generating ${id}...`);
    const res = await apiRequest('https://api.novita.ai/v3/async/txt2img', 'POST', {
        extra: { response_image_type: "png", enterprise_safety: false },
        request: {
            model_name: MODEL,
            prompt: prompt,
            negative_prompt: 'cartoon, anime, painting, 3d render, cgi, plastic skin, airbrushed, child, minor, underage, watermark, text, logo, blurry, deformed, low quality, bad anatomy',
            width: 768,
            height: 1024,
            image_num: 1,
            steps: 30,
            sampler_name: "DPM++ 2M Karras",
            guidance_scale: 7.5,
            seed: -1
        }
    });

    const taskId = res.body.task_id;
    if (!taskId) throw new Error('Task ID missing');

    for (let i = 0; i < 60; i++) {
        await new Promise(r => setTimeout(r, 2000));
        const poll = await apiRequest(`https://api.novita.ai/v3/async/task-result?task_id=${taskId}`, 'GET');
        const status = poll.body.task?.status || poll.body.status;
        if (status === 'FINISHED' || status === 'SUCCESS' || status === 'TASK_STATUS_SUCCEED') {
            const url = poll.body.images?.[0]?.image_url || poll.body.task?.results?.[0]?.image_url;
            await downloadImage(url, path.join(OUTPUT_DIR, `${id}.png`));
            console.log(`✅ Saved ${id}.png`);
            return;
        }
        if (status === 'FAILED' || status === 'TASK_STATUS_FAILED') throw new Error(`Task failed: ${JSON.stringify(poll.body)}`);
    }
    throw new Error('Timeout');
}

async function main() {
    const ageGroups = ['18_19', '20s', '30s', '40s', '50s', '60s'];
    const variations = [
        { mood: 'seductively inviting, pleasant warm smile', setting: 'soft high-key studio setting', attire: 'elegant off-shoulder top' },
        { mood: 'playfully inviting, gentle laugh, seductive gaze', setting: 'intimate morning sunroom', attire: 'soft luxurious loungewear' },
        { mood: 'seductively serene, inviting radiant smile', setting: 'softly focused elegant interior', attire: 'sheer stylish outfit' }
    ];

    for (const age of ageGroups) {
        const gender = 'nb';
        const files = fs.readdirSync(OUTPUT_DIR).filter(f => f.startsWith(`nb_${age}_`) && f.endsWith('.png'));
        const nextIdx = files.length > 0 ? Math.max(...files.map(f => parseInt(f.split('_').pop()))) + 1 : 1;
        
        console.log(`📡 Preparing to generate 3 new portraits for NB ${age} (starting at index ${nextIdx})`);

        for (let v = 0; v < 3; v++) {
            const currentIdx = nextIdx + v;
            const id = `nb_${age}_${currentIdx}`;
            
            const base = ANCHORS[`nb_${age}`];
            const varInfo = variations[v];
            
            const prompt = `score_9, score_8, (photorealistic:1.3), 8k, raw photo, seductive profile bust headshot, a beautiful androgynous person, ${age.replace('_', '-')} years old, ${base.skin}, ${base.hair}, ${base.eyes}, ${base.face}, ${varInfo.mood} expression, ${varInfo.setting}, ${varInfo.attire}, shallow depth of field, high detail skin texture, natural lighting, sharp focus`;
            
            try {
                await generate(id, prompt);
                await new Promise(r => setTimeout(r, 1000));
            } catch (e) {
                console.error(`❌ Error generating ${id}:`, e.message);
            }
        }
    }
}

main();
