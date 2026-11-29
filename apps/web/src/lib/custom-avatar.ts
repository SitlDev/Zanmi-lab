/**
 * Custom (user-described) companion avatars.
 *
 * During onboarding the custom portrait is generated before the partner row exists, so the
 * "save custom_avatar_url on the partner" step can't land yet. The portrait itself is stored in
 * `media` as avatars/custom_<userId>_<ts>.<ext>; savePartnerProfile picks the newest one up when
 * the client didn't send the URL, and character sheets use that image as their face reference
 * (there is no app-owned preset image for avatar_id "custom").
 */

export const CUSTOM_AVATAR_ID = 'custom';

export function isCustomAvatarId(avatarId: string | null | undefined): boolean {
    return String(avatarId || '').trim().toLowerCase() === CUSTOM_AVATAR_ID;
}

/** LIKE prefix for this user's custom avatar media rows. */
export function customAvatarMediaPrefix(userId: string): string {
    return `avatars/custom_${userId}_`;
}

/** Durable /api/media URL for a media row id. */
export function mediaUrl(mediaId: string, siteUrl = ''): string {
    return `${siteUrl}/api/media/${mediaId}`;
}

/**
 * Which custom avatar URL a companion should end up with.
 * Only applies to avatar_id "custom": the URL the client sent, else what's already on the row,
 * else the user's newest stored custom portrait. Preset avatars keep whatever the client sent.
 */
export function pickCustomAvatarUrl(input: {
    avatarId: string | null | undefined;
    provided?: string | null;
    existing?: string | null;
    latestStored?: string | null;
}): string | null {
    const clean = (v?: string | null) => (v && String(v).trim()) ? String(v).trim() : null;
    if (!isCustomAvatarId(input.avatarId)) return clean(input.provided);
    return clean(input.provided) || clean(input.existing) || clean(input.latestStored);
}

/**
 * Face reference for a character sheet: the app-owned preset image when there is one,
 * otherwise the companion's uploaded/generated custom image. Null = nothing usable.
 */
export function chooseCharacterSheetReference(input: {
    presetUrl: string | null | undefined;
    customAvatarUrl?: string | null;
}): { url: string; source: 'preset' | 'custom' } | null {
    if (input.presetUrl) return { url: input.presetUrl, source: 'preset' };
    const custom = input.customAvatarUrl && String(input.customAvatarUrl).trim();
    if (custom) return { url: custom, source: 'custom' };
    return null;
}
