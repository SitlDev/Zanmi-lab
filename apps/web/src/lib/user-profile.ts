import { sql, updateTable } from '@/lib/db';

export interface UserProfileData {
    name?: string;
    bio?: string;
    gender?: string;
    user_hobbies?: string;
    user_lifestyle?: string;
    user_education?: string;
    user_spirituality?: string;
    user_sexual_experience?: string;
    selfie_image?: string | null;
    canonical_reference_url?: string | null;
    user_hair?: string;
    user_is_bald?: boolean;
    user_facial_hair?: string;
    user_has_mustache?: boolean;
    user_skin_tone?: string;
    user_build?: string;
}

export async function executeUserProfileUpdate(userId: string, profile: UserProfileData) {
    if (!userId) {
        return { success: false, error: "Unauthorized: User ID required." };
    }

    try {
        if (profile.selfie_image) {
            const { validateDataUriReferenceImage, inspectReferenceImageBuffer } = await import('@/lib/reference-image');
            const meta = validateDataUriReferenceImage(profile.selfie_image);
            if (!meta.ok) return { success: false, error: meta.message };
            if (profile.selfie_image.startsWith('data:')) {
                const raw = profile.selfie_image.split(',')[1] || '';
                const buf = Buffer.from(raw, 'base64');
                const inspected = await inspectReferenceImageBuffer(buf);
                if (!inspected.ok) return { success: false, error: inspected.message };
            }
        }
        // Strict whitelist of direct columns existing on the users table.
        // Any properties not in this set belong in users.metadata, preventing
        // PostgreSQL column errors like 'column canonical_reference_url does not exist'.
        const ALLOWED_USER_COLUMNS = new Set([
            'name',
            'bio',
            'gender',
            'user_hobbies',
            'user_lifestyle',
            'user_education',
            'user_spirituality',
            'user_sexual_experience',
            'avatar_url',
            'timezone'
        ]);

        const cleanProfile: any = {};
        for (const [k, v] of Object.entries(profile)) {
            if (v !== undefined && ALLOWED_USER_COLUMNS.has(k)) {
                cleanProfile[k] = v;
            }
        }

        const hasTraitUpdates = profile.user_hair !== undefined || 
            profile.user_is_bald !== undefined ||
            profile.user_facial_hair !== undefined || 
            profile.user_has_mustache !== undefined ||
            profile.user_skin_tone !== undefined || 
            profile.user_build !== undefined;

        const hasMetadataUpdates = profile.selfie_image !== undefined || 
            profile.canonical_reference_url !== undefined ||
            hasTraitUpdates;

        let currentMetadata: any = {};
        if (hasMetadataUpdates) {
            const userRow = await sql`SELECT metadata FROM users WHERE id = ${userId} LIMIT 1`;
            const rawMeta = userRow[0]?.metadata;
            currentMetadata = typeof rawMeta === 'string' ? JSON.parse(rawMeta || '{}') : (rawMeta || {});
            
            // Only update reference avatar if explicitly provided with a non-empty URL; NEVER wipe it out if omitted or null
            if (profile.canonical_reference_url) {
                currentMetadata.canonical_user_avatar = profile.canonical_reference_url;
                currentMetadata.user_reference_avatar_url = profile.canonical_reference_url;
            }

            if (profile.selfie_image) {
                currentMetadata.selfie_image = profile.selfie_image;
                currentMetadata.user_portrait = profile.selfie_image;
                currentMetadata.canonical_user_avatar = profile.selfie_image;
                currentMetadata.user_reference_avatar_url = profile.selfie_image;
                cleanProfile.avatar_url = profile.selfie_image;
            }

            if (profile.user_hair !== undefined) currentMetadata.user_hair = profile.user_hair;
            if (profile.user_is_bald !== undefined) currentMetadata.user_is_bald = profile.user_is_bald;
            if (profile.user_facial_hair !== undefined) currentMetadata.user_facial_hair = profile.user_facial_hair;
            if (profile.user_has_mustache !== undefined) currentMetadata.user_has_mustache = profile.user_has_mustache;
            if (profile.user_skin_tone !== undefined) currentMetadata.user_skin_tone = profile.user_skin_tone;
            if (profile.user_build !== undefined) currentMetadata.user_build = profile.user_build;

            cleanProfile.metadata = currentMetadata;
        }

        if (Object.keys(cleanProfile).length > 0) {
            await updateTable('users', { id: userId }, cleanProfile);
        }

        if (profile.selfie_image) {
            const selfieUrl = profile.selfie_image;
            import('@/actions/chat').then(m => {
                m.processAndSaveUserSelfie(userId, selfieUrl).catch(err => {
                    console.error("[UpdateUserProfile] Background selfie processing error:", err);
                });
            }).catch(e => console.error("[UpdateUserProfile] Could not import chat action for selfie processing:", e));
        } else if (profile.canonical_reference_url && !profile.canonical_reference_url.includes('_canonical_')) {
            // User provided or updated canonical reference URL (raw upload, not already an established studio canonical portrait)
            const refUrl = profile.canonical_reference_url;
            import('@/actions/chat').then(m => {
                m.generateCanonicalUserReferenceAvatar(
                    userId,
                    refUrl,
                    {
                        hair: currentMetadata.user_hair,
                        is_bald: currentMetadata.user_is_bald,
                        facial_hair: currentMetadata.user_facial_hair,
                        has_mustache: currentMetadata.user_has_mustache,
                        skin_tone: currentMetadata.user_skin_tone,
                        ethnicity: currentMetadata.user_ethnicity,
                        build: currentMetadata.user_build,
                        eyes: currentMetadata.user_eyes,
                        approximate_age: currentMetadata.user_age
                    },
                    profile.gender || currentMetadata.gender,
                    currentMetadata.user_age
                ).catch(err => {
                    console.error("[UpdateUserProfile] Background canonical reference avatar generation error:", err);
                });
            }).catch(e => console.error("[UpdateUserProfile] Could not import chat action for avatar generation:", e));
        } else if (hasTraitUpdates) {
            // User updated physical features (hair, baldness, mustache, skin tone, build).
            // If they have an existing selfie, automatically regenerate the reference avatar to match the new features!
            const existingSelfie = currentMetadata.selfie_image || currentMetadata.user_portrait || currentMetadata.canonical_user_avatar || currentMetadata.user_reference_avatar_url || (cleanProfile.avatar_url && !cleanProfile.avatar_url.includes('default') ? cleanProfile.avatar_url : null);
            if (existingSelfie) {
                import('@/actions/chat').then(m => {
                    m.generateCanonicalUserReferenceAvatar(
                        userId,
                        existingSelfie,
                        {
                            hair: currentMetadata.user_hair,
                            is_bald: currentMetadata.user_is_bald,
                            facial_hair: currentMetadata.user_facial_hair,
                            has_mustache: currentMetadata.user_has_mustache,
                            skin_tone: currentMetadata.user_skin_tone,
                            ethnicity: currentMetadata.user_ethnicity,
                            build: currentMetadata.user_build,
                            eyes: currentMetadata.user_eyes,
                            approximate_age: currentMetadata.user_age
                        },
                        profile.gender || currentMetadata.gender,
                        currentMetadata.user_age
                    ).catch(err => {
                        console.error("[UpdateUserProfile] Background reference avatar regeneration error:", err);
                    });
                }).catch(e => console.error("[UpdateUserProfile] Could not import chat action for avatar regeneration:", e));
            }
        }

        return { 
            success: true, 
            canonical_reference_url: currentMetadata.canonical_user_avatar || currentMetadata.user_reference_avatar_url || null,
            metadata: currentMetadata 
        };
    } catch (err: any) {
        console.error("[executeUserProfileUpdate] Error updating profile:", err);
        return { success: false, error: err.message || "Failed to update profile." };
    }
}
