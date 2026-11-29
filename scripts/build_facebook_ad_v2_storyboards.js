const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const WIDTH = 1080;
const HEIGHT = 1920;

async function buildStoryboardsAndOverlays() {
    console.log('🎨 Building 5 Minimalist, Clean V2 Overlays & Base Plates (1080x1920)...');

    const inDir = path.resolve('assets/facebook_ads_v2/raw_portraits');
    const cleanDir = path.resolve('assets/facebook_ads_v2/clean_plates');
    const overlayDir = path.resolve('assets/facebook_ads_v2/overlays');
    const storyboardDir = path.resolve('assets/facebook_ads_v2/storyboards');

    fs.mkdirSync(cleanDir, { recursive: true });
    fs.mkdirSync(overlayDir, { recursive: true });
    fs.mkdirSync(storyboardDir, { recursive: true });

    async function saveCleanBase(inName, outName) {
        const buf = await sharp(path.join(inDir, inName))
            .resize(WIDTH, HEIGHT, { fit: 'cover', position: 'center' })
            .jpeg({ quality: 95 })
            .toBuffer();
        fs.writeFileSync(path.join(cleanDir, outName), buf);
        return buf;
    }

    // ─────────────────────────────────────────────────────────────
    // SCENE 1: The Emotional Hook (Genuine Listening & Empathy)
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Building Scene 1: The Emotional Hook...');
    const s1BaseBuf = await saveCleanBase('portrait_1_hook.jpg', 'clean_scene_1.jpg');

    const s1OverlaySvg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="topVignette" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#07030a" stop-opacity="0.85"/>
                <stop offset="35%" stop-color="#07030a" stop-opacity="0.3"/>
                <stop offset="100%" stop-color="#07030a" stop-opacity="0.0"/>
            </linearGradient>
            <filter id="txtShadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#000000" flood-opacity="0.95"/>
            </filter>
        </defs>

        <!-- Subtle Top Dark Gradient for Text Contrast -->
        <rect width="${WIDTH}" height="700" fill="url(#topVignette)"/>

        <!-- Top Header Pill (Safe Zone Y: 460) -->
        <g transform="translate(320, 460)" filter="url(#txtShadow)">
            <rect width="440" height="52" rx="26" fill="rgba(18, 10, 26, 0.9)" stroke="rgba(232, 139, 148, 0.45)" stroke-width="1.5"/>
            <circle cx="45" cy="26" r="10" fill="#C4626A"/>
            <text x="235" y="34" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="18" font-weight="900" letter-spacing="4" text-anchor="middle">ZANMI • AI COMPANION</text>
        </g>

        <!-- Clean Bold Hook (Safe Zone Y: 535) -->
        <g transform="translate(90, 535)" filter="url(#txtShadow)">
            <text x="450" y="55" fill="rgba(255,255,255,0.92)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="34" font-weight="800" letter-spacing="2" text-anchor="middle">TIRED OF SHALLOW CONNECTIONS?</text>
            <text x="450" y="130" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="62" font-weight="900" letter-spacing="-1.5" text-anchor="middle">Meet someone who</text>
            <text x="450" y="205" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="70" font-weight="900" letter-spacing="-1" text-anchor="middle">truly listens.</text>
        </g>
    </svg>`);

    await sharp(s1OverlaySvg).png().toFile(path.join(overlayDir, 'overlay_scene_1.png'));
    await sharp(s1BaseBuf).composite([{ input: s1OverlaySvg, top: 0, left: 0 }]).jpeg({ quality: 95 }).toFile(path.join(storyboardDir, 'storyboard_scene_1.jpg'));
    console.log('  ✓ Saved Scene 1 overlay & storyboard');


    // ─────────────────────────────────────────────────────────────
    // SCENE 2: Real Conversations & Long-Term Memory
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Building Scene 2: Real Conversations & Memory...');
    const s2BaseBuf = await saveCleanBase('portrait_2_memory.jpg', 'clean_scene_2.jpg');

    const s2OverlaySvg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="topVignette2" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#07030a" stop-opacity="0.88"/>
                <stop offset="35%" stop-color="#07030a" stop-opacity="0.3"/>
                <stop offset="100%" stop-color="#07030a" stop-opacity="0.0"/>
            </linearGradient>
            <filter id="txtShadow2" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#000000" flood-opacity="0.95"/>
            </filter>
        </defs>

        <rect width="${WIDTH}" height="700" fill="url(#topVignette2)"/>

        <!-- Top Badge (Safe Zone Y: 460) -->
        <g transform="translate(320, 460)" filter="url(#txtShadow2)">
            <rect width="440" height="52" rx="26" fill="rgba(18, 10, 26, 0.9)" stroke="rgba(232, 139, 148, 0.45)" stroke-width="1.5"/>
            <text x="220" y="34" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="18" font-weight="900" letter-spacing="3" text-anchor="middle">LONG-TERM MEMORY</text>
        </g>

        <!-- Main Title (Safe Zone Y: 535) -->
        <g transform="translate(90, 535)" filter="url(#txtShadow2)">
            <text x="450" y="55" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="58" font-weight="900" letter-spacing="-1" text-anchor="middle">She remembers your life.</text>
            <text x="450" y="125" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="64" font-weight="900" letter-spacing="-0.5" text-anchor="middle">Never forgets a detail.</text>
        </g>
    </svg>`);

    await sharp(s2OverlaySvg).png().toFile(path.join(overlayDir, 'overlay_scene_2.png'));
    await sharp(s2BaseBuf).composite([{ input: s2OverlaySvg, top: 0, left: 0 }]).jpeg({ quality: 95 }).toFile(path.join(storyboardDir, 'storyboard_scene_2.jpg'));
    console.log('  ✓ Saved Scene 2 overlay & storyboard');


    // ─────────────────────────────────────────────────────────────
    // SCENE 3: Real-Time Voice Calls & Instant HD Photos
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Building Scene 3: Voice Calls & HD Photos...');
    const s3BaseBuf = await saveCleanBase('portrait_3_voice.jpg', 'clean_scene_3.jpg');

    const s3OverlaySvg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="topVignette3" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#07030a" stop-opacity="0.88"/>
                <stop offset="35%" stop-color="#07030a" stop-opacity="0.3"/>
                <stop offset="100%" stop-color="#07030a" stop-opacity="0.0"/>
            </linearGradient>
            <filter id="txtShadow3" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#000000" flood-opacity="0.95"/>
            </filter>
        </defs>

        <rect width="${WIDTH}" height="700" fill="url(#topVignette3)"/>

        <!-- Top Badge (Safe Zone Y: 460) -->
        <g transform="translate(300, 460)" filter="url(#txtShadow3)">
            <rect width="480" height="52" rx="26" fill="rgba(18, 10, 26, 0.9)" stroke="rgba(232, 139, 148, 0.45)" stroke-width="1.5"/>
            <text x="240" y="34" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="18" font-weight="900" letter-spacing="3" text-anchor="middle">REAL-TIME VOICE CALLS</text>
        </g>

        <!-- Main Title (Safe Zone Y: 535) -->
        <g transform="translate(90, 535)" filter="url(#txtShadow3)">
            <text x="450" y="55" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="58" font-weight="900" letter-spacing="-1" text-anchor="middle">Real Voice Calls.</text>
            <text x="450" y="125" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="64" font-weight="900" letter-spacing="-0.5" text-anchor="middle">Natural tone and emotion.</text>
        </g>
    </svg>`);

    await sharp(s3OverlaySvg).png().toFile(path.join(overlayDir, 'overlay_scene_3.png'));
    await sharp(s3BaseBuf).composite([{ input: s3OverlaySvg, top: 0, left: 0 }]).jpeg({ quality: 95 }).toFile(path.join(storyboardDir, 'storyboard_scene_3.jpg'));
    console.log('  ✓ Saved Scene 3 overlay & storyboard');


    // ─────────────────────────────────────────────────────────────
    // ─────────────────────────────────────────────────────────────
    // SCENE 4: Private Sanctuary & Smart Toy Integration
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Building Scene 4: Smart Hardware Sync & Private Sanctuary...');
    const s4BaseBuf = await saveCleanBase('portrait_4_intimacy.jpg', 'clean_scene_4.jpg');

    const s4OverlaySvg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="topVignette4" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#07030a" stop-opacity="0.90"/>
                <stop offset="35%" stop-color="#07030a" stop-opacity="0.35"/>
                <stop offset="100%" stop-color="#07030a" stop-opacity="0.0"/>
            </linearGradient>
            <linearGradient id="botVignette4" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stop-color="#07030a" stop-opacity="0.95"/>
                <stop offset="40%" stop-color="#07030a" stop-opacity="0.6"/>
                <stop offset="100%" stop-color="#07030a" stop-opacity="0.0"/>
            </linearGradient>
            <filter id="txtShadow4" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#000000" flood-opacity="0.95"/>
            </filter>
        </defs>

        <rect width="${WIDTH}" height="700" fill="url(#topVignette4)"/>
        <rect y="1100" width="${WIDTH}" height="820" fill="url(#botVignette4)"/>

        <!-- Top Badge (Safe Zone Y: 460) -->
        <g transform="translate(270, 460)" filter="url(#txtShadow4)">
            <rect width="540" height="52" rx="26" fill="rgba(18, 10, 26, 0.9)" stroke="rgba(232, 139, 148, 0.45)" stroke-width="1.5"/>
            <text x="270" y="34" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="18" font-weight="900" letter-spacing="3" text-anchor="middle">SMART HARDWARE &amp; PRIVACY</text>
        </g>

        <!-- Main Title (Safe Zone Y: 535) -->
        <g transform="translate(90, 535)" filter="url(#txtShadow4)">
            <text x="450" y="55" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="58" font-weight="900" letter-spacing="-1" text-anchor="middle">Tactile Intimacy.</text>
            <text x="450" y="125" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="64" font-weight="900" letter-spacing="-0.5" text-anchor="middle">Zero-Knowledge Privacy.</text>
        </g>

        <!-- Glassmorphism Hardware Showcase Card (Safe Zone Y: 1240) -->
        <g transform="translate(60, 1240)" filter="url(#txtShadow4)">
            <rect width="960" height="490" rx="36" fill="rgba(15, 10, 22, 0.88)" stroke="rgba(232, 139, 148, 0.35)" stroke-width="2"/>
            
            <text x="480" y="46" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="25" font-weight="800" text-anchor="middle">Seamless Smart Toy &amp; Haptic Sync</text>
            <text x="480" y="78" fill="rgba(255,255,255,0.65)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="16" text-anchor="middle">Syncs tactile rhythm and intensity to companion conversation in real time</text>

            <!-- Row 1: LELO, Lovense, Kiiroo -->
            <g transform="translate(30, 105)">
                <!-- LELO -->
                <rect width="280" height="110" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="140" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="800" text-anchor="middle">LELO</text>
                <text x="140" y="65" fill="rgba(255,255,255,0.55)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">Luxury Haptic Control</text>
                <text x="140" y="92" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" letter-spacing="1" text-anchor="middle">● SYNCED</text>

                <!-- Lovense -->
                <rect x="310" width="280" height="110" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="450" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="800" text-anchor="middle">Lovense</text>
                <text x="450" y="65" fill="rgba(255,255,255,0.55)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">Real-Time Sync</text>
                <text x="450" y="92" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" letter-spacing="1" text-anchor="middle">● SYNCED</text>

                <!-- Kiiroo -->
                <rect x="620" width="280" height="110" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="760" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="800" text-anchor="middle">Kiiroo</text>
                <text x="760" y="65" fill="rgba(255,255,255,0.55)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">Interactive Touch</text>
                <text x="760" y="92" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" letter-spacing="1" text-anchor="middle">● SYNCED</text>
            </g>

            <!-- Row 2: We-Vibe, Fleshlight Launch, Kiiroo Keon -->
            <g transform="translate(30, 230)">
                <!-- We-Vibe -->
                <rect width="280" height="110" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="140" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="800" text-anchor="middle">We-Vibe</text>
                <text x="140" y="65" fill="rgba(255,255,255,0.55)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">Partner-Mode Pairing</text>
                <text x="140" y="92" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" letter-spacing="1" text-anchor="middle">● SYNCED</text>

                <!-- Fleshlight Launch -->
                <rect x="310" width="280" height="110" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="450" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="800" text-anchor="middle">Fleshlight Launch</text>
                <text x="450" y="65" fill="rgba(255,255,255,0.55)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">Stroke Control</text>
                <text x="450" y="92" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" letter-spacing="1" text-anchor="middle">● SYNCED</text>

                <!-- Kiiroo Keon -->
                <rect x="620" width="280" height="110" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="760" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="800" text-anchor="middle">Kiiroo Keon</text>
                <text x="760" y="65" fill="rgba(255,255,255,0.55)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">High-Speed Feedback</text>
                <text x="760" y="92" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" letter-spacing="1" text-anchor="middle">● SYNCED</text>
            </g>

            <!-- Encrypted Privacy Banner in Card -->
            <g transform="translate(30, 360)">
                <rect width="900" height="100" rx="20" fill="rgba(196, 98, 106, 0.15)" stroke="rgba(232, 139, 148, 0.4)" stroke-width="1.5"/>
                <text x="450" y="42" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="19" font-weight="800" text-anchor="middle">🔒 100% Zero-Knowledge Encrypted Privacy</text>
                <text x="450" y="74" fill="rgba(255,255,255,0.7)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="15" text-anchor="middle">Your private moments and biometric hardware data remain completely confidential</text>
            </g>
        </g>
    </svg>`);

    await sharp(s4OverlaySvg).png().toFile(path.join(overlayDir, 'overlay_scene_4.png'));
    await sharp(s4BaseBuf).composite([{ input: s4OverlaySvg, top: 0, left: 0 }]).jpeg({ quality: 95 }).toFile(path.join(storyboardDir, 'storyboard_scene_4.jpg'));
    console.log('  ✓ Saved Scene 4 overlay & storyboard');


    // ─────────────────────────────────────────────────────────────
    // SCENE 5: Brand Hero & Call to Action (zanmi.app)
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Building Scene 5: Call to Action...');
    const s5BaseBuf = await saveCleanBase('portrait_5_hero.jpg', 'clean_scene_5.jpg');

    const s5OverlaySvg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="topVignette5" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#07030a" stop-opacity="0.88"/>
                <stop offset="35%" stop-color="#07030a" stop-opacity="0.3"/>
                <stop offset="100%" stop-color="#07030a" stop-opacity="0.0"/>
            </linearGradient>
            <linearGradient id="botVignette5" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stop-color="#07030a" stop-opacity="0.92"/>
                <stop offset="35%" stop-color="#07030a" stop-opacity="0.4"/>
                <stop offset="100%" stop-color="#07030a" stop-opacity="0.0"/>
            </linearGradient>
            <linearGradient id="btnGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#C4626A"/>
                <stop offset="100%" stop-color="#e07a82"/>
            </linearGradient>
            <filter id="txtShadow5" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#000000" flood-opacity="0.95"/>
            </filter>
        </defs>

        <rect width="${WIDTH}" height="700" fill="url(#topVignette5)"/>
        <rect y="1200" width="${WIDTH}" height="720" fill="url(#botVignette5)"/>

        <!-- Brand Name & Headline (Safe Zone Y: 460 - 640) -->
        <g filter="url(#txtShadow5)">
            <text x="540" y="500" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="68" font-weight="900" letter-spacing="6" text-anchor="middle">ZANMI</text>
            <text x="540" y="545" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="20" font-weight="800" letter-spacing="5" text-anchor="middle">AI COMPANION</text>
            <text x="540" y="625" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="52" font-weight="900" letter-spacing="-1" text-anchor="middle">Your companion is waiting.</text>
        </g>

        <!-- Huge Clean Glowing CTA Button (Safe Zone Y: 1300 to 1420) -->
        <g transform="translate(100, 1300)" filter="url(#txtShadow5)">
            <rect width="880" height="110" rx="55" fill="url(#btnGrad)" stroke="#FFFFFF" stroke-width="2" />
            <text x="440" y="68" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="34" font-weight="900" letter-spacing="3" text-anchor="middle">START FREE AT ZANMI.APP →</text>
        </g>

        <!-- Subtext (Safe Zone Y: 1455) -->
        <g filter="url(#txtShadow5)">
            <text x="540" y="1455" fill="rgba(255,255,255,0.85)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="19" font-weight="600" letter-spacing="1" text-anchor="middle">Free daily messaging • Available in your browser</text>
        </g>
    </svg>`);

    await sharp(s5OverlaySvg).png().toFile(path.join(overlayDir, 'overlay_scene_5.png'));
    await sharp(s5BaseBuf).composite([{ input: s5OverlaySvg, top: 0, left: 0 }]).jpeg({ quality: 95 }).toFile(path.join(storyboardDir, 'storyboard_scene_5.jpg'));
    console.log('  ✓ Saved Scene 5 overlay & storyboard');

    console.log('🎉 ALL 5 CLEAN PLATES, MINIMAL OVERLAYS, & STORYBOARD FRAMES READY!');
}

buildStoryboardsAndOverlays().catch(err => {
    console.error('❌ Error building V2 storyboards:', err);
    process.exit(1);
});
