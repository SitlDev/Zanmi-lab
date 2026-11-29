/**
 * Face reference for companion photos (IP-Adapter on ModelsLab, PuLID on fal).
 *
 * Companions created before the 25+ policy can still be on an under-25 preset avatar
 * (18-19 / 20s groups, or legacy f1/m1/nb1 ids). Their own character sheet / face close-up
 * was generated from that young preset, and using it as a face reference pulls every
 * generated photo young (explicit photos then fail the 25+ apparent-age check).
 *
 * For those companions we never use the stored face picture or a young preset image.
 * We use the matching 30s avatar instead (#63's adult-avatar-map): a shared character sheet
 * made for that 30s preset when one exists, otherwise the 30s preset image itself.
 * Read-time only: no companion record is written.
 *
 * Companions on 25+ presets, and companions with a custom avatar, keep their current reference.
 */
import { adultAvatarImagePath, adultizeAvatarUrl, isUnder25AvatarId, toAdultFallbackAvatarId } from '@zanmi/core/constants/adult-avatars';

export interface FaceReferencePartner {
    avatar_id?: string | null;
    custom_avatar_url?: string | null;
    face_closeup_url?: string | null;
    avatar_image_url?: string | null;
}

export type FaceReferenceSource = 'own_sheet' | 'shared_sheet' | 'avatar_image' | 'adult_preset' | 'none';

export interface FaceReferenceChoice {
    url: string | null;
    source: FaceReferenceSource;
    /** true when the companion is on an under-25 preset and its stored/young reference was replaced */
    remappedFromUnder25: boolean;
    /** preset id the reference is based on (the 30s id when remapped) */
    effectiveAvatarId: string | null;
}

/** True when the companion uses an under-25 preset and no custom avatar. */
export function isUnder25PresetCompanion(partner: FaceReferencePartner | null | undefined): boolean {
    if (!partner) return false;
    if (partner.custom_avatar_url && String(partner.custom_avatar_url).trim()) return false;
    return isUnder25AvatarId(partner.avatar_id);
}

/**
 * Pure selection logic (unit-tested). `sharedFaceForId` returns a shared, app-generated face
 * close-up for a preset id (or null).
 */
export function chooseFaceReference(
    partner: FaceReferencePartner | null | undefined,
    sharedFaceForId: string | null,
): FaceReferenceChoice {
    const avatarId = (partner?.avatar_id || '').trim() || null;
    if (!partner) return { url: null, source: 'none', remappedFromUnder25: false, effectiveAvatarId: null };

    if (partner.custom_avatar_url && String(partner.custom_avatar_url).trim()) {
        return { url: partner.custom_avatar_url, source: 'own_sheet', remappedFromUnder25: false, effectiveAvatarId: avatarId };
    }

    if (partner.face_closeup_url) return { url: partner.face_closeup_url, source: 'own_sheet', remappedFromUnder25: false, effectiveAvatarId: avatarId };
    if (sharedFaceForId) return { url: sharedFaceForId, source: 'shared_sheet', remappedFromUnder25: false, effectiveAvatarId: avatarId };
    if (partner.avatar_image_url) {
        return { url: adultizeAvatarUrl(partner.avatar_image_url), source: 'avatar_image', remappedFromUnder25: false, effectiveAvatarId: avatarId };
    }
    if (avatarId) {
        return { url: adultAvatarImagePath(avatarId), source: 'adult_preset', remappedFromUnder25: false, effectiveAvatarId: avatarId };
    }
    return { url: null, source: 'none', remappedFromUnder25: false, effectiveAvatarId: avatarId };
}

/** Resolve the face reference, looking up a shared sheet only when needed. */
export async function resolveCompanionFaceReference(partner: FaceReferencePartner | null | undefined): Promise<FaceReferenceChoice> {
    if (!partner) return chooseFaceReference(partner, null);
    const under25 = isUnder25PresetCompanion(partner);
    let shared: string | null = null;
    if (partner.avatar_id && (under25 || !partner.face_closeup_url)) {
        try {
            const { getSharedCharacterSheet } = await import('./shared-character-sheet');
            // getSharedCharacterSheet already looks up by the 30s id for under-25 presets.
            shared = (await getSharedCharacterSheet(partner.avatar_id, partner.custom_avatar_url))?.faceCloseupUrl || null;
        } catch {
            shared = null;
        }
    }
    return chooseFaceReference(partner, shared);
}
