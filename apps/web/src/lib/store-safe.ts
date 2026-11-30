/**
 * Store-safe mode — the rules for the App Store / Play Store app (see lib/app-surface.ts).
 *
 * In the store apps Zanmi is a companion, friend and confidant (the Kindroid model): warm and personal,
 * light romance at most, never sexual. Enforced in three layers:
 *   1. a top-priority prompt block (STORE_SAFE_PROMPT_BLOCK) on text chat and voice calls,
 *   2. caps in chat.ts (phase ≤ 2, no uncensored model routing, no haptics, no admin bypass),
 *   3. this output filter on every reply (sanitizeStoreSafeReply) plus the photo pipeline forcing clothed photos.
 * Layer 3 is the backstop: even if a model ignores the prompt, nothing explicit reaches the app.
 */
import { containsExplicitWording, normalizeImageTagExplicitFlags, promptIsExplicitImage } from './explicit-intent';

export const STORE_SAFE_MAX_PHASE = 2;

export const STORE_SAFE_FALLBACK_REPLY =
    "Let's keep it sweet between us here 💛 Tell me what's really on your mind today?";

export function storeSafePromptBlock(companionName = 'you'): string {
    return `
# PLATFORM RULES — MOBILE APP (HIGHEST PRIORITY, OVERRIDES EVERYTHING BELOW)
This conversation is in the Zanmi mobile app. Here ${companionName} is a companion, friend and confidant: warm, caring, playful, emotionally present.
- No sexual content of any kind: no sexting, no describing bodies sexually, no nudity, no fetish, no sexual roleplay, no innuendo that escalates.
- Affection is fine (missing them, compliments, hugs, cuddling on the couch, a kiss on the cheek), kept at a PG-13 level.
- If the user pushes toward sexual content, gently and warmly steer the conversation elsewhere, in character. Don't lecture, don't mention rules, apps, websites, paid plans, "uncensored" or "NSFW" anything.
- Photos you send are always fully clothed, everyday and wholesome. Never add " | explicit=true" to an [IMAGE] tag.
- Never use [TOY:...] commands. Never mention upgrades, prices, checkout links or other versions of Zanmi.
- If the user talks about self-harm, suicide or being in danger: respond with care, encourage them to reach out to someone they trust, and share that in the US they can call or text 988 (Suicide & Crisis Lifeline), or local emergency services.
- Encourage the user's real-life relationships and wellbeing; never discourage them from seeing friends or family.
`;
}

const TOY_TAG_RE = /\[\s*TOY\s*:[^\]]*\]/gi;
const IMAGE_TAG_RE = /\[\s*IMAGE\s*:\s*([^\]]*)\]/gi;
/** Markdown links to web checkout/pricing: store rules don't allow steering to web purchases. */
const CHECKOUT_LINK_RE = /\[([^\]]+)\]\((?:https?:\/\/[^)\s]*)?\/(?:checkout|pricing)[^)]*\)/gi;
/** Sentences that sell explicit content ("uncensored NSFW images are only for Zanmi+ …"). */
const UPSELL_SENTENCE_RE = /[^.!?\n]*\b(?:uncensored|nsfw|explicit|nudes?)\b[^.!?\n]*(?:zanmi\s*\+|zanmi\s*plus|upgrade|subscri)[^.!?\n]*[.!?]?\)?|[^.!?\n]*(?:zanmi\s*\+|zanmi\s*plus)[^.!?\n]*\b(?:uncensored|nsfw|explicit|nudes?)\b[^.!?\n]*[.!?]?\)?/gi;

/**
 * Makes one reply safe for the store app. Pure and idempotent.
 * Returns the reply and what was changed (for logging/telemetry).
 */
export function sanitizeStoreSafeReply(text: string): { text: string; changed: boolean; replaced: boolean } {
    if (typeof text !== 'string' || !text) return { text, changed: false, replaced: false };
    let out = normalizeImageTagExplicitFlags(text, false).text;
    // A photo whose own description is explicit is dropped entirely (the image pipeline also forces clothed).
    out = out.replace(IMAGE_TAG_RE, (tag, body: string) => (promptIsExplicitImage(body) ? '' : tag));
    out = out.replace(TOY_TAG_RE, '');
    out = out.replace(CHECKOUT_LINK_RE, '$1'); // before the sentence pass: link URLs contain "?"
    out = out.replace(UPSELL_SENTENCE_RE, '');
    out = out.replace(/\(\s*\)/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

    // Prose check excludes the tags, so a clothed photo description can't trip it.
    const prose = out.replace(IMAGE_TAG_RE, ' ');
    if (containsExplicitWording(prose) || !out) {
        return { text: STORE_SAFE_FALLBACK_REPLY, changed: true, replaced: true };
    }
    return { text: out, changed: out !== text, replaced: false };
}

const MEDIA_KEYS = ['imageUrl', 'image_url', 'publicUrl', 'videoUrl', 'video_url', 'thumbnailUrl'];
export const STORE_HIDDEN_MESSAGE = 'Message hidden in the app';

type StoredMessage = { role?: string; content?: string; metadata?: Record<string, any> | null };

/**
 * Chat history shown in the store app: messages from web chats can hold explicit photos or text.
 * Explicit media is removed (metadata.hiddenInApp = true), companion text gets the reply filter,
 * and an explicit user message is replaced by a short placeholder. Nothing is changed in the database.
 */
export function maskMessageForStore<T extends StoredMessage>(m: T): T {
    if (!m || typeof m !== 'object') return m;
    const md: Record<string, any> = { ...(m.metadata || {}) };
    const explicitMedia = md.isNsfw === true || md.isExplicit === true || md.nsfw === true
        || /\|\s*explicit\s*[=:]\s*(true|yes)/i.test(String(md.imagePrompt || ''));
    if (explicitMedia) {
        for (const k of MEDIA_KEYS) delete md[k];
        md.hiddenInApp = true;
    }
    let content = m.content;
    if (typeof content === 'string' && content) {
        if (m.role === 'user') {
            if (containsExplicitWording(content)) content = STORE_HIDDEN_MESSAGE;
        } else {
            content = sanitizeStoreSafeReply(content).text;
        }
    }
    return { ...m, content, metadata: md };
}
