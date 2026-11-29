/**
 * "Explicit photos are turned off for this conversation." notice.
 *
 * When the minor-history check (lib/minor-history-recheck) keeps explicit photos off for a conversation
 * (HARD_BLOCK, MINOR_REFERENCE, UNSURE, ERROR, or the check itself failing) and a Zanmi+/admin user asks for an
 * explicit photo, the chat shows one short, neutral system line. It never names the words that triggered it,
 * never explains the check, and never suggests a way around it. Shown at most once per conversation per
 * browser session (sessionStorage), so it can't spam.
 *
 * The server also remembers "explicit off" per user for a short while so the image route keeps that photo
 * clothed even if the word lists would have turned it explicit (restrictive only; never turns explicit on).
 */

export const EXPLICIT_OFF_NOTICE_TEXT = 'Explicit photos are turned off for this conversation.';

/** Server: should this chat turn carry the notice? */
export function shouldShowExplicitOffNotice(input: {
    unlocked: boolean;          // Zanmi+ or admin (free users get the existing upsell flow instead)
    explicitOff: boolean;       // minor-history check kept explicit off (any non-allowed verdict or a failed check)
    userWantsExplicit: boolean; // the user's latest message asks for an explicit photo
}): boolean {
    return input.unlocked && input.explicitOff && input.userWantsExplicit;
}

// ── Server-side "explicit off" memory (per user, short TTL, instance-local) ──────────────
const OFF_TTL_MS = 5 * 60 * 1000; // re-set on every blocked turn, cleared when the check passes
const OFF_MAX = 5000;
const offUntil = new Map<string, number>();

export function setExplicitOffForUser(userId: string | null | undefined, off: boolean, now: number = Date.now()): void {
    if (!userId) return;
    if (!off) { offUntil.delete(userId); return; }
    if (offUntil.size >= OFF_MAX && !offUntil.has(userId)) offUntil.delete(offUntil.keys().next().value as string);
    offUntil.set(userId, now + OFF_TTL_MS);
}

export function isExplicitOffForUser(userId: string | null | undefined, now: number = Date.now()): boolean {
    if (!userId) return false;
    const until = offUntil.get(userId);
    if (!until) return false;
    if (until <= now) { offUntil.delete(userId); return false; }
    return true;
}

export function clearExplicitOffMemory(): void { offUntil.clear(); }

// ── Client: once per conversation per session ───────────────────────────────────────────
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
const memoryShown = new Set<string>();

/**
 * Returns true the first time it's called for this conversation in this session, false afterwards.
 * Uses sessionStorage when available; falls back to an in-memory set.
 */
export function claimExplicitOffNotice(conversationKey: string, storage?: StorageLike | null): boolean {
    const key = `zanmi:explicit-off-notice:${conversationKey || 'default'}`;
    let store: StorageLike | null = storage ?? null;
    if (storage === undefined) {
        try { store = typeof window !== 'undefined' ? window.sessionStorage : null; } catch { store = null; }
    }
    if (store) {
        try {
            if (store.getItem(key)) return false;
            store.setItem(key, '1');
            return true;
        } catch { /* fall through to memory */ }
    }
    if (memoryShown.has(key)) return false;
    memoryShown.add(key);
    return true;
}
