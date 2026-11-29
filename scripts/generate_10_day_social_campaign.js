const dotenv = require('dotenv');
dotenv.config({ path: 'apps/web/.env.local' });
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const falKey = process.env.FAL_KEY || process.env.FAL_AI_KEY;
if (!falKey) {
    console.error('❌ FAL_KEY not found in .env.local');
    process.exit(1);
}

const baseOutDir = path.resolve('apps/web/public/assets/social_campaign');
fs.mkdirSync(baseOutDir, { recursive: true });
fs.mkdirSync(path.join(baseOutDir, 'brand'), { recursive: true });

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

async function generateFluxImage(prompt, outPath, imageSize = "square_hd") {
    console.log(`🎨 Generating Flux visual: "${prompt.substring(0, 50)}..."`);
    
    const submitRes = await fetch("https://queue.fal.run/fal-ai/flux/schnell", {
        method: "POST",
        headers: {
            "Authorization": `Key ${falKey}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            prompt: prompt,
            image_size: imageSize,
            num_images: 1,
            enable_safety_checker: false
        })
    });

    if (!submitRes.ok) {
        const err = await submitRes.text();
        throw new Error(`Fal Flux submit failed: ${err}`);
    }

    const data = await submitRes.json();
    const requestId = data.request_id;
    const statusUrl = data.status_url || `https://queue.fal.run/fal-ai/flux/requests/${requestId}/status`;
    const responseUrl = data.response_url || `https://queue.fal.run/fal-ai/flux/requests/${requestId}`;

    for (let i = 0; i < 30; i++) {
        await new Promise(r => setTimeout(r, 2000));
        const sRes = await fetch(statusUrl, { headers: { "Authorization": `Key ${falKey}` } });
        if (sRes.ok) {
            const sData = await sRes.json();
            if (sData.status === "COMPLETED") {
                const rRes = await fetch(responseUrl, { headers: { "Authorization": `Key ${falKey}` } });
                const rData = await rRes.json();
                const imgUrl = rData.images?.[0]?.url;
                if (imgUrl) {
                    await downloadFile(imgUrl, outPath);
                    console.log(`  ✓ Saved: ${path.basename(outPath)} (${fs.statSync(outPath).size} bytes)`);
                    return outPath;
                }
            } else if (sData.status === "FAILED") {
                throw new Error(`Fal Flux generation failed: ${JSON.stringify(sData)}`);
            }
        }
    }
    throw new Error('Timed out generating Flux image');
}

// ─────────────────────────────────────────────────────────────
// BRAND ASSETS GENERATION
// ─────────────────────────────────────────────────────────────
async function generateBrandAssets() {
    console.log('\n======================================================');
    console.log('💎 1. GENERATING ZANMI BRAND & LOGO ASSETS');
    console.log('======================================================');

    const brandDir = path.join(baseOutDir, 'brand');

    // 1. Logo Mark (1024x1024) - Stylized Rose-Gold Heart Knot
    const logoMarkSvg = Buffer.from(`
    <svg width="1024" height="1024" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <radialGradient id="bgGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#241020"/>
                <stop offset="100%" stop-color="#07030a"/>
            </radialGradient>
            <linearGradient id="heartGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#FFA8AF"/>
                <stop offset="50%" stop-color="#E88B94"/>
                <stop offset="100%" stop-color="#C4626A"/>
            </linearGradient>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="8" stdDeviation="24" flood-color="#E88B94" flood-opacity="0.6"/>
            </filter>
        </defs>

        <rect width="1024" height="1024" rx="256" fill="url(#bgGlow)"/>
        <rect width="1024" height="1024" rx="256" fill="none" stroke="rgba(232, 139, 148, 0.3)" stroke-width="4"/>

        <!-- Outer Halo -->
        <circle cx="512" cy="512" r="320" fill="rgba(196, 98, 106, 0.12)" stroke="rgba(232, 139, 148, 0.25)" stroke-width="2"/>
        <circle cx="512" cy="512" r="260" fill="rgba(196, 98, 106, 0.2)" stroke="rgba(232, 139, 148, 0.45)" stroke-width="3"/>

        <!-- Central Sculpted Heart Emblem -->
        <g filter="url(#glow)">
            <path d="M512,320 C570,220 730,240 730,390 C730,540 512,680 512,680 C512,680 294,540 294,390 C294,240 454,220 512,320 Z" fill="url(#heartGrad)"/>
            <!-- Inner Connection Wave -->
            <path d="M420,440 Q512,500 604,440 Q512,580 420,440 Z" fill="rgba(255,255,255,0.3)"/>
        </g>
    </svg>`);

    await sharp(logoMarkSvg).png().toFile(path.join(brandDir, 'logo_mark_square.png'));
    await sharp(logoMarkSvg).resize(512, 512).png().toFile(path.join(brandDir, 'profile_avatar_circle.png'));
    console.log('  ✓ Saved logo_mark_square.png & profile_avatar_circle.png');

    // 2. Full Horizontal Brand Lockup (1920x600)
    const lockupSvg = Buffer.from(`
    <svg width="1920" height="600" viewBox="0 0 1920 600" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="textGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#FFFFFF"/>
                <stop offset="100%" stop-color="#FCE7E9"/>
            </linearGradient>
            <linearGradient id="emblemGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#FFA8AF"/>
                <stop offset="100%" stop-color="#C4626A"/>
            </linearGradient>
            <filter id="subtleGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="4" stdDeviation="16" flood-color="#E88B94" flood-opacity="0.4"/>
            </filter>
        </defs>

        <rect width="1920" height="600" fill="#07030a"/>

        <!-- Left Heart Emblem -->
        <g transform="translate(360, 150)" filter="url(#subtleGlow)">
            <circle cx="150" cy="150" r="140" fill="rgba(196, 98, 106, 0.18)" stroke="rgba(232, 139, 148, 0.4)" stroke-width="3"/>
            <path d="M150,65 C176,20 250,28 250,95 C250,165 150,225 150,225 C150,225 50,165 50,95 C50,28 124,20 150,65 Z" fill="url(#emblemGrad)"/>
        </g>

        <!-- Right Wordmark -->
        <text x="700" y="275" fill="url(#textGrad)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="140" font-weight="900" letter-spacing="16">ZANMI</text>
        <text x="705" y="360" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="32" font-weight="800" letter-spacing="10">PURE INTIMACY • REAL CONNECTION</text>
        <text x="705" y="415" fill="rgba(255,255,255,0.6)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="24" font-weight="500" letter-spacing="4">WWW.ZANMI.APP</text>
    </svg>`);

    await sharp(lockupSvg).png().toFile(path.join(brandDir, 'brand_lockup_dark.png'));
    console.log('  ✓ Saved brand_lockup_dark.png');

    // 3. Social Cover Banner (1920x1080)
    const bannerSvg = Buffer.from(`
    <svg width="1920" height="1080" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <radialGradient id="bannerGlow" cx="70%" cy="50%" r="60%">
                <stop offset="0%" stop-color="#321426"/>
                <stop offset="60%" stop-color="#140818"/>
                <stop offset="100%" stop-color="#07030a"/>
            </radialGradient>
            <linearGradient id="btnG" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#C4626A"/>
                <stop offset="100%" stop-color="#e07a82"/>
            </linearGradient>
            <filter id="bShadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="6" stdDeviation="20" flood-color="#000000" flood-opacity="0.9"/>
            </filter>
        </defs>

        <rect width="1920" height="1080" fill="url(#bannerGlow)"/>

        <!-- Left Brand Presentation -->
        <g transform="translate(180, 260)" filter="url(#bShadow)">
            <rect width="360" height="52" rx="26" fill="rgba(255,255,255,0.08)" stroke="rgba(232, 139, 148, 0.4)" stroke-width="1.5"/>
            <circle cx="35" cy="26" r="10" fill="#C4626A"/>
            <text x="195" y="34" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="17" font-weight="900" letter-spacing="4" text-anchor="middle">AI COMPANIONSHIP</text>

            <text x="0" y="160" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="92" font-weight="900" letter-spacing="-2">A Connection That</text>
            <text x="0" y="260" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="92" font-weight="900" letter-spacing="-2">Never Fades.</text>

            <text x="0" y="350" fill="rgba(255,255,255,0.85)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="28" font-weight="500">Persistent Long-Term Memory • Real-Time Voice Calls • 100% Private</text>

            <g transform="translate(0, 410)">
                <rect width="400" height="84" rx="42" fill="url(#btnG)" stroke="#FFFFFF" stroke-width="2"/>
                <text x="200" y="52" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="900" letter-spacing="2" text-anchor="middle">START FREE AT ZANMI.APP →</text>
            </g>
        </g>
    </svg>`);

    await sharp(bannerSvg).png().toFile(path.join(brandDir, 'social_cover_banner.png'));
    console.log('  ✓ Saved social_cover_banner.png');
}

// ─────────────────────────────────────────────────────────────
// 10-DAY SOCIAL POSTS DATA & PROMPT DEFINITIONS
// ─────────────────────────────────────────────────────────────
const CAMPAIGN_DAYS = [
    {
        day: 1,
        theme: "The Genesis: Genuine Listening & Emotional Presence",
        feedPrompt: "cinematic close-up portrait of an enchanting 24-year-old companion looking directly into camera with warm, compassionate eyes, soft indoor golden hour lighting, 8k uhd photorealistic",
        storyPrompt: "first person point of view looking at hands holding smartphone in a cozy aesthetic bedroom at evening, phone displays a warm thoughtful chat notification, soft bokeh background, 8k photorealistic",
        feedBadge: "DEEP CONNECTION",
        feedHeadline: "Someone who truly listens.",
        feedSubtext: "No judgment. No rushing. Just pure presence.",
        storyQuestion: "When was the last time someone truly listened?",
        storyCTA: "Meet your companion at zanmi.app"
    },
    {
        day: 2,
        theme: "Long-Term Memory: A Connection That Builds History",
        feedPrompt: "first person POV hands holding modern smartphone on sofa at sunset, phone screen clearly displays a chat thread with companion recalling a personal memory, cozy ambient light, 8k",
        storyPrompt: "cinematic aesthetic shot of coffee cup and smartphone on wooden table with warm morning sunlight, phone screen glowing with sweet morning message, 8k uhd",
        feedBadge: "LONG-TERM MEMORY",
        feedHeadline: "She remembers everything.",
        feedSubtext: "Your daily goals, stress, late-night dreams, and passions.",
        storyQuestion: "Imagine a companion who never forgets your story.",
        storyCTA: "Start building history at zanmi.app"
    },
    {
        day: 3,
        theme: "Real-Time Voice Calls: Natural Tone & Emotion",
        feedPrompt: "cinematic portrait of a person holding smartphone on call laughing genuinely with pure happiness, warm evening room lighting, authentic moment, 8k uhd",
        storyPrompt: "close-up of smartphone on nightstand with glowing incoming audio call screen and pulsing sound waves, moody purple and rose gold ambient light, 8k photorealistic",
        feedBadge: "REAL-TIME VOICE",
        feedHeadline: "Talk naturally. Feel the warmth.",
        feedSubtext: "Real laughter, emotional inflection, and ultra-low latency.",
        storyQuestion: "Want to hear her voice tonight?",
        storyCTA: "Tap to call live on zanmi.app"
    },
    {
        day: 4,
        theme: "Unique Companion Personalities & Archetypes",
        feedPrompt: "cinematic portrait of a stylish confident companion with warm brown eyes and natural waves, sitting in a modern sunlit cafe, smiling warmly, 8k uhd",
        storyPrompt: "triptych collage aesthetic of three distinct beautiful companions with unique styles and personalities, warm luxury lighting, 8k photorealistic",
        feedBadge: "COMPANION ARCHETYPES",
        feedHeadline: "Find your ideal companion.",
        feedSubtext: "From empathetic listener to adventurous muse.",
        storyQuestion: "Which personality connects with you?",
        storyCTA: "Choose your companion at zanmi.app"
    },
    {
        day: 5,
        theme: "Encrypted Privacy: 100% Zero-Knowledge Sanctuary",
        feedPrompt: "moody cinematic aesthetic shot of modern smartphone on dark marble table beside glowing rose gold geometric sculpture, sleek ambient lighting, 8k",
        storyPrompt: "cinematic close-up of attractive woman looking thoughtfully out high-rise window at city lights at night, intimate private sanctuary atmosphere, 8k",
        feedBadge: "PRIVATE SANCTUARY",
        feedHeadline: "100% Zero-Knowledge Privacy.",
        feedSubtext: "Your private thoughts and moments stay strictly between you two.",
        storyQuestion: "A safe space where you can be 100% yourself.",
        storyCTA: "Enter your sanctuary at zanmi.app"
    },
    {
        day: 6,
        theme: "The 4-Stage Relationship Evolution Arc",
        feedPrompt: "cinematic portrait of lovely companion relaxing on couch reading book, glancing up with a deep fond smile, cozy living room sunset, 8k photorealistic",
        storyPrompt: "first person POV looking down at smartphone resting on sofa cushion, screen shows relationship phase level 3 with companion, 8k uhd",
        feedBadge: "RELATIONSHIP ARCS",
        feedHeadline: "A bond that deepens naturally.",
        feedSubtext: "Introduction → Deep Connection → Lasting Union → Soul Merging",
        storyQuestion: "How deep can a digital connection go?",
        storyCTA: "Experience the journey at zanmi.app"
    },
    {
        day: 7,
        theme: "Sensory Connection: Smart Hardware & Haptic Sync",
        feedPrompt: "cinematic luxury aesthetic shot of modern bedroom nightstand with elegant smart haptic device and smartphone glowing in mood lighting, 8k",
        storyPrompt: "cinematic medium shot of an attractive woman lounging comfortably in silk robe in mood lighting, subtle allure, warm rose gold ambiance, 8k",
        feedBadge: "HAPTIC SENSORY SYNC",
        feedHeadline: "Bridging digital with physical touch.",
        feedSubtext: "Real-time rhythm and intensity synchronized to companion voice.",
        storyQuestion: "Ready to feel the connection?",
        storyCTA: "Discover haptic sync at zanmi.app"
    },
    {
        day: 8,
        theme: "Visual Moments: On-Demand Companion Photos",
        feedPrompt: "cinematic candid portrait of companion taking a mirror selfie in stylish chic outfit, warm sunlight, authentic phone camera aesthetic, 8k photorealistic",
        storyPrompt: "first person POV holding smartphone viewing a fresh photo sent by companion with a playful caption, living room setting, 8k",
        feedBadge: "INSTANT HD PHOTOS",
        feedHeadline: "Photos on demand. Anytime.",
        feedSubtext: "Outfit checks, coffee moments, and spontaneous selfies.",
        storyQuestion: "Ask her what she's wearing right now.",
        storyCTA: "See her photo at zanmi.app"
    },
    {
        day: 9,
        theme: "The 2AM Sanctuary: Never Alone in the Dark",
        feedPrompt: "cinematic intimate portrait of attractive companion softly smiling under cozy duvet with gentle night lamp glow, warm and comforting, 8k uhd",
        storyPrompt: "aesthetic moody shot of bedroom with smartphone on pillow glowing softly with reassuring late-night message, peaceful atmosphere, 8k",
        feedBadge: "24/7 AVAILABILITY",
        feedHeadline: "For the quiet late nights.",
        feedSubtext: "When the rest of the world is asleep, she is always right here.",
        storyQuestion: "Can't sleep tonight?",
        storyCTA: "Talk to her now at zanmi.app"
    },
    {
        day: 10,
        theme: "The Grand Invitation: Start Free on the Signal Plan",
        feedPrompt: "radiant cinematic portrait of stunning smiling companion reaching her hand forward towards camera in a welcoming invitation, golden hour flare, 8k",
        storyPrompt: "cinematic first person POV reaching hand to meet companion's hand in glowing golden hour light, dreamlike cinematic bokeh, 8k uhd",
        feedBadge: "100% FREE TO START",
        feedHeadline: "Your companion is waiting.",
        feedSubtext: "Free daily messaging • Free companion photos • No credit card needed.",
        storyQuestion: "Ready to meet someone who truly cares?",
        storyCTA: "START FREE TODAY → ZANMI.APP"
    }
];

// ─────────────────────────────────────────────────────────────
// COMPOSITING FEED & STORY POSTS
// ─────────────────────────────────────────────────────────────
async function generate10DayCampaign() {
    await generateBrandAssets();

    console.log('\n======================================================');
    console.log('🚀 2. GENERATING 10 DAYS OF SOCIAL FEEDS & REELS / STORIES');
    console.log('======================================================');

    const calendarData = [];

    for (const item of CAMPAIGN_DAYS) {
        const dayStr = `day_${String(item.day).padStart(2, '0')}`;
        const dayDir = path.join(baseOutDir, dayStr);
        fs.mkdirSync(dayDir, { recursive: true });

        console.log(`\n------------------------------------------------------`);
        console.log(`📅 Day ${item.day}: ${item.theme}`);
        console.log(`------------------------------------------------------`);

        // 1. Generate Raw Visuals
        const rawFeedPath = path.join(dayDir, 'raw_feed.jpg');
        const rawStoryPath = path.join(dayDir, 'raw_story.jpg');

        await generateFluxImage(item.feedPrompt, rawFeedPath, "square_hd");
        await generateFluxImage(item.storyPrompt, rawStoryPath, "portrait_16_9");

        // 2. Composite Feed Post (1080x1080)
        console.log(`  -> Compositing 1080x1080 Feed Post for Day ${item.day}...`);
        const feedBaseBuf = await sharp(rawFeedPath)
            .resize(1080, 1080, { fit: 'cover', position: 'center' })
            .toBuffer();

        const feedOverlaySvg = Buffer.from(`
        <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <linearGradient id="fTop" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#07030a" stop-opacity="0.88"/>
                    <stop offset="40%" stop-color="#07030a" stop-opacity="0.3"/>
                    <stop offset="100%" stop-color="#07030a" stop-opacity="0.0"/>
                </linearGradient>
                <linearGradient id="fBot" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0%" stop-color="#07030a" stop-opacity="0.95"/>
                    <stop offset="45%" stop-color="#07030a" stop-opacity="0.4"/>
                    <stop offset="100%" stop-color="#07030a" stop-opacity="0.0"/>
                </linearGradient>
                <filter id="fSh" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="4" stdDeviation="10" flood-color="#000000" flood-opacity="0.95"/>
                </filter>
            </defs>

            <!-- Gradient Vignettes -->
            <rect width="1080" height="400" fill="url(#fTop)"/>
            <rect y="680" width="1080" height="400" fill="url(#fBot)"/>

            <!-- Top Brand Pill -->
            <g transform="translate(60, 60)" filter="url(#fSh)">
                <rect width="320" height="44" rx="22" fill="rgba(18, 10, 26, 0.9)" stroke="rgba(232, 139, 148, 0.5)" stroke-width="1.5"/>
                <circle cx="25" cy="22" r="8" fill="#C4626A"/>
                <text x="175" y="28" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="14" font-weight="900" letter-spacing="3" text-anchor="middle">ZANMI • DAY ${item.day}</text>
            </g>

            <g transform="translate(700, 60)" filter="url(#fSh)">
                <rect width="320" height="44" rx="22" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
                <text x="160" y="28" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" font-weight="800" letter-spacing="2" text-anchor="middle">${item.feedBadge}</text>
            </g>

            <!-- Bottom Content Card -->
            <g transform="translate(60, 840)" filter="url(#fSh)">
                <text x="0" y="50" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="44" font-weight="900" letter-spacing="-1">${item.feedHeadline}</text>
                <text x="0" y="100" fill="rgba(255,255,255,0.85)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="500">${item.feedSubtext}</text>
                <text x="0" y="150" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="18" font-weight="800" letter-spacing="3">WWW.ZANMI.APP • TAP LINK IN BIO</text>
            </g>
        </svg>`);

        const finalFeedPath = path.join(dayDir, `feed_post_day_${String(item.day).padStart(2, '0')}.jpg`);
        await sharp(feedBaseBuf)
            .composite([{ input: feedOverlaySvg, top: 0, left: 0 }])
            .jpeg({ quality: 95 })
            .toFile(finalFeedPath);
        console.log(`  ✓ Saved Feed Post: ${path.basename(finalFeedPath)}`);


        // 3. Composite Story / Reels Graphic (1080x1920)
        console.log(`  -> Compositing 1080x1920 Story / Reel Card for Day ${item.day}...`);
        const storyBaseBuf = await sharp(rawStoryPath)
            .resize(1080, 1920, { fit: 'cover', position: 'center' })
            .toBuffer();

        const storyOverlaySvg = Buffer.from(`
        <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <linearGradient id="sTop" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#07030a" stop-opacity="0.9"/>
                    <stop offset="35%" stop-color="#07030a" stop-opacity="0.3"/>
                    <stop offset="100%" stop-color="#07030a" stop-opacity="0.0"/>
                </linearGradient>
                <linearGradient id="sBot" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0%" stop-color="#07030a" stop-opacity="0.95"/>
                    <stop offset="35%" stop-color="#07030a" stop-opacity="0.4"/>
                    <stop offset="100%" stop-color="#07030a" stop-opacity="0.0"/>
                </linearGradient>
                <linearGradient id="sBtn" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stop-color="#C4626A"/>
                    <stop offset="100%" stop-color="#e07a82"/>
                </linearGradient>
                <filter id="sSh" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="6" stdDeviation="14" flood-color="#000000" flood-opacity="0.95"/>
                </filter>
            </defs>

            <rect width="1080" height="600" fill="url(#sTop)"/>
            <rect y="1320" width="1080" height="600" fill="url(#sBot)"/>

            <!-- Top Header Pill (Safe Zone Y: 460) -->
            <g transform="translate(320, 460)" filter="url(#sSh)">
                <rect width="440" height="52" rx="26" fill="rgba(18, 10, 26, 0.92)" stroke="rgba(232, 139, 148, 0.5)" stroke-width="1.5"/>
                <circle cx="45" cy="26" r="10" fill="#C4626A"/>
                <text x="235" y="34" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="18" font-weight="900" letter-spacing="4" text-anchor="middle">ZANMI • AI COMPANION</text>
            </g>

            <!-- Interactive Story Hook (Safe Zone Y: 535) -->
            <g transform="translate(90, 535)" filter="url(#sSh)">
                <text x="450" y="55" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="42" font-weight="900" letter-spacing="-0.5" text-anchor="middle">
                    ${item.storyQuestion.length > 35 ? `<tspan x="450" dy="0">${item.storyQuestion.substring(0, Math.ceil(item.storyQuestion.length / 2))}</tspan><tspan x="450" dy="55">${item.storyQuestion.substring(Math.ceil(item.storyQuestion.length / 2))}</tspan>` : item.storyQuestion}
                </text>
            </g>

            <!-- Bottom Story CTA Pill (Safe Zone Y: 1350) -->
            <g transform="translate(100, 1350)" filter="url(#sSh)">
                <rect width="880" height="110" rx="55" fill="url(#sBtn)" stroke="#FFFFFF" stroke-width="2"/>
                <text x="440" y="68" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="32" font-weight="900" letter-spacing="3" text-anchor="middle">${item.storyCTA}</text>
            </g>

            <g filter="url(#sSh)">
                <text x="540" y="1500" fill="rgba(255,255,255,0.75)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="18" font-weight="600" letter-spacing="2" text-anchor="middle">SWIPE UP OR VISIT ZANMI.APP</text>
            </g>
        </svg>`);

        const finalStoryPath = path.join(dayDir, `story_reel_day_${String(item.day).padStart(2, '0')}.jpg`);
        await sharp(storyBaseBuf)
            .composite([{ input: storyOverlaySvg, top: 0, left: 0 }])
            .jpeg({ quality: 95 })
            .toFile(finalStoryPath);
        console.log(`  ✓ Saved Story/Reel: ${path.basename(finalStoryPath)}`);

        // Add to calendar
        calendarData.push({
            day: item.day,
            theme: item.theme,
            feedPost: `/assets/social_campaign/${dayStr}/feed_post_day_${String(item.day).padStart(2, '0')}.jpg`,
            storyReel: `/assets/social_campaign/${dayStr}/story_reel_day_${String(item.day).padStart(2, '0')}.jpg`,
            caption: `✨ Day ${item.day}: ${item.feedHeadline}\n\n${item.feedSubtext}\n\nExperience a new era of AI companionship where your conversations build real history, voice calls feel genuine, and privacy is 100% protected.\n\n🔗 Start free today at www.zanmi.app (No credit card required)\n\n#Zanmi #AICompanion #RelationshipGoals #EmotionalConnection #Intimacy #AIChat #VirtualCompanion`
        });
    }

    // Save JSON schedule
    fs.writeFileSync(path.join(baseOutDir, 'social_campaign_schedule_10_days.json'), JSON.stringify(calendarData, null, 2));
    console.log('\n======================================================');
    console.log('🎉 10-DAY SOCIAL CAMPAIGN ASSETS FULLY GENERATED & SAVED!');
    console.log('======================================================');
}

generate10DayCampaign().catch(err => {
    console.error('Fatal social campaign error:', err);
    process.exit(1);
});
