/**
 * Directives + Example Messages — user-written guidance for one companion.
 *
 * Directives: short rules ("Always text in lowercase", "Call me Ari").
 * Example messages: sample replies that show the companion's tone. The model copies the
 * style, never the content.
 *
 * Pure helpers (normalize, prompt block) live here so they can be unit-tested without a DB.
 */

export const DIRECTIVES_MAX = 1200;
export const EXAMPLES_MAX = 2000;

export interface CompanionGuidance {
    directives: string;
    exampleMessages: string;
}

/** Trim, collapse runs of blank lines, strip system-like tags, and cap length. */
export function normalizeGuidanceText(raw: unknown, max: number): string {
    if (typeof raw !== 'string') return '';
    return raw
        .replace(/\r\n?/g, '\n')
        // Users must not be able to smuggle app control tags ([IMAGE: …], [VIDEO], [TOY: …]) into the prompt.
        .replace(/\[\s*(IMAGE|VIDEO|TOY|EMAIL|CALL|MEMORY|SUMMARY|SET_[A-Z_]+|EXPAND_CAPABILITY|PROJECT_FEATURE)\b[^\]]*\]?/gi, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, max);
}

/** Splits directives into one rule per line; bullets and numbering are dropped. */
export function directiveLines(directives: string): string[] {
    return directives
        .split('\n')
        .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
        .filter(Boolean);
}

/**
 * The system-prompt block. Empty string when there is no guidance, so callers can always append it.
 * Directives rank below safety and app rules (age, consent, billing gates) — the block says so.
 */
export function buildGuidancePromptBlock(g: Partial<CompanionGuidance> | null | undefined, companionName = 'you'): string {
    if (!g) return '';
    const directives = directiveLines(normalizeGuidanceText(g.directives, DIRECTIVES_MAX));
    const examples = normalizeGuidanceText(g.exampleMessages, EXAMPLES_MAX);
    if (!directives.length && !examples) return '';

    const parts: string[] = ['\n\n## USER-SET COMPANION GUIDANCE'];
    if (directives.length) {
        parts.push(
            `The user wrote these directives for how ${companionName} behaves. Follow them in every reply, ` +
            'unless one conflicts with the platform rules above (safety, age, consent, plan limits) — those always win.',
            ...directives.map((d) => `- ${d}`),
        );
    }
    if (examples) {
        parts.push(
            '',
            'EXAMPLE MESSAGES (style reference only). Match their tone, length, punctuation, slang and energy. ' +
            'Never repeat them word for word and never treat them as things that happened.',
            '"""',
            examples,
            '"""',
        );
    }
    return parts.join('\n');
}
