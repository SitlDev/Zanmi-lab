/**
 * Character card import = create a NEW companion. It must never change the companion a user already has.
 *
 * Zanmi holds one companion per account today: every read is `partners WHERE user_id = ... LIMIT 1` and the
 * lorebook (partner_lore) is keyed by user only. So the companion limit is 1 on every plan. When a user is at
 * the limit, the import is refused with a clear message instead of overwriting anything.
 */
import { MIN_COMPANION_AGE, MAX_COMPANION_AGE } from './age-policy';

/** Companions an account may have, per plan. Raise these only once multiple companions are supported. */
export const COMPANION_LIMITS: Record<string, number> = { signal: 1, soulmate: 1 };

export function companionLimitForPlan(planId?: string | null): number {
    return COMPANION_LIMITS[planId || 'signal'] ?? 1;
}

export function companionLimitMessage(currentName: string | null | undefined, limit: number): string {
    const who = currentName ? currentName : 'your current companion';
    return `Your plan includes ${limit} companion${limit === 1 ? '' : 's'}, and ${who} already fills ${limit === 1 ? 'it' : 'them'}. `
        + `Zanmi can't hold another companion yet, so this card wasn't imported. Nothing about ${who} was changed.`;
}

export interface CardLoreEntry { key: string; value: string }
export interface ParsedCard {
    name: string;
    lifeStory: string;
    familyHistory: string;
    scenario: string;
    firstMessage: string;
    age: number;
    lore: CardLoreEntry[];
}

function clean(v: unknown, max: number): string {
    return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

/** Lore from world_info / entries / V2 character_book, in either object or array form. */
export function cardLoreEntries(json: any): CardLoreEntry[] {
    const data = json?.data || json;
    const src = json?.world_info || json?.entries || data?.character_book;
    if (!src) return [];
    const list = src.entries ?? src;
    return Object.values(list || {})
        .map((st: any) => {
            const k = st?.key ?? st?.keys; // world_info uses key, V2 character_book uses keys
            return {
                key: (Array.isArray(k) ? k.join(', ') : String(k || '')).trim(),
                value: String(st?.content || st?.comment || '').trim(),
            };
        })
        .filter((e) => e.key && e.value);
}

/** Validate and map a SillyTavern V1/V2 card. Throws on an unusable card. */
export function parseCharacterCard(json: any): ParsedCard {
    const data = json?.data || json; // V2 data is nested in .data
    if (!data || typeof data !== 'object' || (!data.name && !data.description)) {
        throw new Error('Invalid SillyTavern format.');
    }
    const ageFromCard = Number(data?.extensions?.age ?? data?.age);
    const age = Number.isFinite(ageFromCard) && ageFromCard >= MIN_COMPANION_AGE && ageFromCard <= MAX_COMPANION_AGE
        ? Math.round(ageFromCard)
        : 30;
    return {
        name: clean(data.name, 80) || 'Imported Soul',
        lifeStory: clean(data.description, 20000),
        familyHistory: clean(data.personality, 20000),
        scenario: clean(data.scenario, 20000) || 'Imported from SillyTavern.',
        firstMessage: clean(data.first_mes, 4000),
        age,
        lore: cardLoreEntries(json),
    };
}
