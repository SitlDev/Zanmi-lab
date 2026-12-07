/** Pure planning helpers for server-side conversation memory (no database or network imports, so tests run without deps). */

export const KEEP_RECENT = 24;
export const MIN_BATCH = 20;
export const MAX_BATCH = 80;
export const CHAPTER_SIZE = 200;

/**
 * Which messages to fold into the summary now, as offsets in the oldest-first message list, or null.
 * `summarized` is how many messages (oldest first) the summaries already cover.
 */
export function planSummaryBatch(
    total: number,
    summarized: number,
    opts: { keepRecent?: number; minBatch?: number; maxBatch?: number } = {},
): { from: number; to: number } | null {
    const keepRecent = opts.keepRecent ?? KEEP_RECENT;
    const minBatch = opts.minBatch ?? MIN_BATCH;
    const maxBatch = opts.maxBatch ?? MAX_BATCH;
    const from = Math.max(0, Math.min(summarized, total));
    const end = Math.max(0, total - keepRecent);
    if (end - from < minBatch) return null;
    return { from, to: Math.min(end, from + maxBatch) };
}

/** True when the running summary now covers a full chapter and should be locked. */
export function shouldLockChapter(runningCount: number, chapterSize = CHAPTER_SIZE): boolean {
    return runningCount >= chapterSize;
}

/** Text the chat prompt gets: the relationship arc, the latest chapter, then the running summary. */
export function composeConversationMemory(parts: { meta?: string | null; lastChapter?: string | null; running?: string | null }): string {
    // Most recent first, so a length clip drops the oldest layer, not the newest.
    const out: string[] = [];
    if (parts.running?.trim()) out.push(`MOST RECENT (before the messages below):\n${parts.running.trim()}`);
    if (parts.lastChapter?.trim() && parts.lastChapter.trim() !== parts.meta?.trim()) out.push(`LAST CHAPTER:\n${parts.lastChapter.trim()}`);
    if (parts.meta?.trim()) out.push(`RELATIONSHIP SO FAR:\n${parts.meta.trim()}`);
    return out.join('\n\n');
}
