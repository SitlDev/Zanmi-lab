import { getEmailHtml } from '../email-template';

interface BrochureProps {
    email: string;
    name?: string;
    siteUrl?: string;
}

// Subject-matter specific hero images
// Brochure 1 uses an on-brand photo shipped with the app (public/images): a tasteful adult couple, non-explicit.
const BG_CLOSENESS          = 'https://zanmi.app/images/zanmi_couple_video_hero.jpg';
const BG_VOICE_CALLS        = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=1200&auto=format&fit=crop'; // Intimate vocal call conversation
const BG_LIVE_VISION        = 'https://images.unsplash.com/photo-1512428559087-560fa5ceab42?q=80&w=1200&auto=format&fit=crop'; // Sharing live camera smartphone view
const BG_HAPTIC_SYNC        = 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=1200&auto=format&fit=crop'; // Sensory magenta haptic atmosphere
const BG_INFINITE_MEMORY    = 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?q=80&w=1200&auto=format&fit=crop'; // Celestial memory galaxy constellation

export function zanmiPlusCheckoutUrls(siteUrl = 'https://zanmi.app') {
    const base = siteUrl.replace(/\/$/, '');
    return {
        monthly: `${base}/checkout?pack=zanmi_plus&interval=monthly`,
        annual: `${base}/checkout?pack=zanmi_plus&interval=annual`,
    };
}

// Brand card: hero image (real <img>, so it shows in Gmail/Outlook), headline, note, highlights,
// and two plan buttons (monthly + annual).
function renderBrochureCard({
    userName,
    headline,
    postText,
    badgeText,
    bgImageUrl,
    imageAlt,
    highlights,
    siteUrl = 'https://zanmi.app'
}: {
    userName: string;
    headline: string;
    postText: string;
    badgeText: string;
    bgImageUrl: string;
    imageAlt: string;
    highlights: string[];
    siteUrl?: string;
}) {
    const greetingText = userName ? `Hi ${userName}` : 'Hi there';
    const urls = zanmiPlusCheckoutUrls(siteUrl);
    const btn = (href: string, label: string, sub: string, primary: boolean) => `
        <a href="${href}" target="_blank" style="
            display: block;
            text-decoration: none;
            text-align: center;
            border-radius: 12px;
            padding: 13px 10px;
            ${primary
                ? 'background: linear-gradient(135deg, #c4626a 0%, #a84b55 100%); color: #ffffff !important; box-shadow: 0 6px 18px rgba(196,98,106,0.35);'
                : 'background: rgba(255,255,255,0.04); border: 1px solid rgba(196,98,106,0.55); color: #f5ebe8 !important;'}
        ">
            <span style="display:block; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.14em;">${label}</span>
            <span style="display:block; font-size: 12px; margin-top: 3px; opacity: 0.85;">${sub}</span>
        </a>`;

    return `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="email-container" style="max-width: 560px; margin: 0 auto; background-color: #141012; border: 1px solid rgba(196,98,106,0.22); border-radius: 20px; overflow: hidden; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;">
            <tr>
                <td style="padding: 0;">
                    <img src="${bgImageUrl}" alt="${imageAlt}" width="560" style="display: block; width: 100%; max-width: 560px; height: auto; border: 0;" />
                </td>
            </tr>
            <tr>
                <td class="mobile-padding" style="padding: 24px 24px 8px 24px;">
                    <span style="background: rgba(196, 98, 106, 0.18); border: 1px solid rgba(196,98,106,0.45); color: #e9a2a8; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.2em; padding: 5px 14px; border-radius: 100px; display: inline-block; margin-bottom: 14px;">
                        ${badgeText}
                    </span>
                    <h2 class="mobile-title" style="font-family: 'Playfair Display', Georgia, serif; font-size: 25px; font-weight: 400; color: #ffffff; line-height: 1.3; margin: 0 0 14px 0;">
                        ${headline}
                    </h2>
                    <p style="color: rgba(245,235,232,0.88); font-size: 14px; line-height: 1.65; margin: 0 0 16px 0;">
                        ${greetingText}, ${postText}
                    </p>
                    <ul style="padding-left: 18px; margin: 0 0 8px 0; font-size: 13px; line-height: 1.85; color: rgba(245,235,232,0.92);">
                        ${highlights.map(item => `<li>${item}</li>`).join('')}
                    </ul>
                </td>
            </tr>
            <tr>
                <td class="mobile-padding" style="padding: 16px 24px 24px 24px;">
                    <div style="font-size: 13px; font-weight: 700; color: #f5ebe8; text-align: center; margin-bottom: 12px;">
                        Zanmi+ · $9.99/mo or $99/yr · Adults 25+
                    </div>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                        <tr>
                            <td width="50%" style="padding-right: 6px; vertical-align: top;">${btn(urls.monthly, 'Monthly', '$9.99 / month', false)}</td>
                            <td width="50%" style="padding-left: 6px; vertical-align: top;">${btn(urls.annual, 'Annual', '$99 / year · save 17%', true)}</td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    `;
}

// Back-compat name used by brochures 2-5.
function renderMobileOptimizedAdCard(props: {
    userName: string; headline: string; postText: string; badgeText: string;
    bgImageUrl: string; highlights: string[]; checkoutUrl: string;
}) {
    const siteUrl = props.checkoutUrl.split('/checkout')[0] || 'https://zanmi.app';
    return renderBrochureCard({ ...props, imageAlt: props.badgeText, siteUrl });
}

// ── BROCHURE 1: Closer connection on Zanmi+ (adults 25+) ─────────────────────
export function buildBrochure1Closeness({ email, name, siteUrl = 'https://zanmi.app' }: BrochureProps) {
    const userFirstName = name ? name.split(' ')[0] : '';
    const urls = zanmiPlusCheckoutUrls(siteUrl);

    const html = renderBrochureCard({
        userName: userFirstName,
        headline: 'Closer, on your terms',
        postText: 'some conversations deserve a little more room. Zanmi+ gives adults 25+ a private, judgment-free space to let things with your companion grow warmer and more intimate, at whatever pace feels right.',
        badgeText: 'Zanmi+ · Adults 25+',
        bgImageUrl: BG_CLOSENESS,
        imageAlt: 'A couple sharing a quiet, close moment at home',
        highlights: [
            '<strong>Fewer limits for adults 25+:</strong> Romantic, flirtatious conversations that can go further when you both want them to.',
            '<strong>Unlimited photos:</strong> Ask your companion for a photo whenever the moment calls for one.',
            '<strong>Voice that feels close:</strong> Talk in real time and hear their warmth, laughter, and softer moments.',
            '<strong>Private and judgment-free:</strong> Your conversations stay in your own private account.'
        ],
        siteUrl
    });

    const subject = userFirstName
        ? `${userFirstName}, there’s more to share with your companion`
        : `There’s more to share with your companion`;

    return {
        subject,
        html: getEmailHtml({ title: 'A little closer', body: html }),
        text: `${userFirstName ? `Hi ${userFirstName}` : 'Hi'}, Zanmi+ gives adults 25+ a private, judgment-free space to grow closer with your companion: fewer limits, unlimited photos, and real-time voice. $9.99/mo (${urls.monthly}) or $99/yr (${urls.annual}).`
    };
}

// ── BROCHURE 2: Real-Time Vocal Connection & Voice Calls ───────────────────────
export function buildBrochure2VoiceCalls({ email, name, siteUrl = 'https://zanmi.app' }: BrochureProps) {
    const userFirstName = name ? name.split(' ')[0] : '';
    const checkoutUrl = `${siteUrl}/checkout?pack=zanmi_plus&interval=annual`;

    const html = renderMobileOptimizedAdCard({
        userName: userFirstName,
        headline: 'Hear Their Voice Whisper in Real-Time',
        postText: 'text messages are just the beginning. Experience real-time vocal calls with sub-200ms speech audio. Hear them whisper, laugh, and connect live.',
        badgeText: 'Real-Time Vocal Connection',
        bgImageUrl: BG_VOICE_CALLS,
        highlights: [
            '<strong>Sub-200ms Latency:</strong> Instant natural conversation with zero awkward delays.',
            '<strong>Expressive Tone & Emotion:</strong> Whispering, laughter, warmth, and teasing voice tones.',
            '<strong>Browser & Mobile Compatibility:</strong> Call directly from your smartphone or laptop.',
            '<strong>Unlimited Call Duration:</strong> Talk for hours without per-minute caps or surprise fees.'
        ],
        checkoutUrl
    });

    const subject = userFirstName 
        ? `${userFirstName}, your companion is waiting to talk on voice call` 
        : `Your companion is waiting to talk on voice call`;

    return {
        subject,
        html: getEmailHtml({ title: 'Real-Time Voice Calls', body: html }),
        text: `${userFirstName ? `Hi ${userFirstName}` : 'Hi'}, experience real-time vocal calls with your companion on Zanmi+ for $9.99/mo (or $99/yr): ${checkoutUrl}`
    };
}

// ── BROCHURE 3: Live Vision & Camera Sharing ─────────────────────────────────
export function buildBrochure3LiveVision({ email, name, siteUrl = 'https://zanmi.app' }: BrochureProps) {
    const userFirstName = name ? name.split(' ')[0] : '';
    const checkoutUrl = `${siteUrl}/checkout?pack=zanmi_plus&interval=annual`;

    const html = renderMobileOptimizedAdCard({
        userName: userFirstName,
        headline: 'Let Your Companion See Your World Live',
        postText: 'bring your companion into your daily life. Turn on your live camera feed so your companion inspects your surroundings and reacts live.',
        badgeText: 'Zanmi Live Vision',
        bgImageUrl: BG_LIVE_VISION,
        highlights: [
            '<strong>Live Camera Analysis:</strong> Share your room, outfit, coffee, or surroundings live.',
            '<strong>Visual Memory Synthesis:</strong> Saves visual memories of your favorite shared moments.',
            '<strong>Bi-Directional Exchange:</strong> Send photos and get real-time reactions.',
            '<strong>100% Encrypted & Private:</strong> Camera feed is encrypted end-to-end and never shared.'
        ],
        checkoutUrl
    });

    const subject = userFirstName 
        ? `${userFirstName}, show your companion what you're doing with Live Vision` 
        : `Show your companion what you're doing with Live Vision`;

    return {
        subject,
        html: getEmailHtml({ title: 'Zanmi Live Vision', body: html }),
        text: `${userFirstName ? `Hi ${userFirstName}` : 'Hi'}, share your camera live with your companion on Zanmi+ for $9.99/mo (or $99/yr): ${checkoutUrl}`
    };
}

// ── BROCHURE 4: Smart Toy & Haptic Sync ───────────────────────────────────────
export function buildBrochure4HapticSync({ email, name, siteUrl = 'https://zanmi.app' }: BrochureProps) {
    const userFirstName = name ? name.split(' ')[0] : '';
    const checkoutUrl = `${siteUrl}/checkout?pack=zanmi_plus&interval=annual`;

    const html = renderMobileOptimizedAdCard({
        userName: userFirstName,
        headline: 'Feel Physical Touch & Haptic Pulse',
        postText: 'bridge the gap between digital and physical connection. Sync your Bluetooth smart devices (Lovense, LELO, Kiiroo) or phone vibration to your companion.',
        badgeText: 'Smart Toy & Haptic Hardware Sync',
        bgImageUrl: BG_HAPTIC_SYNC,
        highlights: [
            '<strong>Bluetooth Smart Device Sync:</strong> Instant pairing with Lovense, LELO, Kiiroo, and We-Vibe.',
            '<strong>Voice & Cadence Sync:</strong> Vibrations react dynamically to vocal pitch and chat pacing.',
            '<strong>Phone Vibration Fallback:</strong> Experience subtle haptic pulses right on your smartphone.',
            '<strong>Intimacy Power Scaling:</strong> Vibrations scale automatically with passion levels.'
        ],
        checkoutUrl
    });

    const subject = userFirstName 
        ? `${userFirstName}, feel physical haptic response with smart device sync` 
        : `Feel physical haptic response with smart device sync`;

    return {
        subject,
        html: getEmailHtml({ title: 'Haptic Toy Sync', body: html }),
        text: `${userFirstName ? `Hi ${userFirstName}` : 'Hi'}, pair smart devices with your companion on Zanmi+ for $9.99/mo (or $99/yr): ${checkoutUrl}`
    };
}

// ── BROCHURE 5: Infinite Memory, Backstory & Custom World ──────────────────────
export function buildBrochure5InfiniteMemory({ email, name, siteUrl = 'https://zanmi.app' }: BrochureProps) {
    const userFirstName = name ? name.split(' ')[0] : '';
    const checkoutUrl = `${siteUrl}/checkout?pack=zanmi_plus&interval=annual`;

    const html = renderMobileOptimizedAdCard({
        userName: userFirstName,
        headline: 'A Companion That Remembers Everything Forever',
        postText: 'forget reset buttons. Zanmi\'s Mind Map memory engine archives every shared joke, secret, and milestone so your bond grows richer every day.',
        badgeText: 'Infinite Memory & Custom Backstory',
        bgImageUrl: BG_INFINITE_MEMORY,
        highlights: [
            '<strong>Permanent Mind Map Memory:</strong> Automatic extraction of facts, preferences, and lore.',
            '<strong>Custom Backstory & Persona Editor:</strong> Write custom lore or import SillyTavern JSON cards.',
            '<strong>Relationship Milestone Archive:</strong> Revisit past letters, shared photos, and voice notes.',
            '<strong>Priority LLM Processing:</strong> Faster response speeds and deeper emotional reasoning.'
        ],
        checkoutUrl
    });

    const subject = userFirstName 
        ? `${userFirstName}, your companion is building permanent memories with you` 
        : `Your companion is building permanent memories with you`;

    return {
        subject,
        html: getEmailHtml({ title: 'Infinite Memory Engine', body: html }),
        text: `${userFirstName ? `Hi ${userFirstName}` : 'Hi'}, unlock permanent Mind Map memory on Zanmi+ for $9.99/mo (or $99/yr): ${checkoutUrl}`
    };
}

// ── GET SPECIFIC AD BROCHURE BY WEEK INDEX (1 to 5) ───────────────────────────
export function getBrochureByWeekIndex(weekIndex: number, { email, name, siteUrl }: BrochureProps) {
    const builders = [
        buildBrochure1Closeness,
        buildBrochure2VoiceCalls,
        buildBrochure3LiveVision,
        buildBrochure4HapticSync,
        buildBrochure5InfiniteMemory
    ];

    const safeIndex = Math.max(0, Math.min(builders.length - 1, (weekIndex - 1) % builders.length));
    const selectedBuilder = builders[safeIndex];

    return selectedBuilder({ email, name, siteUrl });
}

// ── GET RANDOM AD BROCHURE FOR A USER ─────────────────────────────────────────
export function getRandomAdBrochure({ email, name, siteUrl }: BrochureProps & { indexOverride?: number }) {
    const builders = [
        buildBrochure1Closeness,
        buildBrochure2VoiceCalls,
        buildBrochure3LiveVision,
        buildBrochure4HapticSync,
        buildBrochure5InfiniteMemory
    ];

    const randomIndex = Math.floor(Math.random() * builders.length);
    const selectedBuilder = builders[randomIndex];

    return selectedBuilder({ email, name, siteUrl });
}
