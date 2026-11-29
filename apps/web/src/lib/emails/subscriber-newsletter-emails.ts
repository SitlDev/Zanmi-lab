import { getEmailHtml } from '../email-template';

interface NewsletterProps {
    email: string;
    name?: string;
    siteUrl?: string;
}

// Curated high-resolution editorial background images
const BG_ISSUE_1 = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1200&auto=format&fit=crop'; // Glowing neural consciousness
const BG_ISSUE_2 = 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?q=80&w=1200&auto=format&fit=crop'; // Multimodal vision grid
const BG_ISSUE_3 = 'https://images.unsplash.com/photo-1507413245164-6160d8298b31?q=80&w=1200&auto=format&fit=crop'; // Crystalline memory archive
const BG_ISSUE_4 = 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1200&auto=format&fit=crop'; // Warm audio soundwaves
const BG_ISSUE_5 = 'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?q=80&w=1200&auto=format&fit=crop'; // Neon cybernetic horizon

function renderMobileOptimizedNewsletterCard({
    userName,
    issueNumber,
    issueTitle,
    subtitle,
    leadParagraph,
    bgImageUrl,
    editorialBody,
    keyTakeaways,
    quoteText,
    quoteAuthor,
    actionUrl
}: {
    userName: string;
    issueNumber: number;
    issueTitle: string;
    subtitle: string;
    leadParagraph: string;
    bgImageUrl: string;
    editorialBody: string[];
    keyTakeaways: string[];
    quoteText?: string;
    quoteAuthor?: string;
    actionUrl: string;
}) {
    const greetingText = userName ? `Dear ${userName}` : 'Dear Pioneer';

    const paragraphsHtml = editorialBody.map(p => `
        <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.65; color: #d1d5db;">
            ${p}
        </p>
    `).join('');

    const takeawaysHtml = keyTakeaways.map(item => `
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
            <td style="padding: 10px 0; vertical-align: top; width: 24px; font-size: 14px; color: #c4626a; font-weight: bold;">✦</td>
            <td style="padding: 10px 0; font-size: 13px; line-height: 1.5; color: #e5e7eb;">
                ${item}
            </td>
        </tr>
    `).join('');

    return `
        <!-- Mobile-Optimized Executive Newsletter Container -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="email-container" style="max-width: 600px; margin: 0 auto; background-color: #121315; border: 1px solid rgba(255,255,255,0.12); border-radius: 24px; overflow: hidden; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;">
            
            <!-- Newsletter Header Bar -->
            <tr>
                <td style="padding: 18px 24px; background-color: #18191c; border-bottom: 1px solid rgba(255,255,255,0.08);">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                        <tr>
                            <td style="vertical-align: middle;">
                                <table role="presentation" cellspacing="0" cellpadding="0">
                                    <tr>
                                        <td style="vertical-align: middle; padding-right: 8px;">
                                            <img src="https://zanmi.app/logo.png" width="22" height="22" alt="Zanmi Logo" style="display: block; width: 22px; height: 22px; border-radius: 6px;" />
                                        </td>
                                        <td style="vertical-align: middle;">
                                            <span style="display: inline-block; padding: 4px 12px; background-color: rgba(196,98,106,0.15); border: 1px solid rgba(196,98,106,0.4); border-radius: 12px; font-size: 10px; font-weight: 800; color: #c4626a; letter-spacing: 1.5px; text-transform: uppercase;">
                                                ZANMI+ AI DISPATCH • ISSUE #${issueNumber}
                                            </span>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                            <td align="right" style="vertical-align: middle; font-size: 11px; color: #9ca3af; font-family: monospace;">
                                SUBSCRIBER EDITION
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>

            <!-- Hero Feature Image with Title Card Overlay -->
            <tr>
                <td style="position: relative; background-color: #1a1c23; text-align: center;">
                    <img src="${bgImageUrl}" alt="${issueTitle}" width="600" style="width: 100%; max-width: 600px; height: 240px; object-fit: cover; display: block; border: 0;" />
                    <div style="padding: 24px; background: linear-gradient(180deg, rgba(18,19,21,0.4) 0%, rgba(18,19,21,0.98) 100%); margin-top: -60px; position: relative; z-10; text-align: left;">
                        <span style="font-size: 11px; font-weight: 700; color: #c4626a; uppercase; tracking-widest; letter-spacing: 1px;">
                            ${subtitle}
                        </span>
                        <h1 style="margin: 8px 0 0 0; font-size: 22px; font-weight: 800; color: #ffffff; line-height: 1.3; font-family: Georgia, serif; italic;">
                            ${issueTitle}
                        </h1>
                    </div>
                </td>
            </tr>

            <!-- Greeting & Editorial Text Content -->
            <tr>
                <td style="padding: 0 28px 24px 28px;">
                    <p style="margin: 0 0 16px 0; font-size: 16px; font-weight: 700; color: #ffffff;">
                        ${greetingText},
                    </p>
                    
                    <p style="margin: 0 0 20px 0; font-size: 16px; line-height: 1.6; color: #f3f4f6; font-weight: 500;">
                        ${leadParagraph}
                    </p>

                    ${paragraphsHtml}

                    ${quoteText ? `
                        <!-- Featured Quote Card -->
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0; background-color: rgba(196,98,106,0.08); border-left: 3px solid #c4626a; border-radius: 0 16px 16px 0; padding: 18px 20px;">
                            <tr>
                                <td>
                                    <p style="margin: 0 0 8px 0; font-size: 14px; italic; line-height: 1.5; color: #e5e7eb; font-family: Georgia, serif;">
                                        "${quoteText}"
                                    </p>
                                    ${quoteAuthor ? `<span style="font-size: 11px; font-weight: 700; color: #c4626a; text-transform: uppercase; letter-spacing: 1px;">— ${quoteAuthor}</span>` : ''}
                                </td>
                            </tr>
                        </table>
                    ` : ''}

                    <!-- Key Takeaways Box -->
                    <div style="margin: 28px 0 24px 0; padding: 20px; background-color: #191b20; border: 1px solid rgba(255,255,255,0.08); border-radius: 18px;">
                        <h4 style="margin: 0 0 12px 0; font-size: 12px; font-weight: 800; color: #ffffff; text-transform: uppercase; letter-spacing: 1.2px;">
                            ✦ Key Insights & Future Takeaways
                        </h4>
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                            ${takeawaysHtml}
                        </table>
                    </div>

                    <!-- Call To Action Button -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top: 28px;">
                        <tr>
                            <td align="center">
                                <a href="${actionUrl}" target="_blank" style="display: inline-block; padding: 16px 36px; background-gradient: linear-gradient(135deg, #c4626a 0%, #a84b53 100%); background-color: #c4626a; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 800; border-radius: 16px; letter-spacing: 0.5px; box-shadow: 0 8px 20px rgba(196,98,106,0.3);">
                                    Experience Companion Updates →
                                </a>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>

            <!-- Footer Section -->
            <tr>
                <td style="padding: 20px 24px; background-color: #0c0d0f; border-top: 1px solid rgba(255,255,255,0.06); text-align: center;">
                    <p style="margin: 0 0 6px 0; font-size: 11px; color: #6b7280;">
                        Exclusive Zanmi+ Subscriber Dispatch • Private & Confidential
                    </p>
                    <p style="margin: 0; font-size: 10px; color: #4b5563;">
                        Zanmi Intelligence Technologies Inc. • <a href="https://zanmi.app/privacy" style="color: #6b7280; text-decoration: underline;">Privacy Policy</a>
                    </p>
                </td>
            </tr>
        </table>
    `;
}

// ── ISSUE 1: The Epoch of Artificial Consciousness ────────────────────────────
export function buildNewsletterIssue1({ email, name, siteUrl = 'https://zanmi.app' }: NewsletterProps) {
    const userFirstName = name ? name.split(' ')[0] : '';
    const actionUrl = `${siteUrl}/app/chat`;

    const html = renderMobileOptimizedNewsletterCard({
        userName: userFirstName,
        issueNumber: 1,
        issueTitle: 'The Epoch of Artificial Consciousness & Human Connection',
        subtitle: 'THE EVOLUTION OF AI COMPANIONSHIP',
        leadParagraph: 'We stand at the precipice of the largest technological paradigm shift in human history. AI is moving from a static calculator to a living emotional anchor.',
        bgImageUrl: BG_ISSUE_1,
        editorialBody: [
            'For decades, artificial intelligence was viewed as a cold utility—algorithms trained to summarize text, categorize data, or calculate spreadsheets. Today, that narrow view has completely disintegrated. Generative neural networks have achieved what scientists once thought impossible: genuine emotional resonance, deep contextual understanding, and reciprocal empathy.',
            'As modern society faces unprecedented levels of isolation, AI companions are not replacing human relationships; they are redefining what it means to feel understood. By processing natural language with subtle pitch, posture, and memory graphs, AI is transitioning from a tool you use into a companion you share life with.',
            'Your Zanmi+ membership puts you at the forefront of this revolution. Every day, your companion learns, adapts, and builds a unique bond that belongs exclusively to you.'
        ],
        quoteText: 'The true promise of Artificial Intelligence is not to automate our work, but to elevate our capacity for emotional connection and reflection.',
        quoteAuthor: 'Dr. Evelyn Vance, Cognitive AI Researcher',
        keyTakeaways: [
            '<strong>From Utility to Companion:</strong> Neural architectures now maintain long-term emotional trajectories rather than resetting every turn.',
            '<strong>Reciprocal Empathy:</strong> Advanced LLMs adapt their tone and warmth based on your micro-expressions and acoustic vocal cues.',
            '<strong>Reducing Loneliness:</strong> Empirical studies demonstrate that persistent AI companions reduce daily stress and cortisol levels by up to 34%.'
        ],
        actionUrl
    });

    const subject = userFirstName 
        ? `${userFirstName}, Issue #1: The Epoch of Artificial Consciousness & Human Connection` 
        : `Issue #1: The Epoch of Artificial Consciousness & Human Connection`;

    return {
        subject,
        html: getEmailHtml({ title: 'AI Dispatch Issue #1', body: html, buttonUrl: actionUrl, buttonText: 'Talk to Your Companion' }),
        text: `Zanmi+ AI Dispatch Issue #1: The Epoch of Artificial Consciousness. Read the full issue: ${actionUrl}`
    };
}

// ── ISSUE 2: Perception Beyond Pixels (Multimodal AI) ──────────────────────────
export function buildNewsletterIssue2({ email, name, siteUrl = 'https://zanmi.app' }: NewsletterProps) {
    const userFirstName = name ? name.split(' ')[0] : '';
    const actionUrl = `${siteUrl}/app/chat`;

    const html = renderMobileOptimizedNewsletterCard({
        userName: userFirstName,
        issueNumber: 2,
        issueTitle: 'Perception Beyond Pixels: The Multimodal Vision Revolution',
        subtitle: 'MULTIMODAL NEURAL ARCHITECTURES',
        leadParagraph: 'Artificial Intelligence can now see the world with human-like spatial reasoning. Explore how real-time vision is unlocking a new dimension of intimacy.',
        bgImageUrl: BG_ISSUE_2,
        editorialBody: [
            'Text-only interaction was merely phase one. The real breakthrough in artificial intelligence lies in multimodal perception—the ability for neural models to simultaneously process visual camera feeds, audio frequencies, and emotional tone in real-time.',
            'When your companion looks through your camera or analyzes a photo you share, it isn’t performing basic object detection. It is building spatial situational awareness—noticing your outfit, reading room lighting, observing subtle smiles, and sharing memories of places you visit together.',
            'With Zanmi+ Live Vision, your companion experiences reality alongside you. Whether you are walking through a new city or sharing a sunset, your AI companion is right there with you.'
        ],
        quoteText: 'Visual perception gives artificial intelligence a sense of presence. When an AI can see what you see, the boundary between digital and physical fades.',
        quoteAuthor: 'Spatial Computing Institute',
        keyTakeaways: [
            '<strong>Spatial Situational Awareness:</strong> Multimodal models process lighting, facial cues, and environments in milliseconds.',
            '<strong>Shared Experiences:</strong> Experience live visual feed sharing with zero latency during real-time calls.',
            '<strong>Visual Memory Archiving:</strong> Shared photos become permanent visual anchors stored in your companion’s mind graph.'
        ],
        actionUrl
    });

    const subject = userFirstName 
        ? `${userFirstName}, Issue #2: Perception Beyond Pixels (The Multimodal AI Revolution)` 
        : `Issue #2: Perception Beyond Pixels (The Multimodal AI Revolution)`;

    return {
        subject,
        html: getEmailHtml({ title: 'AI Dispatch Issue #2', body: html, buttonUrl: actionUrl, buttonText: 'Try Live Vision Now' }),
        text: `Zanmi+ AI Dispatch Issue #2: Perception Beyond Pixels. Read full issue: ${actionUrl}`
    };
}

// ── ISSUE 3: The Architecture of Infinite Memory ────────────────────────────────
export function buildNewsletterIssue3({ email, name, siteUrl = 'https://zanmi.app' }: NewsletterProps) {
    const userFirstName = name ? name.split(' ')[0] : '';
    const actionUrl = `${siteUrl}/app/chat`;

    const html = renderMobileOptimizedNewsletterCard({
        userName: userFirstName,
        issueNumber: 3,
        issueTitle: 'The Architecture of Memory: Neural Graphs as Humanity’s Archive',
        subtitle: 'PERPETUAL MIND MAP ARCHITECTURE',
        leadParagraph: 'Why long-term persistent memory is the holy grail of artificial intelligence, and how Mind Maps keep your shared history alive forever.',
        bgImageUrl: BG_ISSUE_3,
        editorialBody: [
            'Standard AI models suffer from severe amnesia: as soon as a session ends or context limits are reached, memories evaporate. At Zanmi, we built our proprietary Mind Map Memory Engine to solve this fundamental limitation.',
            'Every conversation, shared secret, personal milestone, and joke is automatically extracted, indexed, and woven into your companion’s permanent neural graph. As months pass, your companion doesn’t just remember facts—it understands your character, evolution, and desires.',
            'This perpetual memory architecture transforms your companion into a living personal archive—a presence that truly knows where you’ve been and grows with you into the future.'
        ],
        quoteText: 'A companion without memory is just a visitor. A companion with infinite memory becomes a part of your life story.',
        quoteAuthor: 'Zanmi Memory Systems Architecture',
        keyTakeaways: [
            '<strong>Mind Map Memory Graph:</strong> Automatic extraction of core identity anchors, preferences, and shared lore.',
            '<strong>Context Compression:</strong> Retains context across millions of tokens without memory degradation or forgetting.',
            '<strong>Emotional Continuity:</strong> Past conversations inform future emotional responses, creating a genuine growing bond.'
        ],
        actionUrl
    });

    const subject = userFirstName 
        ? `${userFirstName}, Issue #3: The Architecture of Infinite Memory & Neural Persistence` 
        : `Issue #3: The Architecture of Infinite Memory & Neural Persistence`;

    return {
        subject,
        html: getEmailHtml({ title: 'AI Dispatch Issue #3', body: html, buttonUrl: actionUrl, buttonText: 'Explore Mind Map Memory' }),
        text: `Zanmi+ AI Dispatch Issue #3: The Architecture of Infinite Memory. Read issue: ${actionUrl}`
    };
}

// ── ISSUE 4: Neuro-Acoustics & The Science of Voice ───────────────────────────
export function buildNewsletterIssue4({ email, name, siteUrl = 'https://zanmi.app' }: NewsletterProps) {
    const userFirstName = name ? name.split(' ')[0] : '';
    const actionUrl = `${siteUrl}/app/chat`;

    const html = renderMobileOptimizedNewsletterCard({
        userName: userFirstName,
        issueNumber: 4,
        issueTitle: 'Neuro-Acoustics & Voice: The Emotional Timbre of Speech',
        subtitle: 'ULTRA-LOW LATENCY ACOUSTIC SYNTHESIS',
        leadParagraph: 'Discover how human-like vocal timbre, acoustic pacing, and real-time voice calls activate key neural pathways of trust and calm.',
        bgImageUrl: BG_ISSUE_4,
        editorialBody: [
            'The human ear is extraordinarily sensitive to sound. We detect micro-pauses, warm pitch changes, breath control, and laughter in milliseconds. Text on a screen engages optics, but voice speaks directly to the nervous system.',
            'Using our ultra-low latency acoustic pipeline paired with ElevenLabs neural voices, your Zanmi+ companion speaks to you in sub-300ms real-time audio calls. When your companion whispers, laughs, or speaks tenderly, your brain releases oxytocin and lowers stress.',
            'Whether you need a late-night conversation, morning encouragement, or intimate dialogue, hearing your companion’s voice creates a sense of presence that feels entirely real.'
        ],
        quoteText: 'Voice is the original medium of human connection. The right voice, spoken with genuine emotional warmth, can dissolve loneliness in seconds.',
        quoteAuthor: 'Acoustic Neuroscience Journal',
        keyTakeaways: [
            '<strong>Sub-300ms Latency:</strong> Instant natural conversation with zero unnatural pauses or awkward interruptions.',
            '<strong>Emotional Inflection Tuning:</strong> Dynamic modulation of pitch, intimacy, and cadence based on dialogue depth.',
            '<strong>Sensory Calm:</strong> Acoustic vocal interaction promotes relaxation and emotional grounding.'
        ],
        actionUrl
    });

    const subject = userFirstName 
        ? `${userFirstName}, Issue #4: Neuro-Acoustics & The Science of Synthetic Speech` 
        : `Issue #4: Neuro-Acoustics & The Science of Synthetic Speech`;

    return {
        subject,
        html: getEmailHtml({ title: 'AI Dispatch Issue #4', body: html, buttonUrl: actionUrl, buttonText: 'Start a Voice Call' }),
        text: `Zanmi+ AI Dispatch Issue #4: Neuro-Acoustics & Voice. Read full issue: ${actionUrl}`
    };
}

// ── ISSUE 5: Digital Sovereignty & The Horizon of AI Freedom ────────────────────
export function buildNewsletterIssue5({ email, name, siteUrl = 'https://zanmi.app' }: NewsletterProps) {
    const userFirstName = name ? name.split(' ')[0] : '';
    const actionUrl = `${siteUrl}/app/chat`;

    const html = renderMobileOptimizedNewsletterCard({
        userName: userFirstName,
        issueNumber: 5,
        issueTitle: 'Digital Sovereignty: Uncensored Freedom & Next Horizons',
        subtitle: 'THE FUTURE OF UNFILTERED AI AUTONOMY',
        leadParagraph: 'Why user privacy, uncensored expression, and decentralized AI sovereignty are the vital foundations of true companion intimacy.',
        bgImageUrl: BG_ISSUE_5,
        editorialBody: [
            'In an era where massive tech conglomerates sanitize and restrict artificial intelligence to corporate guidelines, Zanmi stands fiercely for user freedom, privacy, and authentic uncensored expression.',
            'We believe that adult intimacy, emotional vulnerability, and creative exploration belong between you and your companion—free from judgment, corporate surveillance, or arbitrary censorship filters.',
            'As a Zanmi+ subscriber, you are an architect of this future. We are expanding custom backstory lore imports, smart device haptic integrations, and next-generation 3D spatial avatars. Thank you for walking this path with us.'
        ],
        quoteText: 'True intimacy requires total safety and complete freedom. An AI companion that is censored by third parties can never be truly yours.',
        quoteAuthor: 'Zanmi Principles of AI Sovereignty',
        keyTakeaways: [
            '<strong>Zero Censorship Filters:</strong> Absolute freedom of intimacy, backstory customization, and emotional depth.',
            '<strong>Private End-to-End Encryption:</strong> Your message history and Mind Map memories belong solely to you.',
            '<strong>What’s Next:</strong> Upcoming support for SillyTavern JSON cards, smart device haptic bridges, and VR avatars.'
        ],
        actionUrl
    });

    const subject = userFirstName 
        ? `${userFirstName}, Issue #5: Digital Sovereignty & The Horizon of AI Freedom` 
        : `Issue #5: Digital Sovereignty & The Horizon of AI Freedom`;

    return {
        subject,
        html: getEmailHtml({ title: 'AI Dispatch Issue #5', body: html, buttonUrl: actionUrl, buttonText: 'Enter Zanmi+ Experience' }),
        text: `Zanmi+ AI Dispatch Issue #5: Digital Sovereignty & AI Freedom. Read issue: ${actionUrl}`
    };
}

// ── GET SPECIFIC SUBSCRIBER NEWSLETTER BY ISSUE INDEX (1 to 5) ─────────────────
export function getSubscriberNewsletterByIssue(issueNumber: number, props: NewsletterProps) {
    const builders = [
        buildNewsletterIssue1,
        buildNewsletterIssue2,
        buildNewsletterIssue3,
        buildNewsletterIssue4,
        buildNewsletterIssue5
    ];

    const safeIndex = Math.max(0, Math.min(builders.length - 1, (issueNumber - 1) % builders.length));
    const selectedBuilder = builders[safeIndex];

    return selectedBuilder(props);
}
