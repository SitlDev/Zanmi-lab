/**
 * Friend reference pool: pre-generated, checked adult "friends" a companion can appear with in photos.
 *
 * Ari: "have a list of character reference images already generated in the database to be used as friends
 * of the avatars. Code will pull from that list to generate the image." 5 men + 5 women per age group
 * (20s, 30s, 40s, 50s, 60s). Each friend has a face close-up and a full-body shot in /public/friend-refs/,
 * and a row in friend_reference_pool (seeded by migration). Which friends belong to which companion is kept in
 * companion_friends, so the same friends come back in later photos.
 *
 * Every image was checked before it was added (Nov 20 2026): one face, the planned gender, reads 25+ and within 10 years
 * of its stated age (vision model); face and full-body shot are the same person; no two friends look alike and none
 * resembles a preset companion avatar (face embeddings, scripts/friend-pool/facecheck.py). Pure functions; no I/O.
 */
import POOL_DATA from './friend-pool-data.json';

export type PoolGender = 'f' | 'm';
export type AgeGroup = '20s' | '30s' | '40s' | '50s' | '60s';
/** Look fields describe what each image actually shows (vision model), not the prompt that made it. */
export type PoolFriend = {
    id: string; gender: PoolGender; age_group: AgeGroup; age: number;
    skin_tone: string; hair: string; facial_hair: string; glasses: string; features: string;
    build: string; top: string; bottom: string;
    face_path: string; body_path: string;
};

export const FRIEND_POOL: PoolFriend[] = POOL_DATA as PoolFriend[];
export const AGE_GROUPS: AgeGroup[] = ['20s', '30s', '40s', '50s', '60s'];

/** Companion age -> pool age group (18-24 companions get 20s friends; the pool has no one under 25). */
export function ageGroupFor(age: number | null | undefined): AgeGroup {
    const a = Number(age);
    if (!Number.isFinite(a) || a < 30) return '20s';
    if (a < 40) return '30s';
    if (a < 50) return '40s';
    if (a < 60) return '50s';
    return '60s';
}

function hash(s: string): number {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
}

export type PickOptions = {
    /** Genders wanted, one per friend (e.g. ['f','m']). */
    genders: PoolGender[];
    companionAge?: number | null;
    /** Friends this companion already has (ids), tried first so the same friends come back. */
    knownIds?: string[];
    /** Ids that must not be used (e.g. already in this photo). */
    excludeIds?: string[];
    /** Stable per companion, so picks don't change between requests. */
    seed: string;
};

/**
 * Picks one pool friend per requested gender: the companion's known friends first, then new ones from the
 * companion's age group, then the neighbouring groups. Never repeats a friend in one photo, and spreads
 * skin tones so a group doesn't look like copies. Returns null for a slot nobody fits.
 */
export function pickPoolFriends(opts: PickOptions): (PoolFriend | null)[] {
    const used = new Set(opts.excludeIds || []);
    const known = (opts.knownIds || []).map(id => FRIEND_POOL.find(f => f.id === id)).filter(Boolean) as PoolFriend[];
    const home = ageGroupFor(opts.companionAge);
    const hi = AGE_GROUPS.indexOf(home);
    const groupOrder = [home, AGE_GROUPS[hi - 1], AGE_GROUPS[hi + 1]].filter(Boolean) as AgeGroup[];
    const usedTone = new Set<string>();
    return opts.genders.map((g, slot) => {
        const k = known.find(f => f.gender === g && !used.has(f.id));
        if (k) { used.add(k.id); usedTone.add(k.skin_tone); return k; }
        for (const grp of groupOrder) {
            const cands = FRIEND_POOL.filter(f => f.gender === g && f.age_group === grp && !used.has(f.id))
                .sort((a, b) => hash(`${opts.seed}|${slot}|${a.id}`) - hash(`${opts.seed}|${slot}|${b.id}`));
            const pick = cands.find(f => !usedTone.has(f.skin_tone)) || cands[0];
            if (pick) { used.add(pick.id); usedTone.add(pick.skin_tone); return pick; }
        }
        return null;
    });
}

/** Text description matching the reference images (what the images show), used in prompts next to the references. */
export function describePoolFriend(f: PoolFriend, opts: { omitClothing?: boolean } = {}): string {
    const who = f.gender === 'f' ? `adult woman, ${f.age}` : `adult man, ${f.age}`;
    const hair = /hair/i.test(f.hair) ? f.hair : `${f.hair} hair`;
    const parts = [who, `${f.skin_tone} skin`, hair];
    if (f.facial_hair && f.facial_hair !== 'none') parts.push(f.facial_hair);
    if (f.glasses && f.glasses !== 'none') parts.push(f.glasses);
    if (f.features) parts.push(f.features);
    parts.push(`${f.build} build`);
    if (!opts.omitClothing) parts.push(`wearing ${f.top}, ${f.bottom}`);
    return parts.join(', ');
}

/** Ari's rule: at least 75% of the people in a photo must have a reference image. */
export function referencesNeeded(peopleInShot: number): number {
    return Math.ceil(peopleInShot * 0.75);
}
export function hasEnoughReferences(withReference: number, peopleInShot: number): boolean {
    return peopleInShot > 0 && withReference >= referencesNeeded(peopleInShot);
}
