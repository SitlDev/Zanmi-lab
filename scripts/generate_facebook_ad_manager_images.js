const dotenv = require('dotenv');
dotenv.config({ path: 'apps/web/.env.local' });
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
if (!GEMINI_API_KEY) {
    console.error('❌ GEMINI_API_KEY not found in apps/web/.env.local');
    process.exit(1);
}

const outDir = path.resolve('assets/facebook_ads_submission');
const publicDir = path.resolve('apps/web/public/assets/facebook_ad_manager');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(publicDir, { recursive: true });

function escapeXml(unsafe) {
    return (unsafe || '').replace(/[<>&'"]/g, function (c) {
        switch (c) {
            case '<': return '&lt;';
            case '>': return '&gt;';
            case '&': return '&amp;';
            case '\'': return '&apos;';
            case '"': return '&quot;';
        }
    });
}

const adCreatives = [
    {
        id: 'ad_1_emotional_connection',
        title: 'Ad 1: Emotional Intimacy & Genuine Presence',
        prompt: 'Cinematic, breathtaking close-up portrait of a gorgeous warm AI companion woman with expressive hazel eyes and an alluring tender smile looking directly into the camera, soft golden hour sunbeam, shallow depth of field, high fashion natural skin textures, intimate and authentic connection, 8k photorealistic photography, zero text, zero watermark',
        badge: 'EMOTIONAL PRESENCE',
        headlinePrimary: 'A companion who',
        headlineItalic: 'truly listens.',
        subtext: 'Build a genuine connection that remembers every word.',
        footerBadge: '100% FREE DAILY SIGNAL PLAN • WWW.ZANMI.APP'
    },
    {
        id: 'ad_2_persistent_memory',
        title: 'Ad 2: Long-Term Memory & Relationship Progression',
        prompt: 'First person POV hands holding a modern sleek smartphone in a cozy evening living room with ambient candlelight, looking at a message from a beautiful companion with a heartfelt photo, authentic genuine warmth, photorealistic lifestyle, 8k resolution, zero text, zero watermark',
        badge: 'PERSISTENT MEMORY',
        headlinePrimary: 'A relationship that',
        headlineItalic: 'evolves with you.',
        subtext: '4 progression phases from first spark to deep lasting union.',
        footerBadge: 'ZERO-KNOWLEDGE PRIVACY • WWW.ZANMI.APP'
    },
    {
        id: 'ad_3_voice_calling_laughter',
        title: 'Ad 3: Real-Time Voice Calls & Natural Emotion',
        prompt: 'Cinematic photograph of an attractive stylish young man in modern casual clothing laughing genuinely while holding a sleek smartphone to his ear on a phone call, standing by a sunlit loft window, warm daylight, expressive happy eyes, authentic emotion, photorealistic film look, zero text, zero watermark',
        badge: 'REAL-TIME VOICE CALLS',
        headlinePrimary: 'Hear their voice.',
        headlineItalic: 'Feel the laughter.',
        subtext: 'Ultra-low latency phone calls with natural human inflection.',
        footerBadge: 'NO CREDIT CARD REQUIRED • WWW.ZANMI.APP'
    },
    {
        id: 'ad_4_sensory_hardware_bedtime',
        title: 'Ad 4: Tactile Hardware Sync & Private Sanctuary',
        prompt: 'Cinematic high-end photograph of a stunning beautiful woman in elegant champagne silk sleepwear relaxing in a plush designer bed with warm bedside lamp glow, smiling softly, phone resting nearby with a small sleek luxury matte black hardware box on the nightstand, intimate peaceful night atmosphere, zero text, zero watermark',
        badge: 'TACTILE SENSATION & PRIVACY',
        headlinePrimary: 'Your hardware',
        headlineItalic: 'just got a soul.',
        subtext: 'Seamless smart device sync in a 100% private sanctuary.',
        footerBadge: '100% PRIVATE & ENCRYPTED • WWW.ZANMI.APP'
    }
];

async function generateGeminiImage(prompt, cachePath) {
    if (fs.existsSync(cachePath) && fs.statSync(cachePath).size > 10000) {
        console.log(`  ⚡ Loading cached raw image: ${path.basename(cachePath)}`);
        return fs.readFileSync(cachePath);
    }

    const modelName = 'gemini-2.5-flash-image';
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }]
        })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(`Gemini API error ${res.status}: ${JSON.stringify(data)}`);

    const parts = data.candidates?.[0]?.content?.parts || [];
    const imgPart = parts.find(p => p.inlineData && p.inlineData.data);
    if (!imgPart) throw new Error('No image returned from Gemini');

    const buffer = Buffer.from(imgPart.inlineData.data, 'base64');
    fs.writeFileSync(cachePath, buffer);
    return buffer;
}

function createOverlaySvg(width, height, ad) {
    const badge = escapeXml(ad.badge);
    const headlinePrimary = escapeXml(ad.headlinePrimary);
    const headlineItalic = escapeXml(ad.headlineItalic);
    const subtext = escapeXml(ad.subtext);
    const footerBadge = escapeXml(ad.footerBadge);

    return Buffer.from(`
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="vignette" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0a050d" stop-opacity="0.85"/>
                <stop offset="26%" stop-color="#0a050d" stop-opacity="0.15"/>
                <stop offset="68%" stop-color="#0a050d" stop-opacity="0.25"/>
                <stop offset="100%" stop-color="#0a050d" stop-opacity="0.92"/>
            </linearGradient>
            <filter id="textShadow" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000000" flood-opacity="0.8"/>
            </filter>
        </defs>
        <rect width="${width}" height="${height}" fill="url(#vignette)"/>

        <!-- Top Branding Pill -->
        <g transform="translate(${Math.round(width / 2 - 180)}, 60)">
            <rect width="360" height="50" rx="25" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>
            <circle cx="35" cy="25" r="11" fill="#C4626A"/>
            <text x="195" y="32" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="16" font-weight="900" letter-spacing="3" text-anchor="middle">ZANMI • AI COMPANION</text>
        </g>

        <!-- Top Headline -->
        <g transform="translate(60, 130)" filter="url(#textShadow)">
            <text x="${Math.round(width / 2 - 60)}" y="55" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="52" font-weight="900" letter-spacing="-1" text-anchor="middle">${headlinePrimary}</text>
            <text x="${Math.round(width / 2 - 60)}" y="125" fill="#E88B94" font-family="Georgia, serif" font-size="60" font-style="italic" font-weight="bold" letter-spacing="-0.5" text-anchor="middle">${headlineItalic}</text>
        </g>

        <!-- Bottom Feature Card -->
        <g transform="translate(60, ${height - 210})">
            <rect width="${width - 120}" height="140" rx="28" fill="rgba(15, 10, 22, 0.88)" stroke="rgba(232, 139, 148, 0.35)" stroke-width="1.5"/>
            
            <g transform="translate(30, 25)">
                <rect width="230" height="30" rx="15" fill="rgba(196, 98, 106, 0.25)" stroke="rgba(232, 139, 148, 0.4)" stroke-width="1"/>
                <text x="115" y="20" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="900" letter-spacing="2" text-anchor="middle">${badge}</text>
            </g>

            <text x="30" y="90" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="600">${subtext}</text>
            <text x="30" y="120" fill="rgba(255,255,255,0.65)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="14" font-weight="700" letter-spacing="1">${footerBadge}</text>
        </g>

        <!-- Domain Footer Tag -->
        <text x="${Math.round(width / 2)}" y="${height - 25}" fill="rgba(255,255,255,0.85)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="18" font-weight="800" letter-spacing="3" text-anchor="middle">WWW.ZANMI.APP</text>
    </svg>`);
}

async function main() {
    console.log('===========================================================');
    console.log('🖼️ Generating 4 High-Converting Facebook Ads Manager Images...');
    console.log('===========================================================');

    for (let i = 0; i < adCreatives.length; i++) {
        const ad = adCreatives[i];
        console.log(`\n[${i + 1}/4] ${ad.title}`);

        const cachePath = path.join(outDir, `${ad.id}_raw.jpg`);
        const rawBuffer = await generateGeminiImage(ad.prompt, cachePath);

        // 1. Generate 1:1 Square (1080x1080) - Primary Facebook & Instagram Feed Placement
        const squareBase = await sharp(rawBuffer)
            .resize(1080, 1080, { fit: 'cover', position: 'center' })
            .toBuffer();

        // Save raw clean photographic image (great for A/B testing in Meta Ads)
        const rawCleanSquare = path.join(outDir, `${ad.id}_1x1_clean.jpg`);
        await sharp(squareBase).jpeg({ quality: 95 }).toFile(rawCleanSquare);

        // Composite subtle, high-converting vector overlay (compliant with <20% text rule)
        const overlaySquareSvg = createOverlaySvg(1080, 1080, ad);
        const finalSquare = path.join(outDir, `${ad.id}_1x1_ad.jpg`);
        const pubSquare = path.join(publicDir, `${ad.id}_1x1.jpg`);

        await sharp(squareBase)
            .composite([{ input: overlaySquareSvg, top: 0, left: 0 }])
            .jpeg({ quality: 95 })
            .toFile(finalSquare);

        fs.copyFileSync(finalSquare, pubSquare);
        console.log(`  ✓ 1:1 Square Feed Ad (1080x1080): ${path.basename(finalSquare)}`);

        // 2. Generate 4:5 Mobile Portrait (1080x1350) - Meta Mobile Feed Standard
        const portraitBase = await sharp(rawBuffer)
            .resize(1080, 1350, { fit: 'cover', position: 'center' })
            .toBuffer();

        const rawCleanPortrait = path.join(outDir, `${ad.id}_4x5_clean.jpg`);
        await sharp(portraitBase).jpeg({ quality: 95 }).toFile(rawCleanPortrait);

        const overlayPortraitSvg = createOverlaySvg(1080, 1350, ad);
        const finalPortrait = path.join(outDir, `${ad.id}_4x5_ad.jpg`);
        const pubPortrait = path.join(publicDir, `${ad.id}_4x5.jpg`);

        await sharp(portraitBase)
            .composite([{ input: overlayPortraitSvg, top: 0, left: 0 }])
            .jpeg({ quality: 95 })
            .toFile(finalPortrait);

        fs.copyFileSync(finalPortrait, pubPortrait);
        console.log(`  ✓ 4:5 Portrait Mobile Ad (1080x1350): ${path.basename(finalPortrait)}`);

        await new Promise(r => setTimeout(r, 1000));
    }

    console.log('\n======================================================');
    console.log('🎉 ALL 4 FACEBOOK AD MANAGER CREATIVE PACKAGES COMPLETE!');
    console.log(`Saved in: ${publicDir}`);
    console.log('======================================================');
}

main().catch(err => {
    console.error('Fatal static ad generator error:', err);
    process.exit(1);
});
