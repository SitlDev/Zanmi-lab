/**
 * Under-25 preset avatars → 30s equivalents.
 *
 * The 18-19 group (anchored at "19 year old") and the 20s group ("24 year old")
 * are no longer shown anywhere. Existing companions may still store those ids
 * (or legacy f1/m1/nb1 ids, which mean the 20s group), so every resolver maps them
 * to a 30s avatar of the same gender, picked by matching the VISUAL_ANCHORS traits
 * (skin/hair/eyes/face/body). The anchor text does not always match the actual
 * image, so the displayed person can look different from the old avatar.
 *
 * The map is static data in adult-avatar-map.json, shared with next.config.mjs,
 * which also rewrites raw /avatars/<under-25 id>.png requests to the 30s file.
 * Stored ids are never rewritten; this is read-time only.
 */
import ADULT_AVATAR_MAP_JSON from './adult-avatar-map.json';

export const ADULT_AVATAR_MAP: Readonly<Record<string, string>> = ADULT_AVATAR_MAP_JSON as Record<string, string>;

const UNDER_25_ID_RE = /^(f|m|nb)_(18_19|20s)_\d+$/;
const LEGACY_ID_RE = /^(f|m|nb)(\d+)$/i;
const AVATAR_PATH_RE = /\/avatars\/((?:f|m|nb)_(?:18_19|20s)_\d+)\.png/g;

/** True for preset ids in the hidden under-25 groups, including legacy f1/m1/nb1 ids. */
export function isUnder25AvatarId(id?: string | null): boolean {
    const v = (id || '').trim();
    return UNDER_25_ID_RE.test(v) || LEGACY_ID_RE.test(v);
}

/** Map an avatar id to the id that should be shown/used. Preserves selected avatars. */
export function toAdultAvatarId(id?: string | null): string {
    let v = (id || '').trim();
    const legacy = v.match(LEGACY_ID_RE);
    if (legacy) return `${legacy[1].toLowerCase()}_20s_${legacy[2]}`;
    return v;
}

/** Map an avatar id to a 30s adult counterpart for face-reference generation anchors when needed. */
export function toAdultFallbackAvatarId(id?: string | null): string {
    let v = (id || '').trim();
    const legacy = v.match(LEGACY_ID_RE);
    if (legacy) v = `${legacy[1].toLowerCase()}_20s_${legacy[2]}`;
    if (ADULT_AVATAR_MAP[v]) return ADULT_AVATAR_MAP[v];
    if (UNDER_25_ID_RE.test(v)) return `${v.split('_')[0]}_30s_1`;
    return v;
}

/** Public path of the image to display for a preset avatar id. */
export function adultAvatarImagePath(id: string): string {
    return `/avatars/${toAdultAvatarId(id)}.png`;
}

/** Keeps original avatar URL to preserve selected visual identity. */
export function adultizeAvatarUrl<T extends string | null | undefined>(url: T): T {
    return url;
}
