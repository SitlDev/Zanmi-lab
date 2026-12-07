/**
 * Wider verbatim window (layer 1 of the memory plan). The browser sends only its last ~30 messages; for models with a
 * large prompt budget (DeepSeek, 32K) the server fills the window from the database up to LONG_HISTORY_LIMIT.
 * Pure functions, no I/O.
 */

/** Messages kept word for word when the model's prompt budget allows it. */
export const LONG_HISTORY_LIMIT = 80;
/** The window for smaller budgets (Dolphin, ModelsLab, the 6K fallback). */
export const SHORT_HISTORY_LIMIT = 24;
/** Budgets at or above this get the long window. */
export const LONG_HISTORY_MIN_BUDGET = 16000;

export function historyLimitForBudget(budgetTokens: number): number {
    return budgetTokens >= LONG_HISTORY_MIN_BUDGET ? LONG_HISTORY_LIMIT : SHORT_HISTORY_LIMIT;
}

export interface HistoryMessage { role: string; content: string }

const norm = (s: string, prefix?: string) => {
    let t = String(s || '');
    if (prefix && t.startsWith(prefix)) t = t.slice(prefix.length);
    return t.replace(/\s+/g, ' ').trim().slice(0, 160).toLowerCase();
};

/**
 * Prepends the database messages that come before the client's window, so the result has at most `max` messages.
 * `dbOldestFirst` is the companion's latest messages from the database, oldest first. The client's earliest message is
 * found in it by role and text (the client may prefix the user's name, e.g. "Ari: "). If it can't be found, the client
 * history is returned unchanged: a wrong join would put messages out of order.
 */
export function mergeOlderHistory(
    dbOldestFirst: HistoryMessage[],
    clientHistory: HistoryMessage[],
    opts: { max: number; userPrefix?: string },
): HistoryMessage[] {
    const need = opts.max - clientHistory.length;
    if (need <= 0 || clientHistory.length === 0 || dbOldestFirst.length === 0) return clientHistory;
    // Anchor on the first two client messages, so a repeated short line ("ok", "lol") can't anchor in the wrong place.
    const anchors = clientHistory.slice(0, 2).map(m => ({ role: m.role, text: norm(m.content, m.role === 'user' ? opts.userPrefix : undefined) }));
    if (!anchors[0].text) return clientHistory;
    for (let i = dbOldestFirst.length - 1; i >= 0; i--) {
        const matches = anchors.every((a, k) => {
            const d = dbOldestFirst[i + k];
            return d && d.role === a.role && norm(d.content, d.role === 'user' ? opts.userPrefix : undefined) === a.text;
        });
        if (!matches) continue;
        const older = dbOldestFirst.slice(Math.max(0, i - need), i).filter(m => (m.role === 'user' || m.role === 'assistant') && String(m.content || '').trim());
        return [...older, ...clientHistory];
    }
    return clientHistory;
}
