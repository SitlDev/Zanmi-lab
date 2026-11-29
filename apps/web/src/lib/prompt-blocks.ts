/**
 * Loads prompt block overrides from Postgres (prompt_blocks) with a short cache,
 * falling back to the defaults in prompt-blocks-defaults.ts.
 */
import { sql } from '@/lib/db';
import {
    assemblePromptBlocks,
    DEFAULT_PROMPT_BLOCKS,
    fillPlaceholders,
    PromptBlockKey,
    selectPromptBlockKeys,
    TurnSignals,
} from '@/lib/prompt-blocks-defaults';

export { selectPromptBlockKeys, fillPlaceholders };
export type { PromptBlockKey, TurnSignals };

const CACHE_MS = 60_000;
let cache: { at: number; overrides: Record<string, string> } | null = null;

export async function loadPromptBlockOverrides(): Promise<Record<string, string>> {
    if (cache && Date.now() - cache.at < CACHE_MS) return cache.overrides;
    try {
        const rows = await sql`SELECT key, content FROM prompt_blocks WHERE enabled = TRUE`;
        const overrides: Record<string, string> = {};
        for (const r of rows as any[]) {
            if (typeof r.content === 'string' && r.content.trim()) overrides[r.key] = r.content;
        }
        cache = { at: Date.now(), overrides };
        return overrides;
    } catch (err: any) {
        // Table missing or DB hiccup: run on defaults rather than break chat.
        console.warn('[Prompt Blocks] Using defaults:', err?.message);
        return cache?.overrides || {};
    }
}

export function clearPromptBlockCache() {
    cache = null;
}

/** The instruction text for this turn: only the blocks the turn needs. */
export async function buildTurnInstructions(signals: TurnSignals): Promise<{ text: string; keys: PromptBlockKey[] }> {
    const keys = selectPromptBlockKeys(signals);
    const overrides = await loadPromptBlockOverrides();
    return { text: assemblePromptBlocks(keys, overrides), keys };
}

/** One block's text (override or default) with {{placeholders}} filled. */
export async function getPromptBlock(key: PromptBlockKey, vars: Record<string, string> = {}): Promise<string> {
    const overrides = await loadPromptBlockOverrides();
    return fillPlaceholders(overrides[key] ?? DEFAULT_PROMPT_BLOCKS[key], vars);
}
