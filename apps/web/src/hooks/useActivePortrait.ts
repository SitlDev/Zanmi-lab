import { useMemo } from 'react';
import { useRelationshipStore } from './useRelationshipStore';
import { useOnboardingStore } from './useOnboardingStore';
import { useUserStore } from './useUserStore';
import { getPortraitById } from '@zanmi/core/types/portrait';
import { adultAvatarImagePath, adultizeAvatarUrl } from '@zanmi/core/constants/adult-avatars';

export function useActivePortrait() {
    const { data } = useOnboardingStore();
    const { avatarId, avatarGender, partnerAge, customAvatarUrl } = useRelationshipStore();
    const { metadata } = useUserStore();

    const portrait = useMemo(() => {
        const dAny = data as any;
        const uploadedUrl = customAvatarUrl || (metadata as any)?.companion_avatar || dAny?.customAvatarUrl || dAny?.partnerSelfieUrl;
        const rawAvatarId = avatarId || dAny?.avatarId || 'f_30s_1';
        
        let presetUrl = '';
        if (rawAvatarId.startsWith('http://') || rawAvatarId.startsWith('https://') || rawAvatarId.startsWith('/')) {
            presetUrl = adultizeAvatarUrl(rawAvatarId);
        } else {
            presetUrl = adultAvatarImagePath(rawAvatarId);
        }

        const basePortrait = dAny?.partnerPortrait || (rawAvatarId ? getPortraitById(rawAvatarId, avatarGender || 'f', partnerAge || 24) : null) || {
            id: rawAvatarId,
            gender: avatarGender || 'f',
            skin: 'medium',
            hair: 'natural',
            hairStyle: 'varied',
            features: 'classic',
            imageUrl: presetUrl
        };
        
        const effectiveImageUrl = uploadedUrl || basePortrait.imageUrl || presetUrl;

        return {
            ...basePortrait,
            imageUrl: effectiveImageUrl
        };
    }, [data, avatarId, avatarGender, partnerAge, customAvatarUrl, metadata]);

    return portrait;
}
