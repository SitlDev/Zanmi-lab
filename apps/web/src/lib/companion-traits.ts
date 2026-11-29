/**
 * The Settings appearance/personality pickers store their choices in partners.custom_traits as
 * "voice:x;hair:y;eyes:z;body:...;wardrobe:...;trope:...;petName:...".
 *
 * Before this helper, the pickers always started from hard-coded defaults (Raven Black Wavy, Emerald Green...)
 * and saved the whole string, so every save reset the user's real choices. Parse what is saved, start from it,
 * and merge changes over it so untouched keys and any free text survive.
 */
export const TRAIT_KEYS = ['voice', 'hair', 'eyes', 'body', 'wardrobe', 'trope', 'petName'] as const;
export type TraitKey = typeof TRAIT_KEYS[number];
export type TraitMap = Partial<Record<TraitKey, string>>;

const KEY_SET = new Set<string>(TRAIT_KEYS);

/** True when the text is (mostly) a picker string rather than free-form prose. */
export function isTraitString(raw: unknown): boolean {
    if (typeof raw !== 'string' || !raw.trim()) return false;
    const parts = raw.split(';').map(p => p.trim()).filter(Boolean);
    return parts.length > 0 && parts.every(p => {
        const i = p.indexOf(':');
        return i > 0 && KEY_SET.has(p.slice(0, i).trim());
    });
}

export function parseCustomTraits(raw: unknown): TraitMap {
    const out: TraitMap = {};
    if (!isTraitString(raw)) return out;
    for (const part of String(raw).split(';')) {
        const i = part.indexOf(':');
        if (i <= 0) continue;
        const key = part.slice(0, i).trim();
        const value = part.slice(i + 1).trim();
        if (KEY_SET.has(key) && value) out[key as TraitKey] = value;
    }
    return out;
}

/** Merge picker changes over what is saved. Free-text custom_traits (not a picker string) is never replaced. */
export function mergeCustomTraits(existing: unknown, changes: TraitMap): string | null {
    if (typeof existing === 'string' && existing.trim() && !isTraitString(existing)) return null;
    const merged: TraitMap = { ...parseCustomTraits(existing) };
    for (const k of TRAIT_KEYS) {
        const v = changes[k];
        if (typeof v === 'string' && v.trim()) merged[k] = v.trim();
    }
    return TRAIT_KEYS.filter(k => merged[k]).map(k => `${k}:${merged[k]}`).join(';');
}
