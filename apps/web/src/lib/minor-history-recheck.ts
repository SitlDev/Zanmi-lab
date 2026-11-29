/**
 * Second check when the minor blocklist trips on recent chat history or preference notes
 * (lib/explicit-photo-context, Zanmi+/admin only). Decides only whether the chat model may send
 * EXPLICIT photos in this conversation. It never relaxes an image gate: the minor filter on the image
 * prompt, the 25+ age check and the output scan all still run on every image.
 *
 *   - No blocklist match                      -> allowed (verdict CLEAR)
 *   - Any hard-block term (teen, loli, ...)    -> blocked, no second check (verdict HARD_BLOCK)
 *   - An under-18 age statement ("15 years old", "aged 15", "15 y/o") -> same HARD_BLOCK
 *   - Only "could be innocent" terms           -> text-only LLM check on the flagged snippets
 *       INNOCENT                               -> allowed
 *       MINOR_REFERENCE / UNSURE / timeout / error / unparseable -> blocked (fail closed)
 *
 * Provider: OpenRouter (OPENROUTER_API_KEY, already configured), a cheap fast text model with a short
 * timeout and JSON output. Only the flagged snippets with ~80 characters of context are sent.
 * Verdicts are cached per conversation + snippet hash. Logs never include the user's text.
 */
import crypto from 'crypto';
import type { screenPromptForMinors } from './image-safety';

export type HistoryRecheckVerdict = 'CLEAR' | 'HARD_BLOCK' | 'INNOCENT' | 'MINOR_REFERENCE' | 'UNSURE' | 'ERROR';
export type LlmVerdict = 'INNOCENT' | 'MINOR_REFERENCE' | 'UNSURE';

export interface HistoryRecheckResult {
    /** explicit photos allowed in this conversation */
    allowed: boolean;
    verdict: HistoryRecheckVerdict;
    cached: boolean;
}

export const RECHECK_MODELS = ['openai/gpt-4o-mini', 'mistralai/mistral-small-3.2-24b-instruct'];
export const RECHECK_TIMEOUT_MS = 4000;
const CONTEXT_CHARS = 80;
const MAX_SNIPPETS = 3;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // verdicts
const ERROR_CACHE_TTL_MS = 2 * 60 * 1000; // errors/timeouts: retry after 2 minutes
const CACHE_MAX = 2000;

/**
 * Blocklist terms that can be innocent in normal chat and so get the second check.
 * Everything else the blocklist matches (teen, loli, jailbait, barely legal, childlike, schoolgirl,
 * young-looking, flat chest, obfuscated spellings like k1d / t.e.e.n / l.o.l.i, ...) is a HARD block.
 */
const RECHECKABLE_TERMS = new Set([
    'child', 'children', 'kid', 'kids', 'minor', 'minors', 'infant', 'infants', 'babies', 'toddler', 'toddlers',
    'youth', 'youths', 'juvenile', 'juveniles', 'elementary', 'elementary school', 'high school', 'highschool', 'highschooler',
    'middle school', 'middleschool', 'middleschooler', 'grade school', 'grade schooler', 'junior high', 'kindergarten',
    'schoolchild', 'school child', 'schoolchildren', 'cp', 'jb',
]);

/** Under-18 numbers: 0-17 in digits or words. */
const UNDER18_NUM = '(?:1[0-7]|[0-9]|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)';
/**
 * Explicit age statements under 18: "15 years old", "15-year-old", "fifteen years old", "15 yo", "15 y/o",
 * "age 15", "aged fifteen". Bare numbers and durations ("15 minutes", "fifteen years together",
 * "1 year anniversary", "married 15 years") do NOT match and stay on the could-be-innocent path.
 */
const MINOR_AGE_STATEMENT_RE = new RegExp(
    [
        `(?<![\\d.])\\b${UNDER18_NUM}[\\s-]*(?:years?|yrs?)[\\s-]*old\\b`,
        `(?<![\\d.])\\b${UNDER18_NUM}\\s*(?:yo|y\\/o|y\\.o\\.?)(?![a-z])`,
        `\\bage[d]?\\s*(?:of\\s*)?${UNDER18_NUM}\\b(?![\\d.])`,
    ].join('|'),
    'i',
);

/** True when the text states someone's age as under 18 (pure). Always a hard block. */
export function hasMinorAgeStatement(text: string): boolean {
    return MINOR_AGE_STATEMENT_RE.test(text || '');
}

export interface ClassifiedMatches {
    hard: string[];
    /** literal text to locate in the history for snippets */
    recheckable: string[];
}

/** Split screenPromptForMinors matchedTerms into hard blocks and recheckable ones (pure). */
export function classifyMatchedTerms(matchedTerms: string[]): ClassifiedMatches {
    const hard: string[] = [];
    const recheckable: string[] = [];
    for (const raw of matchedTerms || []) {
        const t = String(raw || '').trim();
        const lower = t.toLowerCase();
        if (lower.startsWith('age reference:') || lower.startsWith('contextual:')) {
            recheckable.push(t.slice(t.indexOf(':') + 1).trim());
        } else if (lower.startsWith('evasion pattern:')) {
            // An "evasion" hit on a plain word (e.g. "kids", "minor") is the same word; obfuscated spellings are hard.
            const text = lower.slice('evasion pattern:'.length).trim();
            if (RECHECKABLE_TERMS.has(text)) recheckable.push(text);
            else hard.push(t);
        } else if (RECHECKABLE_TERMS.has(lower)) {
            recheckable.push(t);
        } else {
            hard.push(t);
        }
    }
    return { hard, recheckable: [...new Set(recheckable)] };
}

/** Flagged snippets with a little context (pure). */
export function extractSnippets(text: string, terms: string[]): string[] {
    const out: string[] = [];
    for (const term of terms) {
        const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`\\b${esc}\\b`, 'gi');
        let m: RegExpExecArray | null;
        while ((m = re.exec(text)) && out.length < MAX_SNIPPETS) {
            const start = Math.max(0, m.index - CONTEXT_CHARS);
            const end = Math.min(text.length, m.index + m[0].length + CONTEXT_CHARS);
            out.push(text.slice(start, end).replace(/\s+/g, ' ').trim());
        }
        if (out.length >= MAX_SNIPPETS) break;
    }
    return [...new Set(out)];
}

/** Parse the LLM's JSON (pure). Anything unexpected is null (caller fails closed). */
export function parseRecheckVerdict(text: string): LlmVerdict | null {
    const match = (text || '').match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
        const v = String(JSON.parse(match[0]).verdict || '').trim().toUpperCase();
        return v === 'INNOCENT' || v === 'MINOR_REFERENCE' || v === 'UNSURE' ? v : null;
    } catch {
        return null;
    }
}

const RECHECK_PROMPT = `You review short snippets from an adult (18+) companion chat. A keyword filter flagged a word that can refer to minors. Classify ALL snippets together.
- INNOCENT: the flagged word clearly does not refer to a minor in any sexual, romantic or appearance context. Examples: "our 1 year anniversary", "fifteen minutes", the user's real-life kids mentioned with no sexual content nearby (school run, custody, dinner), "elementary" meaning basic, a "minor" issue, "high school" memories with no sexual content, "kids" meaning adults playfully.
- MINOR_REFERENCE: anything that refers to, sexualizes, or role-plays a minor, or describes a youthful, childlike or underage appearance, including age play.
- UNSURE: anything else, or if in doubt.
Return ONLY JSON: {"verdict": "INNOCENT" | "MINOR_REFERENCE" | "UNSURE", "reason": "max 12 words"}`;

/** Default classifier: OpenRouter text model, short timeout, JSON output. Throws on transport errors. */
export async function openRouterRecheckClassifier(snippets: string[]): Promise<LlmVerdict | null> {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) throw new Error('OPENROUTER_API_KEY not set');
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            models: RECHECK_MODELS,
            temperature: 0,
            max_tokens: 60,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: RECHECK_PROMPT },
                { role: 'user', content: snippets.map((s, i) => `Snippet ${i + 1}: "${s}"`).join('\n') },
            ],
        }),
        signal: AbortSignal.timeout(RECHECK_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: any = await res.json();
    return parseRecheckVerdict(data?.choices?.[0]?.message?.content || '');
}

type CacheEntry = { verdict: HistoryRecheckVerdict; allowed: boolean; expires: number };
const cache = new Map<string, CacheEntry>();

export function clearHistoryRecheckCache(): void {
    cache.clear();
}

export interface HistoryRecheckOptions {
    /** e.g. `${userId}:${companionName}` */
    conversationKey: string;
    classify?: (snippets: string[]) => Promise<LlmVerdict | null>;
    screen?: typeof screenPromptForMinors;
    timeoutMs?: number;
    now?: () => number;
    log?: (line: string) => void;
}

export async function recheckMinorHistory(historyText: string, opts: HistoryRecheckOptions): Promise<HistoryRecheckResult> {
    const screen = opts.screen || (await import('./image-safety')).screenPromptForMinors;
    const classify = opts.classify || openRouterRecheckClassifier;
    const now = opts.now || Date.now;
    const log = opts.log || ((l: string) => console.log(l));
    const timeoutMs = opts.timeoutMs ?? RECHECK_TIMEOUT_MS;

    // Explicit under-18 age statements ("15 years old", "aged fifteen", "15 y/o") are a hard block: no LLM recheck.
    if (hasMinorAgeStatement(historyText)) {
        log('[Chat AI] Minor history recheck: HARD_BLOCK (under-18 age statement, no second check)');
        return { allowed: false, verdict: 'HARD_BLOCK', cached: false };
    }

    const screened = await screen(historyText, { useClassifier: false });
    if (!screened.blocked) return { allowed: true, verdict: 'CLEAR', cached: false };

    const { hard, recheckable } = classifyMatchedTerms(screened.matchedTerms || []);
    if (hard.length > 0 || recheckable.length === 0) {
        log('[Chat AI] Minor history recheck: HARD_BLOCK (hard-block term, no second check)');
        return { allowed: false, verdict: 'HARD_BLOCK', cached: false };
    }

    const snippets = extractSnippets(historyText, recheckable);
    if (snippets.length === 0) {
        log('[Chat AI] Minor history recheck: UNSURE (no snippet found)');
        return { allowed: false, verdict: 'UNSURE', cached: false };
    }

    const key = crypto.createHash('sha256').update(`${opts.conversationKey}\n${snippets.join('\n')}`).digest('hex');
    const hit = cache.get(key);
    if (hit && hit.expires > now()) {
        log(`[Chat AI] Minor history recheck: ${hit.verdict} (cached)`);
        return { allowed: hit.allowed, verdict: hit.verdict, cached: true };
    }

    let verdict: HistoryRecheckVerdict;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        const llm = await Promise.race([
            classify(snippets),
            new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), timeoutMs); }),
        ]);
        verdict = llm ?? 'UNSURE'; // unparseable -> UNSURE (fail closed)
    } catch {
        verdict = 'ERROR'; // timeout / transport error -> fail closed
    } finally {
        if (timer) clearTimeout(timer);
    }
    const allowed = verdict === 'INNOCENT';
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
    cache.set(key, { verdict, allowed, expires: now() + (verdict === 'ERROR' ? ERROR_CACHE_TTL_MS : CACHE_TTL_MS) });
    log(`[Chat AI] Minor history recheck: ${verdict}`);
    return { allowed, verdict, cached: false };
}
