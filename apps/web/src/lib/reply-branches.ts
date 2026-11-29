/**
 * Message branching (Kindroid-style reroll). Pure helpers, unit-tested.
 *
 * A branch hangs off the last user message: `versions` holds earlier replies; `active` points at the
 * version on screen. active === versions.length means "the live reply" (not yet captured).
 */
export interface ReplyBranch {
    versions: string[];
    active: number;
}

export const MAX_VERSIONS = 10;

type Msg = { role: string; content: string; metadata?: Record<string, any> };

/** Index of the last user message, or -1. */
export function lastUserIndex(messages: Msg[]): number {
    for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === 'user') return i;
    return -1;
}

/** The reply after the last user message can be rerolled only if it is text-only and finished. */
export function canBranch(messages: Msg[]): boolean {
    const u = lastUserIndex(messages);
    if (u < 0) return false;
    const tail = messages.slice(u + 1);
    if (!tail.length) return false;
    return tail.every((m) => {
        const md = m.metadata || {};
        return m.role === 'assistant'
            && !md.imageUrl && !md.videoUrl && !md.isGeneratingImage && !md.isGeneratingVideo
            && !md.document && !md.isGreeting;
    });
}

export function tailText(messages: Msg[]): string {
    const u = lastUserIndex(messages);
    return messages.slice(u + 1).map((m) => m.content).join('\n\n').trim();
}

/** Stores the live reply into the branch before it is replaced. */
export function captureLive(branch: ReplyBranch | undefined, liveText: string): ReplyBranch {
    const b: ReplyBranch = branch ? { versions: [...branch.versions], active: branch.active } : { versions: [], active: 0 };
    if (!liveText) return b;
    if (b.active < b.versions.length) b.versions[b.active] = liveText;
    else b.versions.push(liveText);
    if (b.versions.length > MAX_VERSIONS) b.versions = b.versions.slice(-MAX_VERSIONS);
    return b;
}

/** Count and position for the "‹ 2/3 ›" control. */
export function branchPosition(branch: ReplyBranch | undefined): { index: number; total: number } {
    if (!branch || !branch.versions.length) return { index: 0, total: 1 };
    const total = branch.active >= branch.versions.length ? branch.versions.length + 1 : branch.versions.length;
    return { index: Math.min(branch.active, total - 1), total };
}
