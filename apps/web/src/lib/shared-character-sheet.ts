import { sql } from '@/lib/db';
import { getAvatarImageUrl } from '@zanmi/core/constants/avatar-visuals';
import { toAdultAvatarId } from '@zanmi/core/constants/adult-avatars';

/**
 * Shared character sheets for built-in avatars.
 *
 * Character sheets are generated from the app-owned preset image, so a sheet made
 * for one companion is valid for every companion on the same built-in avatar_id.
 * When a companion has no sheet of its own, reuse one from any companion on the
 * same preset. Read-time only: nothing is written, no images are generated.
 *
 * Never shared for: avatar_id 'custom', unknown/non-preset ids, or companions with a
 * user-uploaded avatar (custom_avatar_url). Source rows must also have no
 * custom_avatar_url and a character_sheet_generated_at (i.e. app-generated sheet),
 * so user photos are never used.
 */

export interface SharedSheet {
    faceCloseupUrl: string;
    characterSheetUrl: string | null;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const MISS_TTL_MS = 2 * 60 * 1000;
const cache = new Map<string, { value: SharedSheet | null; expires: number }>();

export function isSharableBuiltInAvatar(avatarId: string | null | undefined, customAvatarUrl?: string | null): boolean {
    const id = (avatarId || '').trim();
    if (!id || id.toLowerCase() === 'custom') return false;
    if (customAvatarUrl && String(customAvatarUrl).trim()) return false;
    return getAvatarImageUrl(id) !== null; // only known presets
}

export async function getSharedCharacterSheet(
    avatarId: string | null | undefined,
    customAvatarUrl?: string | null
): Promise<SharedSheet | null> {
    if (!isSharableBuiltInAvatar(avatarId, customAvatarUrl)) return null;
    // Under-25 presets share the sheet of their 30s equivalent (never a sheet made from an under-25 image).
    const id = toAdultAvatarId((avatarId as string).trim());

    const hit = cache.get(id);
    if (hit && hit.expires > Date.now()) return hit.value;

    let value: SharedSheet | null = null;
    try {
        const rows = await sql`
            SELECT face_closeup_url, character_sheet_url
            FROM public.partners
            WHERE avatar_id = ${id}
              AND face_closeup_url IS NOT NULL
              AND face_closeup_url != ''
              AND character_sheet_generated_at IS NOT NULL
              AND (custom_avatar_url IS NULL OR custom_avatar_url = '')
            ORDER BY character_sheet_generated_at DESC
            LIMIT 1
        `;
        if (rows[0]?.face_closeup_url) {
            value = {
                faceCloseupUrl: rows[0].face_closeup_url,
                characterSheetUrl: rows[0].character_sheet_url || null,
            };
        }
    } catch (err: any) {
        console.warn('[SharedSheet] lookup failed:', err?.message);
        return null; // don't cache errors
    }
    cache.set(id, { value, expires: Date.now() + (value ? CACHE_TTL_MS : MISS_TTL_MS) });
    return value;
}
