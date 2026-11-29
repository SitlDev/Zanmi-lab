/**
 * Free-tier explicit paywall.
 *
 * When a free (non-Zanmi+) user asks for an explicit photo, the companion sends no image at all.
 * It replies with a short, warm, in-character reminder that explicit content is for Zanmi+ and an
 * upgrade link. No [IMAGE]/[VIDEO] tag is left in the reply, so no image job starts and the
 * free monthly image quota (incremented only after a successful generation) is untouched.
 *
 * Safety is unchanged: this only removes generation; it never unlocks anything.
 */
import { isPhotoRequest } from './image-intent';
import { hasExplicitImageKeywords, normalizeImageTagExplicitFlags, promptIsExplicitImage } from './explicit-intent';

/** Existing Zanmi+ checkout route used across the app (chat CTA, video upsell, Message.tsx button). */
export const ZANMI_PLUS_UPGRADE_URL = '/checkout?pack=zanmi_plus&interval=annual';

export const FREE_EXPLICIT_PAYWALL_COPY =
    `Mmm, I love that you want to see more of me 😏 but my explicit photos are just for [Zanmi+](${ZANMI_PLUS_UPGRADE_URL}) members, babe. Upgrade and I'm all yours 💕`;

const MEDIA_TAG_RE = /\[\s*(?:IMAGE|VIDEO)\b[\s\S]*?(?:\]|$)/gi;

/** True when the chat model itself judged its photo explicit (flag/marker) or its tag describes nudity/sex. */
export function modelJudgedExplicitPhoto(text: string | null | undefined): boolean {
    if (!text || typeof text !== 'string') return false;
    if (normalizeImageTagExplicitFlags(text, true).flagged) return true;
    const tags = text.match(/\[\s*IMAGE[\s:][^\]]*\]?/gi) || [];
    return tags.some(t => promptIsExplicitImage(t.replace(/^\[\s*IMAGE[\s:]*/i, '').replace(/\]$/, '')));
}

export interface FreeExplicitInput {
    isFreeUser: boolean;
    isAdmin: boolean;
    userMessage: string;
    /** Raw model reply, before tag normalization (so the model's explicit flag is still visible). */
    replyText: string;
    /** Extra explicit signal from the caller (e.g. "more explicit" follow-up detection). */
    explicitRequest?: boolean;
}

/** Should this turn be declined with the Zanmi+ reminder instead of producing a photo? */
export function shouldDeclineFreeExplicit(input: FreeExplicitInput): boolean {
    if (!input.isFreeUser || input.isAdmin) return false;
    if (modelJudgedExplicitPhoto(input.replyText)) return true;
    const userExplicit = !!input.explicitRequest || hasExplicitImageKeywords(input.userMessage);
    if (!userExplicit) return false;
    // Only photo turns are declined outright; explicit chat without a photo ask keeps the existing reminder.
    return isPhotoRequest(input.userMessage)
        || /\b(?:nudes?|naked|pic|pics|picture|photo|photos|selfie|selfies|snap|image|show|send|see)\b/i.test(input.userMessage)
        || /\[\s*IMAGE[\s:]/i.test(input.replyText || '');
}

/**
 * Build the declined reply: keep the companion's own short lead-in if it has no media tags and no
 * explicit wording, then add the Zanmi+ reminder. Never contains an [IMAGE] or [VIDEO] tag.
 */
export function buildFreeExplicitDecline(replyText: string | null | undefined): string {
    const stripped = (replyText || '').replace(MEDIA_TAG_RE, '').replace(/\s*\[\s*EXPLICIT\s*\]/gi, '').trim();
    if (/zanmi\s*\+|zanmi\s*plus/i.test(stripped) && !hasExplicitImageKeywords(stripped) && !promptIsExplicitImage(stripped)) {
        // Model already wrote an in-character reminder: make sure the link is there.
        return stripped.includes(ZANMI_PLUS_UPGRADE_URL)
            ? stripped
            : `${stripped}\n\n[Upgrade to Zanmi+](${ZANMI_PLUS_UPGRADE_URL}) 💕`;
    }
    return FREE_EXPLICIT_PAYWALL_COPY;
}
