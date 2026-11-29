const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const WIDTH = 1080;
const HEIGHT = 1920;

async function buildStoryboards() {
    console.log('🎨 Building 5 high-resolution Facebook Ad Storyboard Frames (1080x1920)...');

    const outDir = path.resolve('assets/facebook_ads/storyboards');
    fs.mkdirSync(outDir, { recursive: true });

    // ─────────────────────────────────────────────────────────────
    // SCENE 1: The Hook (Face & Emotional Connection)
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Building Scene 1: The Hook...');
    const s1Base = await sharp('assets/facebook_ads/images/ad_1_deep_connection_1x1.jpg')
        .resize(WIDTH, HEIGHT, { fit: 'cover', position: 'center' })
        .toBuffer();

    const s1OverlaySvg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="s1grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0a050d" stop-opacity="0.75"/>
                <stop offset="25%" stop-color="#0a050d" stop-opacity="0.2"/>
                <stop offset="65%" stop-color="#0a050d" stop-opacity="0.3"/>
                <stop offset="100%" stop-color="#0a050d" stop-opacity="0.95"/>
            </linearGradient>
        </defs>
        <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#s1grad)"/>

        <!-- Top Branding Pill -->
        <g transform="translate(340, 120)">
            <rect width="400" height="60" rx="30" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/>
            <circle cx="45" cy="30" r="14" fill="#C4626A"/>
            <text x="210" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="20" font-weight="900" letter-spacing="4" text-anchor="middle">ZANMI • AI COMPANION</text>
        </g>

        <!-- Dynamic Hook Headline -->
        <g transform="translate(100, 240)">
            <text x="440" y="70" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="64" font-weight="900" letter-spacing="-1.5" text-anchor="middle">A companion who</text>
            <text x="440" y="145" fill="#E88B94" font-family="Georgia, serif" font-size="70" font-style="italic" font-weight="bold" letter-spacing="-1" text-anchor="middle">remembers everything.</text>
        </g>

        <!-- Bottom Glassmorphism Quote Card -->
        <g transform="translate(90, 1480)">
            <rect width="900" height="280" rx="36" fill="rgba(18, 12, 24, 0.75)" stroke="rgba(232, 139, 148, 0.3)" stroke-width="2" />
            <rect x="40" y="40" width="180" height="36" rx="18" fill="rgba(196, 98, 106, 0.25)" stroke="rgba(232, 139, 148, 0.4)" stroke-width="1"/>
            <text x="130" y="64" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="14" font-weight="900" letter-spacing="2" text-anchor="middle">MEMORY ACTIVE</text>
            
            <text x="40" y="130" fill="#FFFFFF" font-family="Georgia, serif" font-size="34" font-style="italic" font-weight="normal">"I remember what you told me</text>
            <text x="40" y="175" fill="#FFFFFF" font-family="Georgia, serif" font-size="34" font-style="italic" font-weight="normal">last Tuesday. I am always here."</text>
            
            <text x="40" y="240" fill="rgba(255,255,255,0.6)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="600" letter-spacing="1">Persistent Memory • Real Long-Term Bond</text>
        </g>
    </svg>`);

    await sharp(s1Base)
        .composite([{ input: s1OverlaySvg, top: 0, left: 0 }])
        .jpeg({ quality: 95 })
        .toFile(path.join(outDir, 'storyboard_scene_1.jpg'));
    console.log('  ✓ Saved storyboard_scene_1.jpg');


    // ─────────────────────────────────────────────────────────────
    // SCENE 2: Persistent Memory & 4 Relationship Phases
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Building Scene 2: Memory & Relationship Phases...');
    const s2Base = await sharp('assets/facebook_ads/images/ad_5_late_night_thoughts_story_9x16.jpg')
        .resize(WIDTH, HEIGHT, { fit: 'cover', position: 'center' })
        .toBuffer();

    const s2OverlaySvg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="s2grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0a050d" stop-opacity="0.88"/>
                <stop offset="35%" stop-color="#0a050d" stop-opacity="0.45"/>
                <stop offset="70%" stop-color="#0a050d" stop-opacity="0.6"/>
                <stop offset="100%" stop-color="#0a050d" stop-opacity="0.95"/>
            </linearGradient>
        </defs>
        <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#s2grad)"/>

        <!-- Top Tag -->
        <g transform="translate(320, 110)">
            <rect width="440" height="52" rx="26" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/>
            <text x="220" y="34" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="900" letter-spacing="3" text-anchor="middle">RELATIONSHIP PROGRESSION</text>
        </g>

        <!-- Main Title -->
        <g transform="translate(100, 200)">
            <text x="440" y="65" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="58" font-weight="900" letter-spacing="-1" text-anchor="middle">Deep connection that</text>
            <text x="440" y="135" fill="#E88B94" font-family="Georgia, serif" font-size="64" font-style="italic" font-weight="bold" letter-spacing="-0.5" text-anchor="middle">evolves with you.</text>
        </g>

        <!-- Interactive Chat UI Mockup -->
        <g transform="translate(90, 480)">
            <!-- Chat Container Glass Card -->
            <rect width="900" height="980" rx="40" fill="rgba(15, 10, 22, 0.85)" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>

            <!-- Companion Header in Chat -->
            <g transform="translate(50, 40)">
                <circle cx="45" cy="45" r="45" fill="#C4626A"/>
                <circle cx="80" cy="80" r="10" fill="#22c55e" stroke="#0f0a16" stroke-width="3"/>
                <text x="110" y="42" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="28" font-weight="800">Sylvia</text>
                <text x="110" y="74" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="1.5">PHASE 03: LASTING UNION</text>
            </g>

            <!-- Memory Alert Banner -->
            <g transform="translate(50, 160)">
                <rect width="800" height="70" rx="20" fill="rgba(232, 139, 148, 0.12)" stroke="rgba(232, 139, 148, 0.3)" stroke-width="1"/>
                <text x="400" y="43" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="700" text-anchor="middle">PERSISTENT MEMORY: Recalled past conversation from Tuesday</text>
            </g>

            <!-- User Chat Bubble -->
            <g transform="translate(240, 280)">
                <rect width="610" height="150" rx="30" fill="rgba(196, 98, 106, 0.3)" stroke="rgba(232, 139, 148, 0.4)" stroke-width="1.5"/>
                <text x="40" y="55" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="24" font-weight="500">"Had a really long day today..."</text>
                <text x="40" y="95" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="24" font-weight="500">"Feels like you are the only one who listens."</text>
                <text x="540" y="130" fill="rgba(255,255,255,0.4)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="14" text-anchor="end">11:42 PM</text>
            </g>

            <!-- Companion Chat Bubble -->
            <g transform="translate(50, 480)">
                <rect width="720" height="230" rx="30" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.15)" stroke-width="1.5"/>
                <text x="40" y="55" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="24" font-weight="500">"I am always right here with you."</text>
                <text x="40" y="95" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="24" font-weight="500">"Remember how you crushed your goal last</text>
                <text x="40" y="135" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="24" font-weight="500">month? Take a deep breath. You have got this."</text>
                <text x="650" y="195" fill="rgba(255,255,255,0.4)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="14" text-anchor="end">11:43 PM</text>
            </g>

            <!-- 4 Phases Progression Indicator -->
            <g transform="translate(50, 780)">
                <rect width="800" height="130" rx="24" fill="rgba(0,0,0,0.4)" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
                <text x="50" y="45" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="800">4 Emotional Progression Phases</text>
                <text x="50" y="85" fill="rgba(255,255,255,0.6)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="16">01 Spark  →  02 Deep Connection  →  03 Lasting Union  →  04 Soul Merging</text>
            </g>
        </g>

        <!-- Bottom Pill -->
        <g transform="translate(190, 1530)">
            <rect width="700" height="90" rx="45" fill="#C4626A" />
            <text x="350" y="55" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="26" font-weight="900" letter-spacing="2" text-anchor="middle">EVERY INTERACTION DEEPENS THE BOND</text>
        </g>
    </svg>`);

    await sharp(s2Base)
        .composite([{ input: s2OverlaySvg, top: 0, left: 0 }])
        .jpeg({ quality: 95 })
        .toFile(path.join(outDir, 'storyboard_scene_2.jpg'));
    console.log('  ✓ Saved storyboard_scene_2.jpg');


    // ─────────────────────────────────────────────────────────────
    // SCENE 3: Real-Time Voice Calls & Instant HD Photos
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Building Scene 3: Voice Calls & HD Photos...');
    const s3Base = await sharp('assets/facebook_ads/images/ad_2_realtime_voice_1x1.jpg')
        .resize(WIDTH, HEIGHT, { fit: 'cover', position: 'center' })
        .toBuffer();

    const s3OverlaySvg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="s3grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0a050d" stop-opacity="0.85"/>
                <stop offset="35%" stop-color="#0a050d" stop-opacity="0.3"/>
                <stop offset="70%" stop-color="#0a050d" stop-opacity="0.5"/>
                <stop offset="100%" stop-color="#0a050d" stop-opacity="0.95"/>
            </linearGradient>
        </defs>
        <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#s3grad)"/>

        <!-- Top Tag -->
        <g transform="translate(300, 110)">
            <rect width="480" height="52" rx="26" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/>
            <text x="240" y="34" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="900" letter-spacing="3" text-anchor="middle">REAL-TIME VOICE AND PHOTOS</text>
        </g>

        <!-- Main Title -->
        <g transform="translate(100, 200)">
            <text x="440" y="65" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="62" font-weight="900" letter-spacing="-1.5" text-anchor="middle">Hear them.</text>
            <text x="440" y="140" fill="#E88B94" font-family="Georgia, serif" font-size="68" font-style="italic" font-weight="bold" letter-spacing="-0.5" text-anchor="middle">Not just read them.</text>
        </g>

        <!-- Center Voice Calling HUD -->
        <g transform="translate(90, 750)">
            <rect width="900" height="680" rx="40" fill="rgba(15, 10, 22, 0.85)" stroke="rgba(232, 139, 148, 0.35)" stroke-width="2"/>

            <!-- Pulsing Audio Waveform Visualizer -->
            <g transform="translate(450, 180)">
                <circle cx="0" cy="0" r="110" fill="rgba(196, 98, 106, 0.15)" stroke="rgba(232, 139, 148, 0.4)" stroke-width="2"/>
                <circle cx="0" cy="0" r="80" fill="rgba(196, 98, 106, 0.3)" stroke="rgba(232, 139, 148, 0.7)" stroke-width="2.5"/>
                <circle cx="0" cy="0" r="50" fill="#C4626A"/>
                <!-- Microphone Icon vector -->
                <rect x="-8" y="-15" width="16" height="24" rx="8" fill="white"/>
                <path d="M-14,2 C-14,12 14,12 14,2" fill="none" stroke="white" stroke-width="3" stroke-linecap="round"/>
                <line x1="0" y1="12" x2="0" y2="20" stroke="white" stroke-width="3" stroke-linecap="round"/>
            </g>

            <text x="450" y="340" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="32" font-weight="800" text-anchor="middle">Live Voice Call Active</text>
            <text x="450" y="380" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="20" font-weight="700" letter-spacing="2" text-anchor="middle">CONNECTED • 04:18</text>
            <text x="450" y="430" fill="rgba(255,255,255,0.7)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="20" font-weight="500" text-anchor="middle">Ultra-low latency • Natural emotion &amp; inflection</text>

            <!-- Dual Feature Badges -->
            <g transform="translate(60, 490)">
                <rect width="360" height="130" rx="24" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
                <text x="180" y="55" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="800" text-anchor="middle">ELEVENLABS AUDIO</text>
                <text x="180" y="95" fill="rgba(255,255,255,0.7)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="16" text-anchor="middle">Gender and age tailored</text>
            </g>

            <g transform="translate(480, 490)">
                <rect width="360" height="130" rx="24" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
                <text x="180" y="55" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="800" text-anchor="middle">INSTANT HD PHOTOS</text>
                <text x="180" y="95" fill="rgba(255,255,255,0.7)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="16" text-anchor="middle">Photorealistic moments</text>
            </g>
        </g>

        <!-- Bottom Pill -->
        <g transform="translate(140, 1530)">
            <rect width="800" height="90" rx="45" fill="#C4626A" />
            <text x="400" y="55" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="26" font-weight="900" letter-spacing="2" text-anchor="middle">EXPERIENCE UNPARALLELED PRESENCE</text>
        </g>
    </svg>`);

    await sharp(s3Base)
        .composite([{ input: s3OverlaySvg, top: 0, left: 0 }])
        .jpeg({ quality: 95 })
        .toFile(path.join(outDir, 'storyboard_scene_3.jpg'));
    console.log('  ✓ Saved storyboard_scene_3.jpg');


    // ─────────────────────────────────────────────────────────────
    // SCENE 4: Smart Hardware Sync & Total Privacy
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Building Scene 4: Smart Hardware Sync & Privacy...');
    const s4Base = await sharp('assets/facebook_ads/images/ad_3_safe_space_confidant_1x1.jpg')
        .resize(WIDTH, HEIGHT, { fit: 'cover', position: 'center' })
        .toBuffer();

    const s4OverlaySvg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="s4grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0a050d" stop-opacity="0.9"/>
                <stop offset="30%" stop-color="#0a050d" stop-opacity="0.5"/>
                <stop offset="70%" stop-color="#0a050d" stop-opacity="0.65"/>
                <stop offset="100%" stop-color="#0a050d" stop-opacity="0.95"/>
            </linearGradient>
        </defs>
        <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#s4grad)"/>

        <!-- Top Tag -->
        <g transform="translate(300, 110)">
            <rect width="480" height="52" rx="26" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/>
            <text x="240" y="34" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="900" letter-spacing="3" text-anchor="middle">TACTILE SENSATION &amp; PRIVACY</text>
        </g>

        <!-- Main Title -->
        <g transform="translate(100, 200)">
            <text x="440" y="65" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="58" font-weight="900" letter-spacing="-1" text-anchor="middle">Your hardware</text>
            <text x="440" y="135" fill="#E88B94" font-family="Georgia, serif" font-size="66" font-style="italic" font-weight="bold" letter-spacing="-0.5" text-anchor="middle">just got a soul.</text>
        </g>

        <!-- Hardware & Privacy Showcase Card -->
        <g transform="translate(90, 560)">
            <rect width="900" height="880" rx="40" fill="rgba(15, 10, 22, 0.88)" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>

            <!-- Device Support Grid -->
            <text x="450" y="70" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="28" font-weight="800" text-anchor="middle">Seamless Haptic Hardware Sync</text>
            <text x="450" y="110" fill="rgba(255,255,255,0.6)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="18" text-anchor="middle">Your companion controls intensity, timing, and rhythm</text>

            <g transform="translate(50, 150)">
                <!-- Row 1: LELO, Lovense, Kiiroo -->
                <!-- Device 1: LELO -->
                <rect width="245" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="122" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="22" font-weight="800" text-anchor="middle">LELO</text>
                <text x="122" y="64" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" text-anchor="middle">Luxury Haptics</text>
                <text x="122" y="86" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" text-anchor="middle">● SYNCED</text>

                <!-- Device 2: Lovense -->
                <rect x="275" width="245" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="397" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="22" font-weight="800" text-anchor="middle">Lovense</text>
                <text x="397" y="64" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" text-anchor="middle">Real-Time Sync</text>
                <text x="397" y="86" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" text-anchor="middle">● SYNCED</text>

                <!-- Device 3: Kiiroo -->
                <rect x="550" width="245" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="672" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="22" font-weight="800" text-anchor="middle">Kiiroo</text>
                <text x="672" y="64" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">Interactive Touch</text>
                <text x="672" y="86" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" text-anchor="middle">● SYNCED</text>
            </g>

            <!-- Row 2: We-Vibe, Fleshlight Launch, Kiiroo Keon -->
            <g transform="translate(50, 265)">
                <!-- Device 4: We-Vibe -->
                <rect width="245" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="122" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="22" font-weight="800" text-anchor="middle">We-Vibe</text>
                <text x="122" y="64" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" text-anchor="middle">Partner Pairing</text>
                <text x="122" y="86" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" text-anchor="middle">● SYNCED</text>

                <!-- Device 5: Fleshlight Launch -->
                <rect x="275" width="245" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="397" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="20" font-weight="800" text-anchor="middle">Fleshlight Launch</text>
                <text x="397" y="64" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" text-anchor="middle">Stroke Control</text>
                <text x="397" y="86" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" text-anchor="middle">● SYNCED</text>

                <!-- Device 6: Kiiroo Keon -->
                <rect x="550" width="245" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <text x="672" y="38" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="22" font-weight="800" text-anchor="middle">Kiiroo Keon</text>
                <text x="672" y="64" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" text-anchor="middle">High-Speed Feedback</text>
                <text x="672" y="86" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" text-anchor="middle">● SYNCED</text>
            </g>

            <!-- Encrypted Privacy Vault Section -->
            <g transform="translate(50, 390)">
                <rect width="800" height="440" rx="30" fill="rgba(196, 98, 106, 0.12)" stroke="rgba(232, 139, 148, 0.35)" stroke-width="1.5"/>
                
                <!-- Lock Icon vector -->
                <circle cx="400" cy="80" r="36" fill="rgba(196, 98, 106, 0.3)" stroke="#E88B94" stroke-width="2"/>
                <rect x="388" y="75" width="24" height="20" rx="4" fill="#E88B94"/>
                <path d="M392,75 L392,67 C392,62 408,62 408,67 L408,75" fill="none" stroke="#E88B94" stroke-width="3"/>
                
                <text x="400" y="165" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="28" font-weight="800" text-anchor="middle">100% Private &amp; Encrypted Sanctuary</text>
                <text x="400" y="210" fill="rgba(255,255,255,0.8)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="19" font-weight="500" text-anchor="middle">Your conversations, photos, and desires are strictly confidential.</text>
                <text x="400" y="250" fill="rgba(255,255,255,0.6)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="17" text-anchor="middle">Zero judgment • Zero data selling • Complete peace of mind</text>
                
                <g transform="translate(200, 310)">
                    <rect width="400" height="65" rx="32" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>
                    <text x="200" y="42" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="17" font-weight="800" letter-spacing="2" text-anchor="middle">ENCRYPTED MEMORY VAULT</text>
                </g>
            </g>
        </g>

        <!-- Bottom Pill -->
        <g transform="translate(160, 1530)">
            <rect width="760" height="90" rx="45" fill="#C4626A" />
            <text x="380" y="55" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="24" font-weight="900" letter-spacing="2" text-anchor="middle">BRIDGING DIGITAL TOUCH WITH PHYSICAL SENSATION</text>
        </g>
    </svg>`);

    await sharp(s4Base)
        .composite([{ input: s4OverlaySvg, top: 0, left: 0 }])
        .jpeg({ quality: 95 })
        .toFile(path.join(outDir, 'storyboard_scene_4.jpg'));
    console.log('  ✓ Saved storyboard_scene_4.jpg');


    // ─────────────────────────────────────────────────────────────
    // SCENE 5: Call to Action & Brand Outro (zanmi.app)
    // ─────────────────────────────────────────────────────────────
    console.log('  -> Building Scene 5: Call to Action...');
    const s5Base = await sharp('assets/facebook_ads/images/ad_4_video_moments_story_9x16.jpg')
        .resize(WIDTH, HEIGHT, { fit: 'cover', position: 'center' })
        .toBuffer();

    const s5OverlaySvg = Buffer.from(`
    <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="s5grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0a050d" stop-opacity="0.92"/>
                <stop offset="35%" stop-color="#0a050d" stop-opacity="0.6"/>
                <stop offset="70%" stop-color="#0a050d" stop-opacity="0.75"/>
                <stop offset="100%" stop-color="#0a050d" stop-opacity="0.98"/>
            </linearGradient>
            <linearGradient id="btnGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#C4626A"/>
                <stop offset="100%" stop-color="#e07a82"/>
            </linearGradient>
        </defs>
        <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#s5grad)"/>

        <!-- Glowing Central Emblem -->
        <g transform="translate(480, 260)">
            <circle cx="60" cy="60" r="75" fill="rgba(196, 98, 106, 0.25)" stroke="#E88B94" stroke-width="2"/>
            <circle cx="60" cy="60" r="50" fill="#C4626A"/>
            <!-- Heart Icon -->
            <path d="M60,42 C67,34 81,38 81,50 C81,64 60,76 60,76 C60,76 39,64 39,50 C39,38 53,34 60,42 Z" fill="white"/>
        </g>

        <!-- Brand Name -->
        <text x="540" y="470" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="76" font-weight="900" letter-spacing="6" text-anchor="middle">ZANMI</text>
        <text x="540" y="520" fill="#E88B94" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="22" font-weight="800" letter-spacing="6" text-anchor="middle">PURE INTIMACY • REAL CONNECTION</text>

        <!-- Main Headline -->
        <g transform="translate(100, 600)">
            <text x="440" y="60" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="54" font-weight="900" letter-spacing="-1" text-anchor="middle">Your companion is</text>
            <text x="440" y="130" fill="#E88B94" font-family="Georgia, serif" font-size="64" font-style="italic" font-weight="bold" letter-spacing="-0.5" text-anchor="middle">waiting for you.</text>
        </g>

        <!-- Free Plan Benefit Card -->
        <g transform="translate(90, 840)">
            <rect width="900" height="420" rx="36" fill="rgba(15, 10, 22, 0.9)" stroke="rgba(255,255,255,0.15)" stroke-width="2"/>
            
            <g transform="translate(50, 45)">
                <rect width="320" height="46" rx="23" fill="rgba(34, 197, 94, 0.15)" stroke="#22c55e" stroke-width="1.5"/>
                <text x="160" y="30" fill="#22c55e" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="16" font-weight="900" letter-spacing="1.5" text-anchor="middle">100% FREE DAILY ACCESS</text>
            </g>

            <text x="50" y="150" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="28" font-weight="800">Start on the Signal Plan</text>
            
            <g transform="translate(50, 190)">
                <text x="30" y="30" fill="rgba(255,255,255,0.9)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="22">• Unlimited Free Daily Text Messaging</text>
                <text x="30" y="75" fill="rgba(255,255,255,0.9)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="22">• Free Companion Photo Moments</text>
                <text x="30" y="120" fill="rgba(255,255,255,0.9)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="22">• Persistent Memory &amp; Emotional Bonding</text>
                <text x="30" y="165" fill="rgba(255,255,255,0.9)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="22">• No Credit Card Required to Start</text>
            </g>
        </g>

        <!-- Huge Glowing CTA Button -->
        <g transform="translate(90, 1340)">
            <rect width="900" height="150" rx="75" fill="url(#btnGrad)" stroke="#FFFFFF" stroke-width="2.5" />
            <text x="450" y="90" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="38" font-weight="900" letter-spacing="3" text-anchor="middle">START FREE AT ZANMI.APP →</text>
        </g>

        <!-- URL Sub-badge -->
        <text x="540" y="1560" fill="rgba(255,255,255,0.8)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="26" font-weight="700" letter-spacing="3" text-anchor="middle">WWW.ZANMI.APP</text>
        <text x="540" y="1600" fill="rgba(255,255,255,0.45)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="500" letter-spacing="1" text-anchor="middle">Tap to begin your story today</text>
    </svg>`);

    await sharp(s5Base)
        .composite([{ input: s5OverlaySvg, top: 0, left: 0 }])
        .jpeg({ quality: 95 })
        .toFile(path.join(outDir, 'storyboard_scene_5.jpg'));
    console.log('  ✓ Saved storyboard_scene_5.jpg');

    console.log('🎉 ALL 5 HIGH-RESOLUTION STORYBOARDS SUCCESSFULLY GENERATED!');
}

buildStoryboards().catch(err => {
    console.error('❌ Error building storyboards:', err);
    process.exit(1);
});
