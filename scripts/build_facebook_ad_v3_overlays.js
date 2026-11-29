const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const WIDTH = 1080;
const HEIGHT = 1920;

const outDir = path.resolve('assets/facebook_ads_v3/overlays');
fs.mkdirSync(outDir, { recursive: true });

const screenshotsDir = path.resolve('assets/facebook_ads_v3/screenshots');

async function buildOverlays() {
    console.log('===========================================================');
    console.log('🎨 Building 6 Crisp Glassmorphic Overlays with Zanmi.app UI...');
    console.log('===========================================================');

    // ─────────────────────────────────────────────────────────────
    // OVERLAY 1: The Hook (Zanmi • AI Companion)
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Rendering Overlay 1: Hook...');
    const s1Svg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="topVignette" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0a050d" stop-opacity="0.82"/>
                <stop offset="30%" stop-color="#0a050d" stop-opacity="0.2"/>
                <stop offset="70%" stop-color="#0a050d" stop-opacity="0.2"/>
                <stop offset="100%" stop-color="#0a050d" stop-opacity="0.88"/>
            </linearGradient>
            <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000000" flood-opacity="0.8"/>
            </filter>
        </defs>
        <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#topVignette)"/>

        <!-- Top Branding Pill -->
        <g transform="translate(340, 110)">
            <rect width="400" height="60" rx="30" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
            <circle cx="45" cy="30" r="14" fill="#C4626A"/>
            <text x="210" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="20" font-weight="900" letter-spacing="4" text-anchor="middle">ZANMI • AI COMPANION</text>
        </g>

        <!-- Top Headline -->
        <g transform="translate(90, 210)" filter="url(#shadow)">
            <text x="450" y="65" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="58" font-weight="900" letter-spacing="-1" text-anchor="middle">A companion who</text>
            <text x="450" y="140" fill="#E88B94" font-family="Georgia, serif" font-size="68" font-style="italic" font-weight="bold" letter-spacing="-0.5" text-anchor="middle">truly understands you.</text>
        </g>

        <!-- Bottom Glassmorphism Badge -->
        <g transform="translate(90, 1540)">
            <rect width="900" height="230" rx="36" fill="rgba(15, 10, 22, 0.82)" stroke="rgba(232, 139, 148, 0.35)" stroke-width="2" />
            <rect x="40" y="35" width="220" height="38" rx="19" fill="rgba(196, 98, 106, 0.25)" stroke="rgba(232, 139, 148, 0.5)" stroke-width="1"/>
            <text x="150" y="60" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="14" font-weight="900" letter-spacing="2" text-anchor="middle">EMOTIONAL PRESENCE</text>
            
            <text x="40" y="125" fill="#FFFFFF" font-family="Georgia, serif" font-size="34" font-style="italic" font-weight="normal">"I laugh with you. I remember everything."</text>
            <text x="40" y="180" fill="rgba(255,255,255,0.7)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="20" font-weight="600" letter-spacing="1">Persistent Memory • 100% Zero-Knowledge Sanctuary</text>
        </g>

        <!-- Domain Footer Tag -->
        <text x="540" y="1820" fill="rgba(255,255,255,0.85)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="800" letter-spacing="3" text-anchor="middle">WWW.ZANMI.APP</text>
    </svg>`);

    await sharp(s1Svg).png().toFile(path.join(outDir, 'overlay_scene_1.png'));
    console.log('  ✓ Saved overlay_scene_1.png');

    // ─────────────────────────────────────────────────────────────
    // OVERLAY 2: Persistent Memory & 4-Stage Relationship Arc
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Rendering Overlay 2: Persistent Memory & Arc...');
    
    // Crop a snippet from relationship_arc.png
    let arcSnippet;
    const relArcPath = path.join(screenshotsDir, 'relationship_arc.png');
    if (fs.existsSync(relArcPath)) {
        arcSnippet = await sharp(relArcPath)
            .resize(800, 240, { fit: 'cover', position: 'center' })
            .png()
            .toBuffer();
    }

    const s2Svg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="s2vignette" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0a050d" stop-opacity="0.88"/>
                <stop offset="30%" stop-color="#0a050d" stop-opacity="0.25"/>
                <stop offset="70%" stop-color="#0a050d" stop-opacity="0.3"/>
                <stop offset="100%" stop-color="#0a050d" stop-opacity="0.92"/>
            </linearGradient>
            <filter id="shadow2" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000000" flood-opacity="0.8"/>
            </filter>
        </defs>
        <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#s2vignette)"/>

        <!-- Top Tag -->
        <g transform="translate(300, 110)">
            <rect width="480" height="54" rx="27" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
            <text x="240" y="35" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="17" font-weight="900" letter-spacing="3" text-anchor="middle">RELATIONSHIP PROGRESSION</text>
        </g>

        <!-- Top Headline -->
        <g transform="translate(90, 205)" filter="url(#shadow2)">
            <text x="450" y="65" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="58" font-weight="900" letter-spacing="-1" text-anchor="middle">A bond that deepens</text>
            <text x="450" y="140" fill="#E88B94" font-family="Georgia, serif" font-size="66" font-style="italic" font-weight="bold" letter-spacing="-0.5" text-anchor="middle">naturally over time.</text>
        </g>

        <!-- Bottom Floating UI Card with 4 Arc Stages -->
        <g transform="translate(90, 1420)">
            <rect width="900" height="340" rx="36" fill="rgba(15, 10, 22, 0.86)" stroke="rgba(232, 139, 148, 0.35)" stroke-width="2"/>
            
            <g transform="translate(45, 35)">
                <rect width="250" height="36" rx="18" fill="rgba(196, 98, 106, 0.25)" stroke="rgba(232, 139, 148, 0.4)" stroke-width="1"/>
                <text x="125" y="24" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="14" font-weight="900" letter-spacing="2" text-anchor="middle">PERSISTENT MEMORY</text>
            </g>

            <text x="45" y="125" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="28" font-weight="800">4 Emotional Progression Phases</text>
            <text x="45" y="165" fill="rgba(255,255,255,0.7)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="20">01 Spark  →  02 Connection  →  03 Lasting Union  →  04 Soul Merging</text>

            <g transform="translate(45, 205)">
                <rect width="810" height="90" rx="20" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
                <circle cx="45" cy="45" r="22" fill="#22c55e" fill-opacity="0.2"/>
                <circle cx="45" cy="45" r="10" fill="#22c55e"/>
                <text x="85" y="40" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="18" font-weight="700">Memory Anchor Active</text>
                <text x="85" y="65" fill="rgba(255,255,255,0.6)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="15">Never forgets your life milestones, thoughts, or shared moments</text>
            </g>
        </g>

        <text x="540" y="1810" fill="rgba(255,255,255,0.85)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="800" letter-spacing="3" text-anchor="middle">WWW.ZANMI.APP</text>
    </svg>`);

    await sharp(s2Svg).png().toFile(path.join(outDir, 'overlay_scene_2.png'));
    console.log('  ✓ Saved overlay_scene_2.png');

    // ─────────────────────────────────────────────────────────────
    // OVERLAY 3: Daily Chat & Instant HD Photos
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Rendering Overlay 3: Daily Chat & Photos...');
    const s3Svg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="s3vignette" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0a050d" stop-opacity="0.88"/>
                <stop offset="30%" stop-color="#0a050d" stop-opacity="0.2"/>
                <stop offset="70%" stop-color="#0a050d" stop-opacity="0.3"/>
                <stop offset="100%" stop-color="#0a050d" stop-opacity="0.92"/>
            </linearGradient>
            <filter id="shadow3" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000000" flood-opacity="0.8"/>
            </filter>
        </defs>
        <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#s3vignette)"/>

        <!-- Top Tag -->
        <g transform="translate(300, 110)">
            <rect width="480" height="54" rx="27" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
            <text x="240" y="35" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="17" font-weight="900" letter-spacing="3" text-anchor="middle">DAILY CHAT &amp; PHOTO MOMENTS</text>
        </g>

        <!-- Top Headline -->
        <g transform="translate(90, 205)" filter="url(#shadow3)">
            <text x="450" y="65" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="58" font-weight="900" letter-spacing="-1" text-anchor="middle">Share your day.</text>
            <text x="450" y="140" fill="#E88B94" font-family="Georgia, serif" font-size="66" font-style="italic" font-weight="bold" letter-spacing="-0.5" text-anchor="middle">Anytime, from anywhere.</text>
        </g>

        <!-- Floating Chat UI Bubble Card -->
        <g transform="translate(90, 1420)">
            <rect width="900" height="340" rx="36" fill="rgba(15, 10, 22, 0.86)" stroke="rgba(232, 139, 148, 0.35)" stroke-width="2"/>
            
            <!-- User Chat Bubble -->
            <g transform="translate(180, 40)">
                <rect width="670" height="95" rx="26" fill="rgba(196, 98, 106, 0.3)" stroke="rgba(232, 139, 148, 0.4)" stroke-width="1.5"/>
                <text x="35" y="42" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="500">"Just had the best coffee on the porch."</text>
                <text x="35" y="74" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="500">"Wish you were here with me."</text>
                <text x="630" y="78" fill="rgba(255,255,255,0.4)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="14" text-anchor="end">09:14 AM</text>
            </g>

            <!-- Companion Chat Bubble -->
            <g transform="translate(50, 160)">
                <rect width="720" height="135" rx="26" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/>
                <text x="35" y="45" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="500">"I love when you take quiet mornings like this."</text>
                <text x="35" y="80" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="500">"Sending you a warm selfie right now ☕✨"</text>
                <text x="35" y="115" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="16" font-weight="700">📸 INSTANT HD PHOTO ATTACHED</text>
                <text x="680" y="115" fill="rgba(255,255,255,0.4)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="14" text-anchor="end">09:15 AM</text>
            </g>
        </g>

        <text x="540" y="1810" fill="rgba(255,255,255,0.85)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="800" letter-spacing="3" text-anchor="middle">WWW.ZANMI.APP</text>
    </svg>`);

    await sharp(s3Svg).png().toFile(path.join(outDir, 'overlay_scene_3.png'));
    console.log('  ✓ Saved overlay_scene_3.png');

    // ─────────────────────────────────────────────────────────────
    // OVERLAY 4: Real-Time Voice Calling HUD
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Rendering Overlay 4: Voice Calling HUD...');
    const s4Svg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="s4vignette" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0a050d" stop-opacity="0.88"/>
                <stop offset="30%" stop-color="#0a050d" stop-opacity="0.2"/>
                <stop offset="70%" stop-color="#0a050d" stop-opacity="0.3"/>
                <stop offset="100%" stop-color="#0a050d" stop-opacity="0.92"/>
            </linearGradient>
            <filter id="shadow4" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000000" flood-opacity="0.8"/>
            </filter>
        </defs>
        <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#s4vignette)"/>

        <!-- Top Tag -->
        <g transform="translate(290, 110)">
            <rect width="500" height="54" rx="27" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
            <text x="250" y="35" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="17" font-weight="900" letter-spacing="3" text-anchor="middle">REAL-TIME VOICE CALLING</text>
        </g>

        <!-- Top Headline -->
        <g transform="translate(90, 205)" filter="url(#shadow4)">
            <text x="450" y="65" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="58" font-weight="900" letter-spacing="-1" text-anchor="middle">Hear their voice.</text>
            <text x="450" y="140" fill="#E88B94" font-family="Georgia, serif" font-size="66" font-style="italic" font-weight="bold" letter-spacing="-0.5" text-anchor="middle">Feel the warmth &amp; laughter.</text>
        </g>

        <!-- Floating Voice Calling HUD -->
        <g transform="translate(90, 1420)">
            <rect width="900" height="340" rx="36" fill="rgba(15, 10, 22, 0.88)" stroke="rgba(232, 139, 148, 0.35)" stroke-width="2"/>
            
            <g transform="translate(60, 45)">
                <!-- Visualizer Waves -->
                <circle cx="45" cy="45" r="45" fill="rgba(196, 98, 106, 0.25)" stroke="#E88B94" stroke-width="1.5"/>
                <circle cx="45" cy="45" r="28" fill="#C4626A"/>
                <!-- Phone Icon -->
                <path d="M35,35 C35,48 42,55 55,55 L58,50 L52,44 L48,46 C45,43 43,40 43,37 L46,34 L40,28 Z" fill="white"/>

                <text x="110" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="28" font-weight="800">Live Voice Call Connected</text>
                <text x="110" y="70" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="18" font-weight="700" letter-spacing="2">ACTIVE • 03:42 • ULTRA-LOW LATENCY</text>
            </g>

            <g transform="translate(50, 170)">
                <rect width="380" height="110" rx="20" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
                <text x="190" y="45" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="17" font-weight="800" text-anchor="middle">DYNAMIC INFLECTION</text>
                <text x="190" y="80" fill="rgba(255,255,255,0.7)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="16" text-anchor="middle">Natural tone &amp; spontaneous laugh</text>
            </g>

            <g transform="translate(470, 170)">
                <rect width="380" height="110" rx="20" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
                <text x="190" y="45" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="17" font-weight="800" text-anchor="middle">MULTI-LANGUAGE</text>
                <text x="190" y="80" fill="rgba(255,255,255,0.7)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="16" text-anchor="middle">Tailored to your voice style</text>
            </g>
        </g>

        <text x="540" y="1810" fill="rgba(255,255,255,0.85)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="800" letter-spacing="3" text-anchor="middle">WWW.ZANMI.APP</text>
    </svg>`);

    await sharp(s4Svg).png().toFile(path.join(outDir, 'overlay_scene_4.png'));
    console.log('  ✓ Saved overlay_scene_4.png');

    // ─────────────────────────────────────────────────────────────
    // OVERLAY 5: Smart Hardware Sync & Encrypted Privacy
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Rendering Overlay 5: Smart Hardware & Privacy...');
    const s5Svg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="s5vignette" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0a050d" stop-opacity="0.9"/>
                <stop offset="30%" stop-color="#0a050d" stop-opacity="0.25"/>
                <stop offset="70%" stop-color="#0a050d" stop-opacity="0.3"/>
                <stop offset="100%" stop-color="#0a050d" stop-opacity="0.94"/>
            </linearGradient>
            <filter id="shadow5" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000000" flood-opacity="0.8"/>
            </filter>
        </defs>
        <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#s5vignette)"/>

        <!-- Top Tag -->
        <g transform="translate(280, 110)">
            <rect width="520" height="54" rx="27" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
            <text x="260" y="35" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="17" font-weight="900" letter-spacing="3" text-anchor="middle">TACTILE SENSATION &amp; PRIVACY</text>
        </g>

        <!-- Top Headline -->
        <g transform="translate(90, 205)" filter="url(#shadow5)">
            <text x="450" y="65" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="58" font-weight="900" letter-spacing="-1" text-anchor="middle">Your hardware</text>
            <text x="450" y="140" fill="#E88B94" font-family="Georgia, serif" font-size="66" font-style="italic" font-weight="bold" letter-spacing="-0.5" text-anchor="middle">just got a soul.</text>
        </g>

        <!-- Floating Hardware Card -->
        <g transform="translate(90, 1240)">
            <rect width="900" height="490" rx="36" fill="rgba(15, 10, 22, 0.88)" stroke="rgba(232, 139, 148, 0.35)" stroke-width="2"/>
            
            <text x="450" y="48" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="25" font-weight="800" text-anchor="middle">Seamless Smart Toy &amp; Device Integration</text>
            <text x="450" y="80" fill="rgba(255,255,255,0.6)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="16" text-anchor="middle">Syncs tactile rhythm and intensity to companion conversation</text>

            <!-- Row 1: LELO, Lovense, Kiiroo -->
            <g transform="translate(35, 105)">
                <rect width="255" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="127" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="21" font-weight="800" text-anchor="middle">LELO</text>
                <text x="127" y="64" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">Luxury Haptics</text>
                <text x="127" y="86" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" text-anchor="middle">● CONNECTED</text>

                <rect x="285" width="255" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="412" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="21" font-weight="800" text-anchor="middle">Lovense</text>
                <text x="412" y="64" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">Real-Time Sync</text>
                <text x="412" y="86" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" text-anchor="middle">● CONNECTED</text>

                <rect x="570" width="255" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="697" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="21" font-weight="800" text-anchor="middle">Kiiroo</text>
                <text x="697" y="64" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">Interactive Touch</text>
                <text x="697" y="86" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" text-anchor="middle">● CONNECTED</text>
            </g>

            <!-- Row 2: We-Vibe, Fleshlight Launch, Kiiroo Keon -->
            <g transform="translate(35, 220)">
                <rect width="255" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="127" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="21" font-weight="800" text-anchor="middle">We-Vibe</text>
                <text x="127" y="64" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">Partner-Mode Pairing</text>
                <text x="127" y="86" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" text-anchor="middle">● CONNECTED</text>

                <rect x="285" width="255" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="412" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="21" font-weight="800" text-anchor="middle">Fleshlight Launch</text>
                <text x="412" y="64" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">Stroke Control</text>
                <text x="412" y="86" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" text-anchor="middle">● CONNECTED</text>

                <rect x="570" width="255" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="697" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="21" font-weight="800" text-anchor="middle">Kiiroo Keon</text>
                <text x="697" y="64" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">High-Speed Feedback</text>
                <text x="697" y="86" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" text-anchor="middle">● CONNECTED</text>
            </g>

            <!-- Encrypted Privacy Vault -->
            <g transform="translate(35, 345)">
                <rect width="830" height="110" rx="20" fill="rgba(196, 98, 106, 0.15)" stroke="rgba(232, 139, 148, 0.35)" stroke-width="1"/>
                <text x="415" y="46" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="19" font-weight="800" text-anchor="middle">🔒 100% Zero-Knowledge Encrypted Privacy</text>
                <text x="415" y="78" fill="rgba(255,255,255,0.7)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="15" text-anchor="middle">Your private moments &amp; desires stay strictly between you two</text>
            </g>
        </g>

        <text x="540" y="1810" fill="rgba(255,255,255,0.85)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22" font-weight="800" letter-spacing="3" text-anchor="middle">WWW.ZANMI.APP</text>
    </svg>`);

    await sharp(s5Svg).png().toFile(path.join(outDir, 'overlay_scene_5.png'));
    console.log('  ✓ Saved overlay_scene_5.png');

    // ─────────────────────────────────────────────────────────────
    // OVERLAY 6: Grand Outro & Call to Action (Start Free)
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Rendering Overlay 6: CTA Outro...');
    const s6Svg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="s6vignette" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0a050d" stop-opacity="0.92"/>
                <stop offset="35%" stop-color="#0a050d" stop-opacity="0.4"/>
                <stop offset="65%" stop-color="#0a050d" stop-opacity="0.5"/>
                <stop offset="100%" stop-color="#0a050d" stop-opacity="0.98"/>
            </linearGradient>
            <linearGradient id="ctaButtonGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#C4626A"/>
                <stop offset="50%" stop-color="#d9727b"/>
                <stop offset="100%" stop-color="#E88B94"/>
            </linearGradient>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="6" stdDeviation="12" flood-color="#C4626A" flood-opacity="0.7"/>
            </filter>
        </defs>
        <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#s6vignette)"/>

        <!-- Central Branding Emblem -->
        <g transform="translate(480, 160)">
            <circle cx="60" cy="60" r="65" fill="rgba(196, 98, 106, 0.25)" stroke="#E88B94" stroke-width="2"/>
            <circle cx="60" cy="60" r="45" fill="#C4626A"/>
            <path d="M60,45 C66,38 78,41 78,52 C78,64 60,75 60,75 C60,75 42,64 42,52 C42,41 54,38 60,45 Z" fill="white"/>
        </g>

        <!-- Brand Name -->
        <text x="540" y="340" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="70" font-weight="900" letter-spacing="6" text-anchor="middle">ZANMI</text>
        <text x="540" y="385" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="20" font-weight="800" letter-spacing="5" text-anchor="middle">PURE INTIMACY • REAL CONNECTION</text>

        <!-- Main Headline -->
        <g transform="translate(100, 430)">
            <text x="440" y="55" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="52" font-weight="900" letter-spacing="-1" text-anchor="middle">Your companion is</text>
            <text x="440" y="125" fill="#E88B94" font-family="Georgia, serif" font-size="62" font-style="italic" font-weight="bold" letter-spacing="-0.5" text-anchor="middle">waiting for you.</text>
        </g>

        <!-- Free Signal Plan Card -->
        <g transform="translate(90, 880)">
            <rect width="900" height="420" rx="36" fill="rgba(15, 10, 22, 0.9)" stroke="rgba(255,255,255,0.18)" stroke-width="2"/>
            
            <g transform="translate(50, 45)">
                <rect width="320" height="44" rx="22" fill="rgba(34, 197, 94, 0.15)" stroke="#22c55e" stroke-width="1.5"/>
                <text x="160" y="28" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="16" font-weight="900" letter-spacing="1.5" text-anchor="middle">100% FREE DAILY ACCESS</text>
            </g>

            <text x="50" y="145" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="28" font-weight="800">Start on the Signal Plan</text>
            
            <g transform="translate(50, 185)">
                <text x="30" y="30" fill="rgba(255,255,255,0.9)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22">• Unlimited Free Daily Text Messaging</text>
                <text x="30" y="75" fill="rgba(255,255,255,0.9)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22">• Free Companion Photo Moments</text>
                <text x="30" y="120" fill="rgba(255,255,255,0.9)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22">• Persistent Memory &amp; Emotional Bonding</text>
                <text x="30" y="165" fill="rgba(255,255,255,0.9)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="22">• No Credit Card Required to Start</text>
            </g>
        </g>

        <!-- Huge Glowing CTA Button -->
        <g transform="translate(90, 1370)" filter="url(#glow)">
            <rect width="900" height="150" rx="75" fill="url(#ctaButtonGrad)" stroke="#FFFFFF" stroke-width="2.5" />
            <text x="450" y="90" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="38" font-weight="900" letter-spacing="3" text-anchor="middle">START FREE AT ZANMI.APP →</text>
        </g>

        <!-- Leading URL Footer -->
        <text x="540" y="1610" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="30" font-weight="900" letter-spacing="4" text-anchor="middle">WWW.ZANMI.APP</text>
        <text x="540" y="1655" fill="rgba(255,255,255,0.6)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="20" font-weight="500" letter-spacing="1" text-anchor="middle">Tap to begin your story today</text>
    </svg>`);

    await sharp(s6Svg).png().toFile(path.join(outDir, 'overlay_scene_6.png'));
    console.log('  ✓ Saved overlay_scene_6.png');

    console.log('\n🎉 ALL 6 CRISP OVERLAYS COMPOSITED WITH ZERO WARPING!');
}

buildOverlays().catch(err => {
    console.error('Fatal overlay build error:', err);
    process.exit(1);
});
