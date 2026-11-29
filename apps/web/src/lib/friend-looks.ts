/**
 * Distinct looks for friends in group photos.
 *
 * Ari: "Image of companion and friends show the companion replicated several times. Ensure there are
 * options for friends of all genders and look when necessary in normal photos."
 * Friends the companion never described used to be "adult woman in her 20s" x N — the model filled
 * them with the companion's face. Each undescribed friend now gets her/his/their own gender and look
 * (skin tone, hair, build, outfit, one feature), picked deterministically from a seed so a photo can
 * be reproduced, and always different from the other friends in the same shot.
 * Friends are always adults. Pure functions: no I/O.
 */

export type LookGender = 'f' | 'm' | 'nb';

const SKIN = ['fair skin with freckles', 'light olive skin', 'warm tan skin', 'deep brown skin', 'rich dark skin', 'golden beige skin', 'pale porcelain skin', 'medium brown skin', 'bronze skin'];
const HAIR_F = ['short platinum blonde bob', 'curly red hair', 'long straight jet-black hair', 'box braids', 'honey-blonde ponytail', 'natural coily afro', 'chin-length auburn waves', 'sleek dark high bun', 'pixie cut', 'shoulder-length chestnut curls'];
const HAIR_M = ['short fade haircut', 'messy sandy-blond hair', 'black curly hair', 'buzz cut', 'shoulder-length dark hair tied back', 'neat side-parted brown hair', 'short locs', 'shaved head', 'wavy auburn hair', 'tousled black hair'];
const HAIR_NB = ['short dyed lilac hair', 'asymmetric undercut', 'curly mullet', 'buzzed bleached hair', 'chin-length black bob', 'short teal-tipped curls'];
const BUILD = ['tall and lanky', 'petite', 'athletic build', 'broad-shouldered', 'curvy', 'average build', 'stocky build'];
const OUTFIT_F = ['denim jacket over a white tee', 'floral sundress', 'black turtleneck and gold hoops', 'oversized cream sweater', 'striped shirt and wide-leg jeans', 'leather jacket and band tee', 'green slip dress', 'cropped cardigan and mom jeans'];
const OUTFIT_M = ['grey hoodie', 'olive bomber jacket', 'flannel shirt', 'crisp white button-down', 'navy crewneck sweater', 'black denim jacket', 'graphic tee and cap', 'linen shirt'];
const OUTFIT_NB = ['oversized blazer and tee', 'patterned button-up', 'utility jumpsuit', 'cropped hoodie and cargo pants', 'mesh top under an open shirt'];
const FEATURE_F = ['round glasses', 'nose ring', 'dimples', 'bold red lipstick', 'small tattoos on the forearm', 'big laugh'];
const FEATURE_M = ['trimmed beard', 'clean-shaven', 'thick stubble', 'glasses', 'mustache', 'ear piercing'];
const FEATURE_NB = ['septum piercing', 'round glasses', 'freckles', 'painted nails', 'small tattoos'];
// No "early 20s": the output scan read one friend as 18. Mid-20s and up.
const DECADES = ['mid 20s', 'late 20s', 'early 30s', 'mid 30s', 'late 30s'];

function hash(s: string): number {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
}

/** Picks from `list` at a seed-driven index, skipping values already used in this shot. */
function pick(list: string[], seed: number, used: Set<string>): string {
    for (let k = 0; k < list.length; k++) {
        const v = list[(seed + k * 7) % list.length];
        if (!used.has(v)) { used.add(v); return v; }
    }
    return list[seed % list.length];
}

/**
 * Genders for N friends.
 * f / m / nb: everyone that gender. mixed: alternate, starting with the gender the companion is not.
 * same: the companion's gender (nb companion -> mixed men and women).
 */
export function assignFriendGenders(n: number, groupGender: 'f' | 'm' | 'nb' | 'mixed' | 'same', companionGender: 'f' | 'm' | 'nb'): LookGender[] {
    const g = groupGender === 'same' ? (companionGender === 'nb' ? 'mixed' : companionGender) : groupGender;
    if (g !== 'mixed') return Array.from({ length: n }, () => g);
    const first: LookGender = companionGender === 'm' ? 'f' : 'm';
    const second: LookGender = first === 'm' ? 'f' : 'm';
    return Array.from({ length: n }, (_, i) => (i % 2 === 0 ? first : second));
}

/**
 * One description per friend, all different from each other: "adult man in his late 20s, deep brown
 * skin, short fade haircut, athletic build, trimmed beard, wearing an olive bomber jacket".
 * `avoid` = words from the companion's look (e.g. her hair) that friends should not share.
 */
export function friendLooks(genders: LookGender[], seed: string, opts: { omitClothing?: boolean; avoid?: string; minDecadeIndex?: number } = {}): string[] {
    const usedSkin = new Set<string>(), usedHair = new Set<string>(), usedBuild = new Set<string>(), usedOutfit = new Set<string>(), usedFeature = new Set<string>();
    const avoid = (opts.avoid || '').toLowerCase();
    const notLikeCompanion = (list: string[]) => {
        const kept = list.filter(v => !v.split(/\s+/).some(w => w.length > 3 && /hair|curl|wav|bob|braid|blond|black|brown|red|auburn|chestnut|espresso/.test(w) && avoid.includes(w)));
        return kept.length >= 3 ? kept : list;
    };
    const base = hash(seed || 'friends');
    return genders.map((g, i) => {
        const s = (base + i * 2654435761) >>> 0;
        const decade = DECADES[Math.max(opts.minDecadeIndex ?? 0, s % DECADES.length)];
        const who = g === 'm' ? `adult man in his ${decade}` : g === 'f' ? `adult woman in her ${decade}` : `adult nonbinary person in their ${decade}, androgynous style`;
        const hairList = notLikeCompanion(g === 'm' ? HAIR_M : g === 'f' ? HAIR_F : HAIR_NB);
        const parts = [
            who,
            pick(SKIN, s >>> 3, usedSkin),
            pick(hairList, s >>> 5, usedHair),
            pick(BUILD, s >>> 7, usedBuild),
            pick(g === 'm' ? FEATURE_M : g === 'f' ? FEATURE_F : FEATURE_NB, s >>> 9, usedFeature),
        ];
        if (!opts.omitClothing) parts.push(`wearing ${pick(g === 'm' ? OUTFIT_M : g === 'f' ? OUTFIT_F : OUTFIT_NB, s >>> 11, usedOutfit)}`);
        return parts.join(', ');
    });
}
