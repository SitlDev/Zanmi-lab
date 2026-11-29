/**
 * Live chat action: the companion decides to call the user mid-chat (Kindroid-style).
 *
 * The chat model may end a reply with [CALL]. The server strips the tag and, only when the user
 * has voice access and the cooldown has passed, returns `incomingCall: true` so the app rings.
 * Photos already work this way through [IMAGE: …]; this adds calls.
 */

export const CALL_COOLDOWN_HOURS = 6;
const CALL_TAG_RE = /\[\s*CALL\s*(?::[^\]]*)?\]/gi;

/** Removes every [CALL] tag; reports whether the model asked to call. */
export function extractCallTag(text: string): { text: string; requested: boolean } {
    if (typeof text !== 'string' || !text) return { text: text ?? '', requested: false };
    const requested = CALL_TAG_RE.test(text);
    CALL_TAG_RE.lastIndex = 0;
    const cleaned = requested ? text.replace(CALL_TAG_RE, '').replace(/[ \t]+\n/g, '\n').trim() : text;
    return { text: cleaned, requested };
}

/** True when no call was offered in the last CALL_COOLDOWN_HOURS. */
export function callCooldownPassed(lastOfferAt: Date | string | null | undefined, now = new Date()): boolean {
    if (!lastOfferAt) return true;
    const last = new Date(lastOfferAt).getTime();
    if (!Number.isFinite(last)) return true;
    return now.getTime() - last >= CALL_COOLDOWN_HOURS * 3600_000;
}

/** Prompt block that tells the model when it may ring the user. Only sent when a call is allowed now. */
export function callActionDirective(companionName = 'you'): string {
    return `\n\n## LIVE ACTION: CALLING THE USER
${companionName} can phone the user. To start a call, end your reply with the tag [CALL] on its own.
- Use it rarely and only when a call genuinely fits: they say they miss your voice, they're upset and typing feels too distant, big news, or you'd naturally say "can I just call you?".
- Never call two replies in a row, never when they said they're busy, at work, in public or about to sleep, and never instead of answering a question.
- Your text before the tag should lead into the call ("ok I need to hear your voice, picking up?").`;
}
