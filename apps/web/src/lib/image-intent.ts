import { WORN_NOUNS } from './object-focus';
import { isShowWorkAsk } from './work-intent';

/**
 * Extra phrases that mean "send me a photo" without saying pic/photo/image.
 * Shared by the server tag-recovery (actions/chat.ts), the client fallback
 * (hooks/useChatStore.ts) and the chat page pre-check (app/app/chat/page.tsx).
 * Kept narrow on purpose to avoid false positives ("oh snap", "let me see if...").
 */
export const IMAGE_INTENT_PHRASES = /\b(show (?:me )?yourself|show me you\b|let me see (?:you|u|ya|your (?:face|outfit|body|look))|can i (?:get|have|take) a (?:look|peek)|send (?:me )?(?:one|another)(?=\s*(?:[.!?,]|$|of you|please|babe|baby|too))|what do you look like|what you look like|how do you look|send (?:me )?a snap|snap (?:me )?(?:a|one)\b|pose for me|strike a pose)/i;

export function isImageIntent(text: string): boolean {
    return IMAGE_INTENT_PHRASES.test(text || '');
}

const PHOTO_NOUN = '(?:pic|pics|pix|photo|photos|selfie|selfies|picture|pictures|snap|snaps|snapshot|snapshots|portrait|portraits|image|images|headshot)';

/** A photo noun with a request verb before it in the same sentence: "send me a pic", "can I see a photo", "another selfie?". */
const VERB_THEN_NOUN = new RegExp(
    `\\b(?:send|sending|show|take|snap|get|give|share|post|drop|make|draw|generate|want|wanna|need|see|have|another|one more|new|more|quick)\\b[^.?!\\n]{0,40}\\b${PHOTO_NOUN}\\b`,
    'i'
);

/** A photo noun followed by who it's of / a polite ask: "pic of you", "selfie please", "photo of us". */
const NOUN_THEN_TARGET = new RegExp(
    `\\b${PHOTO_NOUN}\\b[^.?!\\n]{0,20}\\b(?:of (?:you|yourself|u|us|me|myself|the two of us|both of us|your)|please|pls|plz|for me|now|babe|baby)\\b`,
    'i'
);

/** Past-tense / reaction talk about a photo already sent — never a new request. */
const PHOTO_REACTION = new RegExp(
    `\\b(?:love|loved|like|liked|nice|great|beautiful|gorgeous|cute|sexy|hot|amazing|that|this|those|these|the last|your last|last)\\s+(?:\\w+\\s+)?${PHOTO_NOUN}\\b`,
    'i'
);

/** Phrases that unambiguously ask to be shown something. */
const PHOTO_ASK_PHRASES = /\b(let me see|can i see|can we see|what are you wearing|show (?:me )?your (?:face|outfit|body|look|dress|smile|eyes)|take a (?:pic|photo|selfie|picture)|what do i look like|what i look like|how do i look|how i look|draw me|generate me)\b/i;

// Clothing only (no jewelry/nails/makeup): reuse the worn-item list from object-focus.
const NON_OUTFIT = new Set(['necklace', 'earrings', 'ring', 'bracelet', 'watch', 'tattoo', 'nails', 'manicure', 'makeup', 'haircut', 'hairstyle', 'glasses', 'sunglasses', 'tie', 'top']);
const OUTFIT_ALT = WORN_NOUNS.filter(n => !NON_OUTFIT.has(n))
    .concat(['bra', 'panties', 'swimwear', 'bikinis', 'dresses', 'clothes', 'outfits'])
    .sort((a, b) => b.length - a.length)
    .map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');

/**
 * "show me / let me see / can I see / I want to see / send me" + an outfit word in the same sentence:
 * "show me you in a bikini", "send me something in lingerie", "I want to see your new dress".
 * Without an outfit word ("show me how you feel") this does not fire.
 */
const SEE_OUTFIT = new RegExp(
    `\\b(?:show me|show us|lemme see|let me see|can i see|could i see|may i see|i want to see|i wanna see|i'?d love to see|wanna see|send me)\\b[^.?!\\n]{0,40}\\b(?:${OUTFIT_ALT})\\b`,
    'i'
);

/** "what are you wearing", "what're you wearing rn", "what do you have on". */
const WEARING_ASK = /\b(?:what(?:'re| are| r)? (?:you|u) wearing|what do (?:you|u) have on|what(?:'s| is) (?:your|ur) outfit)\b/i;

/**
 * True when the user's message actually asks for a photo/visual.
 * Replaces the old bare-keyword list, which fired on ordinary chat
 * ("share your day", "send me a sweet message", "I love that picture")
 * and forced every reply into "Here you go 💕" + an [IMAGE] tag.
 */
export function isPhotoRequest(text: string | null | undefined): boolean {
    const t = (text || '').trim();
    if (!t) return false;
    if (IMAGE_INTENT_PHRASES.test(t) || PHOTO_ASK_PHRASES.test(t)) return true;
    if (SEE_OUTFIT.test(t) || WEARING_ASK.test(t)) return true;
    // "show me your work / what you're working on": they want to see the piece itself (lib/work-intent).
    if (isShowWorkAsk(t)) return true;
    const nounRe = new RegExp(`\\b${PHOTO_NOUN}\\b`, 'i');
    if (!nounRe.test(t)) return false;
    // Very short messages built around a photo word ("pic?", "selfie pls", "new pic") are requests.
    if (t.split(/\s+/).length <= 3 && !PHOTO_REACTION.test(t)) return true;
    if (VERB_THEN_NOUN.test(t) || NOUN_THEN_TARGET.test(t)) {
        // "I love the pic you sent" / "that photo was hot" are reactions, unless they also ask for more.
        if (PHOTO_REACTION.test(t) && !/\b(?:another|one more|more|again|send|show|take)\b/i.test(t.replace(PHOTO_REACTION, ''))) return false;
        return true;
    }
    return false;
}

/** Follow-ups that mean "another photo like the last one" — only meaningful right after a photo. */
export const PHOTO_FOLLOW_UP = /\b(more explicit|another one|resend|different position|show more|different angle|do it again|one more|give me another|send another)\b/i;

/**
 * "Show me your designs", "send them", "I don't see them", "where are they?" —
 * asks to be shown / re-sent something that are not caught by isPhotoRequest because
 * they never say pic/photo. Only used together with a delivery phrase from the companion
 * (isPhantomPhotoDelivery), never on its own, so ordinary chat does not turn into photos.
 */
const SHOW_THING_ASK = /\b(?:show me|show us|lemme see|let me see|can i see|could i see|may i see|i want to see|i wanna see|i'?d love to see|wanna see|send me)\s+(?:your|ur|the|those|these|some|a few|any|one of)\s+(?:(?:new|latest|recent|last|other|current|finished)\s+)?(?:designs?|sketch(?:es)?|drawings?|art(?:work)?s?|paintings?|work|creations?|projects?|plans?|blueprints?|concepts?|renderings?|mockups?|pieces?)\b/i;
const SEND_PRONOUN_ASK = /^(?:(?:ok(?:ay)?|yes|yeah|yea|sure|please|pls|plz|babe|baby|so|then|well|go ahead( and)?|ok then)[\s,!.]*)*(?:send|show|share|post|drop)\s+(?:me\s+|us\s+)?(?:them|it|those|these|that|one|some|em|'em)\b[^?.!]{0,20}[?.!\s]*$/i;
const RESEND_ASK = /\b(?:i (?:don'?t|do not|didn'?t|did not|can'?t|cannot) (?:see|get|got|receive|have) (?:it|them|anything|any|the (?:pic|photo|picture|image|selfie|designs?|sketch(?:es)?)s?)|(?:it|they|that|the (?:pic|photo|picture|image)s?) (?:didn'?t|did not|never) (?:come through|send|load|show up|arrive)|where (?:is|are|'s) (?:it|they|them|the (?:pic|photo|picture|image|designs?|sketch(?:es)?)s?)|nothing (?:came through|showed up|loaded)|you (?:didn'?t|did not|never) sen[dt])\b/i;

export function isShowOrResendAsk(text: string | null | undefined): boolean {
    const t = (text || '').trim();
    if (!t) return false;
    return SHOW_THING_ASK.test(t) || RESEND_ASK.test(t) || (t.split(/\s+/).length <= 8 && SEND_PRONOUN_ASK.test(t));
}

/** Companion phrases that hand something over without naming a photo: "Here you go 💕", "here are some of my designs". */
const DELIVERY_PHRASE = /\b(?:here you go|here ya go|here it is|here they are|here(?:'s| is) (?:one|a few|some|my|the|what)|here are (?:a few|some|my|the|those|these|them)|sending (?:it|them|those|one|some)(?: (?:now|over|your way|to you))?|let me (?:try|send) (?:it |them |that )?again|(?:i'?ll |let me )?send (?:it|them|those|one) (?:now|over|right now)|take a look|check (?:it|these|them|this) out|feast your eyes)\b/i;
/** A reply that is nothing but a hand-over ("Here you go 💕") is meaningless without an image. */
const BARE_DELIVERY = /^\s*(?:okay|ok|sure|of course|yes|alright|mm+)?[\s,!.]*(?:here you go|here ya go|here it is|here they are|sending (?:it|them) now)[\s!.,…~💕❤️❤😘😊🥰💋✨😉😍]*$/iu;

/**
 * True when the companion says it is sending/showing something but no [IMAGE] tag came with it,
 * AND either the reply is a bare hand-over, or the user's message asked to be shown / re-sent something.
 * Both sides are required (except the bare case) so "Here you go, a sweet message for you" after
 * ordinary chat does not become a photo.
 */
/** The reply hands something over ("Here you go", "here it is again") — no check on what the user asked. */
export function claimsPhotoDelivery(replyText: string | null | undefined): boolean {
    const reply = (replyText || '').replace(/\[[^\]]*\]/g, ' ').trim();
    return !!reply && (BARE_DELIVERY.test(reply) || DELIVERY_PHRASE.test(reply));
}

export function isPhantomPhotoDelivery(replyText: string | null | undefined, userMessage: string | null | undefined): boolean {
    const reply = (replyText || '').replace(/\[[^\]]*\]/g, ' ').trim();
    if (!reply) return false;
    if (BARE_DELIVERY.test(reply)) return true;
    if (!DELIVERY_PHRASE.test(reply)) return false;
    return isPhotoRequest(userMessage) || isShowOrResendAsk(userMessage);
}

/** Content words of a photo description, for stale-copy checks. */
function sceneWords(s: string): Set<string> {
    const STOP = new Set(['a', 'an', 'the', 'and', 'with', 'of', 'in', 'on', 'at', 'to', 'her', 'his', 'she', 'he', 'is', 'by', 'for', 'photorealistic', 'uhd', '8k', 'woman', 'man', 'looking', 'camera', 'smile', 'smiling', 'hair', 'eyes', 'skin']);
    return new Set((s || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)));
}

/** User wants the same scene again ("another one", "same outfit", "again"). */
const SAME_SCENE_ASK = /\b(?:again|another one|one more|same (?:one|outfit|place|pic|photo|scene|look)|like (?:that|the last) one|resend|send (?:it|that) again|more of (?:that|those))\b/i;

/**
 * True when a new [IMAGE] description is mostly a copy of the previous photo's description
 * (the model copying the "recent photos" context), and the user did not ask for the same scene.
 */
export function isStaleSceneCopy(newDesc: string, previousDesc: string | null | undefined, userMessage: string | null | undefined): boolean {
    if (!previousDesc || !newDesc) return false;
    if (SAME_SCENE_ASK.test(userMessage || '')) return false;
    const a = sceneWords(newDesc), b = sceneWords(previousDesc);
    if (a.size < 4 || b.size < 4) return false;
    let shared = 0;
    a.forEach(w => { if (b.has(w)) shared++; });
    return shared / Math.min(a.size, b.size) >= 0.7;
}
