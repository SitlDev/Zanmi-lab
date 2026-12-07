"use server";

import { headers } from 'next/headers';

import { sql, upsertTable, updateTable } from '@/lib/db';
import { upsertRelationshipState, resolveCompanionIdForWrite, withCompanionId, companionScope, activePartnerIdSql, updateActivePartner } from '@/lib/active-companion';
import { revalidatePath } from 'next/cache';
import { RELATIONSHIP_PHASES } from '@zanmi/core/constants';
import { getAuthUser } from '@/lib/session';
import { stripe } from '@/lib/stripe';

export async function syncRelationshipState(state: {
    health: number;
    phaseId: number;
    mood: string;
    isDisagreement: boolean;
    disagreementTrigger?: string;
    timezone?: string;
    residence?: string;
    metadata?: Record<string, any>;
}) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized: Presence not detected." };

    try {
        const payload: any = {
            user_id: user.id,
            health_score: state.health,
            phase_id: state.phaseId,
            disagreement_active: state.isDisagreement,
            disagreement_trigger: state.disagreementTrigger,
            last_active: new Date().toISOString()
        };
        
        if (state.metadata) {
            payload.metadata = JSON.stringify(state.metadata);
        }

        await upsertRelationshipState(user.id, payload);

        if (state.timezone) {
            await updateTable('users', { id: user.id }, { timezone: state.timezone });
        }

        if (state.residence) {
            try {
                await sql`ALTER TABLE partners ADD COLUMN IF NOT EXISTS voice_id text`;
                const partnerRows = await sql`SELECT id, name, age, avatar_gender, temperament, style, voice_id FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;
                if (partnerRows.length > 0) {
                    const p = partnerRows[0];
                    const rawG = (p.avatar_gender || '').toLowerCase();
                    const g: 'f'|'m'|'nb' = (rawG === 'm' || rawG === 'male' || rawG.startsWith('m')) ? 'm' : (rawG === 'nb' || rawG === 'nonbinary' || rawG.startsWith('n')) ? 'nb' : 'f';
                    const { getVoiceIdForRegion } = await import('@/actions/voice');
                    const resolvedVoice = await getVoiceIdForRegion(g, state.residence, p.age);
                    await updateActivePartner(user.id, { residence: state.residence, voice_id: resolvedVoice });
                } else {
                    await updateActivePartner(user.id, { residence: state.residence });
                }
            } catch {
                await updateActivePartner(user.id, { residence: state.residence });
            }
        }

        return { success: true };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}

export async function saveChatMessage(message: {
    role: 'user' | 'assistant';
    content: string;
    metadata?: any;
    cost_cents?: number;
}) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        const partners = await sql`SELECT id FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;
        if (partners.length === 0) return { success: false, error: "No partner found" };
        const partner = partners[0];

        const result = await sql`
            INSERT INTO messages (user_id, partner_id, role, content, metadata, cost_cents)
            VALUES (${user.id}, ${partner.id}, ${message.role}, ${message.content}, ${message.metadata ? JSON.stringify(message.metadata) : null}, ${message.cost_cents || 0})
            RETURNING id
        `;

        if (message.role === 'assistant') {
            // Fold messages that left the verbatim window into the running summary (lib/conversation-memory).
            const { scheduleConversationMemoryUpdate } = await import('@/lib/conversation-memory');
            scheduleConversationMemoryUpdate(user.id, partner.id);
        }

        if (message.role === 'user') {
            Promise.resolve().then(async () => {
                try {
                    const { updateUserSpokenLanguage } = await import('@/lib/language-detector');
                    await updateUserSpokenLanguage(user.id, message.content);
                } catch (langErr) {
                    console.error('[Language Detection Trigger Error]:', langErr);
                }

                try {
                    const countRes = await sql`SELECT COUNT(id) as c FROM messages WHERE user_id = ${user.id} AND ${companionScope(user.id)} AND role = 'user'`;
                    const count = parseInt(countRes[0].c, 10);
                    if (count > 0 && count % 20 === 0) {
                        const { generateMemoirSegment, saveMemoir } = await import('./memoir');
                        
                        const partnerRes = await sql`SELECT name FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;
                        const userRes = await sql`SELECT name FROM users WHERE id = ${user.id} LIMIT 1`;
                        const stateRes = await sql`SELECT phase_id FROM relationship_state WHERE user_id = ${user.id} AND ${companionScope(user.id)} LIMIT 1`;
                        const memoriesRes = await sql`SELECT question as topic, answer as detail FROM discovery WHERE user_id = ${user.id} AND ${companionScope(user.id)} ORDER BY (metadata->>'pinned')::boolean IS TRUE DESC, created_at DESC LIMIT 5`;
                        const milestonesRes = await sql`SELECT title, description FROM partner_milestones WHERE user_id = ${user.id} AND ${companionScope(user.id)} ORDER BY created_at DESC LIMIT 3`;

                        const partnerName = partnerRes[0]?.name || 'Partner';
                        const userName = userRes[0]?.name || 'User';
                        const phaseId = stateRes[0]?.phase_id || 1;
                        
                        const genRes = await generateMemoirSegment({
                            partnerName,
                            userName,
                            phaseId,
                            memories: memoriesRes,
                            milestones: milestonesRes
                        });
                        
                        if (genRes.success && genRes.content) {
                            const title = `Chapter ${Math.floor(count / 20)}: The Echoes`;
                            await saveMemoir(title, genRes.content);
                        }
                    }
                } catch (e) {
                    console.error("Memoir auto-generation error:", e);
                }
            });
        }

        return { success: true, id: result[0].id };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}

export async function updateChatMessageMetadata(messageId: string, metadata: any) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        // Only the message's owner may change it.
        const rows = await sql`SELECT metadata FROM messages WHERE id = ${messageId} AND user_id = ${user.id} LIMIT 1`;
        if (rows.length === 0) return { success: false, error: "Not found" };
        const currentRaw = rows[0]?.metadata || {};
        const { normalizeMessageMetadata } = await import('@/lib/utils/metadata');
        const normalizedCurrent = normalizeMessageMetadata(currentRaw);
        const merged = { ...normalizedCurrent, ...metadata };

        await sql`
            UPDATE messages 
            SET metadata = ${JSON.stringify(merged)}::jsonb 
            WHERE id = ${messageId} AND user_id = ${user.id}
        `;
        return { success: true };
    } catch (err: any) {
        console.error("updateChatMessageMetadata error:", err);
        return { success: false, error: err.message };
    }
}

export async function savePartnerMemory(memory: {
    topic: string;
    detail: string;
    isHighIntimacy: boolean;
}) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        await sql`
            INSERT INTO discovery (user_id, question, answer, metadata, partner_id)
            VALUES (${user.id}, ${memory.topic}, ${memory.detail}, ${JSON.stringify({ is_high_intimacy: memory.isHighIntimacy })}, ${await resolveCompanionIdForWrite(user.id)})
        `;
        return { success: true };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}

export async function manifestPartner(partnerData: {
    name: string;
    age: number;
    avatarId: string;
    avatarGender?: string;
    temperament: string;
    humor: string;
    communication: string;
    loveLanguage: string;
    culture: string;
    style: string;
    customTraits?: string;
    familySetup?: string;
    innerWorld?: string;
    fears?: string;
    aspirations?: string;
    lifeStory?: string;
    familyHistory?: string;
    career?: string;
    goal?: string;
    hobbies?: string;
    spirituality?: string;
    politics?: string;
    lifestyle?: string;
    familyDynamic?: string;
    sexualExperience?: string;
    secretWound?: string;
    education?: string;
    relationshipStatus?: string;
    userName?: string;
    userBio?: string;
    userGender?: string;
    timezone?: string;
    residence?: string;
    userSelfieUrl?: string;
    customAvatarUrl?: string;
    /** Create a new companion only; never update an existing one (character card import). */
    createOnly?: boolean;
}) {
    try {
        const user = await getAuthUser();
        if (!user) return { success: false, error: "Unauthorized: Presence not detected or session expired. Please sign in again." };

        // createOnly: refuse before any side effect (user profile, selfie jobs) if a companion already exists.
        if (partnerData.createOnly) {
            // Multi-companion: createOnly adds a NEW companion when the plan has room; it never edits one.
            const { companionLimitForUser } = await import('@/actions/companions');
            const { limit, count } = await companionLimitForUser(user.id);
            if (count >= limit) {
                return { success: false, code: 'companion_limit', error: `Your plan includes ${limit} companion${limit === 1 ? '' : 's'} and you have ${count}.` };
            }
        }

        const { resolveGender } = await import('@/lib/gender');
        const rawAvatarGender = (
            partnerData.avatarGender || 
            (partnerData as any).partnerGender || 
            (partnerData as any).gender || 
            (partnerData as any).avatar_gender || 
            ''
        );
        // Companions must be 25+ (server-side; the onboarding picker also starts at 25).
        const { MIN_COMPANION_AGE, isValidCompanionAge } = await import('@/lib/age-policy');
        if (!isValidCompanionAge(partnerData.age)) {
            return { success: false, error: `Your companion must be at least ${MIN_COMPANION_AGE} years old. Please choose an age of ${MIN_COMPANION_AGE} or older.` };
        }

        const avatarGender = resolveGender(rawAvatarGender, partnerData.avatarId);
        const defaultAvatarForGender = avatarGender === 'm' ? 'm_30s_1' : avatarGender === 'nb' ? 'nb_30s_1' : 'f_30s_1';
        let sanitizedAvatarId = partnerData.avatarId || defaultAvatarForGender;
        if (avatarGender === 'm' && (sanitizedAvatarId === 'f1' || sanitizedAvatarId.startsWith('f_') || sanitizedAvatarId === 'f')) {
            sanitizedAvatarId = 'm_30s_1';
        } else if (avatarGender === 'nb' && (sanitizedAvatarId === 'f1' || sanitizedAvatarId.startsWith('f_') || sanitizedAvatarId === 'f')) {
            sanitizedAvatarId = 'nb_30s_1';
        }
        // Avatars anchored under 25 (18-19 and 20s groups) are no longer selectable; swap to the same-numbered 30s avatar.
        {
            const { isHiddenOnboardingAvatarId, toSelectableOnboardingAvatarId } = await import('@zanmi/core/types/portrait');
            if (isHiddenOnboardingAvatarId(sanitizedAvatarId)) {
                sanitizedAvatarId = toSelectableOnboardingAvatarId(sanitizedAvatarId, (avatarGender as any) || 'f');
            }
        }

        // Update user's own profile with ALL "About You" fields (Name, Gender, Bio, Selfie)
        const userUpdates: any = {};
        if (partnerData.userName) userUpdates.name = partnerData.userName;
        if (partnerData.userBio) userUpdates.bio = partnerData.userBio;
        if (partnerData.userGender) {
            const ug = partnerData.userGender.toLowerCase();
            userUpdates.gender = (ug === 'm' || ug === 'male') ? 'm' : (ug === 'nb' || ug === 'nonbinary') ? 'nb' : 'f';
        }
        
        const pDataAny = partnerData as any;
        if (pDataAny.userSelfieUrl || pDataAny.userAge) {
            const userRow = await sql`SELECT metadata FROM users WHERE id = ${user.id} LIMIT 1`;
            const currentMetadata = userRow[0]?.metadata || {};
            if (pDataAny.userSelfieUrl) {
                currentMetadata.selfie_image = pDataAny.userSelfieUrl;
                currentMetadata.user_portrait = pDataAny.userSelfieUrl;
            }
            if (pDataAny.userAge && pDataAny.userAge > 0) currentMetadata.user_age = pDataAny.userAge;
            userUpdates.metadata = currentMetadata;
        }

        if (Object.keys(userUpdates).length > 0) {
            await updateTable('users', { id: user.id }, userUpdates);
        }

        if (pDataAny.userSelfieUrl) {
            import('@/actions/chat').then(m => {
                m.processAndSaveUserSelfie(user.id, pDataAny.userSelfieUrl).catch(err => {
                    console.error("[ManifestPartner] Background selfie processing error:", err);
                });
            }).catch(e => console.error("[ManifestPartner] Could not import chat action for selfie processing:", e));
        } else {
            import('@/actions/chat').then(m => {
                m.ensureUserSelfieAnchor(user.id, partnerData.age || 24, partnerData.userGender, pDataAny.userAge).catch(err => {
                    console.error("[ManifestPartner] Background synthetic selfie generation error:", err);
                });
            }).catch(e => console.error("[ManifestPartner] Could not import chat action for synthetic selfie:", e));
        }

        // Ensure voice_id column exists
        try {
            await sql`ALTER TABLE partners ADD COLUMN IF NOT EXISTS voice_id text`;
        } catch {}

        let resolvedVoiceId = (partnerData as any).voiceId;
        if (!resolvedVoiceId && partnerData.residence) {
            try {
                const { getVoiceIdForRegion } = await import('@/actions/voice');
                resolvedVoiceId = await getVoiceIdForRegion(avatarGender, partnerData.residence, partnerData.age);
            } catch (vErr) {
                console.warn('[savePartnerProfile] Voice resolution error:', vErr);
            }
        }

        // Check if partner already exists
        // createOnly never looks at (or updates) the current companion.
        const existing = partnerData.createOnly
            ? []
            : await sql`SELECT id, custom_avatar_url, character_sheet_url FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;

        // Custom avatars: the portrait is generated before this row exists, so its URL may not have been
        // saved anywhere yet. Use the URL the client sent, else the row's, else the user's newest stored portrait.
        const { isCustomAvatarId, pickCustomAvatarUrl, customAvatarMediaPrefix, mediaUrl } = await import('@/lib/custom-avatar');
        let latestStoredCustomUrl: string | null = null;
        if (isCustomAvatarId(sanitizedAvatarId) && !partnerData.customAvatarUrl && !existing[0]?.custom_avatar_url) {
            try {
                // mc:user-wide: newest custom portrait; generated before the companion row exists
                const media = await sql`
                    SELECT id FROM media
                    WHERE user_id = ${user.id} AND filename LIKE ${customAvatarMediaPrefix(user.id) + '%'}
                    ORDER BY created_at DESC NULLS LAST LIMIT 1
                `;
                if (media[0]?.id) {
                    latestStoredCustomUrl = mediaUrl(String(media[0].id), process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || '');
                }
            } catch (mErr: any) {
                console.warn('[savePartnerProfile] Custom avatar lookup failed:', mErr?.message);
            }
        }
        const resolvedCustomAvatarUrl = pickCustomAvatarUrl({
            avatarId: sanitizedAvatarId,
            provided: partnerData.customAvatarUrl,
            existing: existing[0]?.custom_avatar_url,
            latestStored: latestStoredCustomUrl,
        });
        if (isCustomAvatarId(sanitizedAvatarId) && !resolvedCustomAvatarUrl) {
            console.warn('[savePartnerProfile] avatar_id custom but no custom avatar image found for user', user.id);
        }

        if (existing.length > 0 && partnerData.createOnly) {
            // A companion appeared since the check above; still never overwrite it.
            return { success: false, code: 'companion_limit', error: 'A companion already exists on this account.' };
        }

        if (existing.length > 0) {
            const existingId = existing[0].id;
            await sql`
                UPDATE partners SET
                    name = ${partnerData.name},
                    age = ${partnerData.age},
                    avatar_id = ${sanitizedAvatarId},
                    avatar_gender = ${avatarGender},
                    temperament = ${partnerData.temperament ?? null},
                    humor = ${partnerData.humor ?? null},
                    communication = ${partnerData.communication ?? null},
                    love_language = ${partnerData.loveLanguage ?? null},
                    culture = ${partnerData.culture ?? null},
                    style = ${partnerData.style ?? null},
                    custom_traits = ${partnerData.customTraits ?? null},
                    family_setup = ${partnerData.familySetup ?? null},
                    inner_world = ${partnerData.innerWorld ?? null},
                    fears = ${partnerData.fears ?? null},
                    aspirations = ${partnerData.aspirations ?? null},
                    life_story = ${partnerData.lifeStory ?? null},
                    family_history = ${partnerData.familyHistory ?? null},
                    career = ${partnerData.career ?? null},
                    goal = ${partnerData.goal ?? null},
                    hobbies = ${partnerData.hobbies ?? null},
                    spirituality = ${partnerData.spirituality ?? null},
                    politics = ${partnerData.politics ?? null},
                    lifestyle = ${partnerData.lifestyle ?? null},
                    family_dynamic = ${partnerData.familyDynamic ?? null},
                    sexual_experience = ${partnerData.sexualExperience ?? null},
                    secret_wound = ${partnerData.secretWound ?? null},
                    education = ${partnerData.education ?? null},
                    residence = ${partnerData.residence ?? null},
                    voice_id = COALESCE(voice_id, ${resolvedVoiceId ?? null}),
                    relationship_status = ${partnerData.relationshipStatus || 'single'},
                    custom_avatar_url = ${resolvedCustomAvatarUrl}
                WHERE id = ${existingId}
            `;

            // Custom avatar newly attached (or never got a sheet): build the character sheet from the portrait.
            if (isCustomAvatarId(sanitizedAvatarId) && resolvedCustomAvatarUrl
                && (resolvedCustomAvatarUrl !== existing[0].custom_avatar_url || !existing[0].character_sheet_url)) {
                import('@/lib/image-job-queue').then(({ scheduleCharacterSheetGeneration }) => {
                    scheduleCharacterSheetGeneration(sanitizedAvatarId, existingId, undefined, resolvedCustomAvatarUrl);
                }).catch(() => {});
            }

            // Redesign the voice only if what shapes it changed; a voice the user picked is kept.
            import('@/actions/voice').then(m => {
                m.refreshCompanionVoiceIfNeeded(existingId)
                    .catch(err => console.warn('[savePartnerProfile] Background voice refresh warning:', err));
            }).catch(() => {});

            return { success: true, partnerId: existingId };
        }

        const partnerId = (typeof crypto !== 'undefined' && crypto.randomUUID)
            ? crypto.randomUUID()
            : Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);

        // ── Generate Locked Appearance for Avatar Consistency ───────────────────
        // The locked appearance string contains immutable identity traits (gender, age, skin,
        // hair, eyes, body) that are prepended to every image prompt. Chat cannot override.
        const { generateLockedAppearance, getAvatarImageUrl } = await import('@zanmi/core/constants/avatar-visuals');
        const lockedAppearance = generateLockedAppearance(sanitizedAvatarId);
        const avatarImageUrl = getAvatarImageUrl(sanitizedAvatarId);
        
        // Insert partner with ALL onboarding fields — will surface a DB error if columns are missing
        await sql`
            INSERT INTO partners (
                id, user_id, name, age, avatar_id, avatar_gender,
                temperament, humor, communication, love_language, culture, style,
                custom_traits, family_setup, inner_world, fears, aspirations,
                life_story, family_history, career, goal,
                hobbies, spirituality, politics, lifestyle,
                family_dynamic, sexual_experience, secret_wound, education,
                residence, voice_id, relationship_status, custom_avatar_url,
                locked_appearance, avatar_image_url
            ) VALUES (
                ${partnerId}, ${user.id}, ${partnerData.name}, ${partnerData.age},
                ${sanitizedAvatarId}, ${avatarGender},
                ${partnerData.temperament ?? null}, ${partnerData.humor ?? null},
                ${partnerData.communication ?? null}, ${partnerData.loveLanguage ?? null},
                ${partnerData.culture ?? null}, ${partnerData.style ?? null},
                ${partnerData.customTraits ?? null}, ${partnerData.familySetup ?? null},
                ${partnerData.innerWorld ?? null}, ${partnerData.fears ?? null},
                ${partnerData.aspirations ?? null},
                ${partnerData.lifeStory ?? null}, ${partnerData.familyHistory ?? null},
                ${partnerData.career ?? null}, ${partnerData.goal ?? null},
                ${partnerData.hobbies ?? null}, ${partnerData.spirituality ?? null},
                ${partnerData.politics ?? null}, ${partnerData.lifestyle ?? null},
                ${partnerData.familyDynamic ?? null}, ${partnerData.sexualExperience ?? null},
                ${partnerData.secretWound ?? null}, ${partnerData.education ?? null},
                ${partnerData.residence ?? null}, ${resolvedVoiceId ?? null}, ${partnerData.relationshipStatus || 'single'},
                ${resolvedCustomAvatarUrl},
                ${lockedAppearance}, ${avatarImageUrl}
            )
        `;
        
        // Multi-companion: a newly created companion becomes the active one.
        try {
            await sql`UPDATE users SET active_partner_id = ${partnerId} WHERE id = ${user.id}`;
        } catch (e: any) {
            console.warn('[manifestPartner] could not set active companion:', e?.code ?? e?.message);
        }

        // ── Background Character Sheet Generation ─────────────────────────────────
        // Generate a 4-panel character sheet (front, 3/4, profile, face close-up) in the
        // background. The face close-up will be used as IP-Adapter reference for all images.
        import('@/actions/character-sheet').then(({ generateCharacterSheet }) => {
            generateCharacterSheet({
                avatarId: sanitizedAvatarId,
                partnerId: partnerId,
                lockedAppearance: lockedAppearance,
                customAvatarUrl: resolvedCustomAvatarUrl,
            }).then(result => {
                if (result.success) {
                    console.log(`[Onboarding] Character sheet generated for ${partnerId}: ${result.faceCloseupUrl?.slice(0, 50)}...`);
                } else {
                    console.warn(`[Onboarding] Character sheet generation failed for ${partnerId}: ${result.error}`);
                }
            }).catch(err => {
                console.warn('[Onboarding] Background character sheet generation warning:', err.message);
            });
        }).catch(() => {});

        if (partnerData.residence) {
            import('@/actions/voice').then(m => {
                m.generateCompanionVoiceDesign({
                    partnerId: partnerId,
                    name: partnerData.name,
                    age: partnerData.age,
                    residence: partnerData.residence,
                    gender: avatarGender,
                    temperament: partnerData.temperament,
                    style: partnerData.style,
                }).catch(err => console.warn('[savePartnerProfile] Background voice design warning:', err));
            }).catch(() => {});
        }


        // Initialize relationship state
        await upsertRelationshipState(user.id, {
            partner_id: partnerId,
            phase_id: 1,
            health_score: 50,
            last_active: new Date().toISOString()
        });

        // Capture timezone
        if (partnerData.timezone) {
            const { getTimezoneFromLocation } = await import('@/utils/timeContext');
            const safeTz = getTimezoneFromLocation(partnerData.timezone, 'UTC');
            await updateTable('users', { id: user.id }, {
                timezone: safeTz,
                initial_timezone: safeTz
            });
        }

        revalidatePath('/app/chat');
        return { success: true, partnerId };
    } catch (e: any) {
        console.error("Critical Partner Manifest Failure:", e);
        // Surface DB errors explicitly so missing columns are caught during onboarding
        return { success: false, error: `Database error: ${e.message}. Ensure the latest migration has been applied.` };
    }
}


export async function getRelationshipHistory() {
    const user = await getAuthUser();
    if (!user) return null;

    try {
        const [stateRes, messagesRes, discoveryRes, milestoneRes, partnerRes, userRes, totalMessagesRes] = await Promise.all([
            sql`SELECT * FROM relationship_state WHERE user_id = ${user.id} AND ${companionScope(user.id)} LIMIT 1`,
            sql`SELECT * FROM messages WHERE user_id = ${user.id} AND ${companionScope(user.id)} ORDER BY created_at DESC LIMIT 200`,
            sql`SELECT * FROM discovery WHERE user_id = ${user.id} AND ${companionScope(user.id)}`,
            sql`SELECT * FROM partner_milestones WHERE user_id = ${user.id} AND ${companionScope(user.id)} ORDER BY created_at DESC`,
            sql`SELECT * FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`,
            sql`SELECT name, bio, gender, timezone, initial_timezone, dynamic_profile, user_hobbies, user_lifestyle, user_education, user_spirituality, user_sexual_experience, metadata, avatar_url FROM users WHERE id = ${user.id} LIMIT 1`,
            sql`SELECT COUNT(id) as count FROM messages WHERE user_id = ${user.id} AND ${companionScope(user.id)}`
        ]);

        const { normalizeMessageMetadata } = await import('@/lib/utils/metadata');
        const rawMessages = (messagesRes || []).reverse();
        const filteredMessages = rawMessages
            .filter((m: any) => {
                let meta = m.metadata;
                if (typeof meta === 'string') {
                    try { meta = JSON.parse(meta); } catch { meta = {}; }
                }
                return !(meta?.deleted_by_user === true || meta?.deleted_by_user === 'true');
            })
            .map((m: any) => ({
                ...m,
                metadata: normalizeMessageMetadata(m.metadata)
            }));
        // Store app (lib/store-safe): hide explicit photos/text from web chats. The database is untouched.
        const { isStoreSafeRequest } = await import('@/lib/app-surface');
        if (await isStoreSafeRequest()) {
            const { maskMessageForStore } = await import('@/lib/store-safe');
            for (let i = 0; i < filteredMessages.length; i++) filteredMessages[i] = maskMessageForStore(filteredMessages[i]);
        }
     
        const partnerObj = partnerRes[0] || null;
        if (partnerObj) {
            const rawGender = (partnerObj.avatar_gender || '').toLowerCase();
            let expectedGender = partnerObj.avatar_gender;
            
            if (rawGender === 'm' || rawGender === 'male' || rawGender.startsWith('m')) {
                expectedGender = 'm';
            } else if (rawGender === 'nb' || rawGender === 'nonbinary' || rawGender.startsWith('nb')) {
                expectedGender = 'nb';
            } else if (rawGender === 'f' || rawGender === 'female' || rawGender.startsWith('f')) {
                expectedGender = 'f';
            } else if (partnerObj.avatar_id) {
                const aid = String(partnerObj.avatar_id).toLowerCase();
                if (aid.startsWith('m_') || aid.startsWith('m')) {
                    expectedGender = 'm';
                } else if (aid.startsWith('nb_') || aid.startsWith('nb')) {
                    expectedGender = 'nb';
                } else if (aid.startsWith('f_') || aid.startsWith('f')) {
                    expectedGender = 'f';
                }
            }

            // Heal: fire if avatar_gender is null/empty OR if it doesn't match the expected canonical value
            if (expectedGender && (expectedGender !== partnerObj.avatar_gender || !partnerObj.avatar_gender)) {
                partnerObj.avatar_gender = expectedGender;
                sql`UPDATE partners SET avatar_gender = ${expectedGender} WHERE id = ${partnerObj.id}`.catch(e => console.error('Error healing avatar_gender:', e));
            }
        }

        const userObj = userRes[0] ? { ...userRes[0] } : null;
        if (userObj) {
            let meta = userObj.metadata;
            if (typeof meta === 'string') {
                try { meta = JSON.parse(meta); } catch { meta = {}; }
            }
            if (Array.isArray(meta)) {
                const merged: any = {};
                for (const item of meta) {
                    let obj = item;
                    if (typeof obj === 'string') {
                        try { obj = JSON.parse(obj); } catch { obj = {}; }
                    }
                    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
                        Object.assign(merged, obj);
                    }
                }
                meta = merged;
            }
            if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
                meta = {};
            }

            // Self-heal canonical reference avatar if missing from metadata but exists in media table
            if (!meta.canonical_user_avatar) {
                try {
                    // mc:user-wide: user's own canonical selfie (shared across companions)
                    const canonMedia = await sql`
                        SELECT id FROM media 
                        WHERE user_id = ${user.id} AND filename LIKE '%canonical%' 
                        ORDER BY created_at DESC 
                        LIMIT 1
                    `;
                    if (canonMedia.length > 0) {
                        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || '';
                        const recoveredUrl = `${siteUrl}/api/media/${canonMedia[0].id}`;
                        meta.canonical_user_avatar = recoveredUrl;
                        meta.user_reference_avatar_url = recoveredUrl;
                        // Heal DB in background
                        sql`UPDATE users SET metadata = ${JSON.stringify(meta)}::jsonb WHERE id = ${user.id}`.catch(e => console.warn('[HealMeta] DB update error:', e));
                    }
                } catch (mediaErr) {
                    console.warn('[getRelationshipHistory] Error healing reference avatar:', mediaErr);
                }
            }

            userObj.metadata = meta;
        }

        // Convert all Row proxies and dates to clean plain JS structures to prevent Next.js React flight
        // serialization from throwing "RangeError: Too many properties to enumerate".
        return JSON.parse(
            JSON.stringify({
                state: stateRes[0] || null,
                messages: filteredMessages,
                total_messages: parseInt(totalMessagesRes[0]?.count || '0', 10),
                memories: (discoveryRes || [])
                    .filter((d: any) => d.question !== "High Impact Moment" && d.question !== "high_impact")
                    .map((d: any) => ({
                        id: d.id,
                        topic: d.question,
                        detail: d.answer,
                        timestamp: d.created_at,
                        isHighIntimacy: !!(d.metadata?.is_high_intimacy || d.metadata?.is_resonant || (d.metadata?.is_significant && d.metadata?.is_high_intimacy))
                    })),
                milestones: milestoneRes || [],
                partner: partnerObj,
                user: userObj
            })
        );
    } catch (err) {
        console.error("Error fetching relationship history:", err);
        return null;
    }
}

export async function updateDynamicProfile(entity: 'partner' | 'user', updates: Record<string, any>) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        if (entity === 'partner') {
            const existing = await sql`SELECT dynamic_profile FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;
            const currentProfile = existing[0]?.dynamic_profile || {};
            const merged = { ...currentProfile, ...updates };
            await sql`UPDATE partners SET dynamic_profile = ${JSON.stringify(merged)}::jsonb WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)}`;
        } else {
            const existing = await sql`SELECT dynamic_profile FROM users WHERE id = ${user.id} LIMIT 1`;
            const currentProfile = existing[0]?.dynamic_profile || {};
            const merged = { ...currentProfile, ...updates };
            await sql`UPDATE users SET dynamic_profile = ${JSON.stringify(merged)}::jsonb WHERE id = ${user.id}`;
        }
        return { success: true };
    } catch (err: any) {
        console.error("updateDynamicProfile error:", err);
        return { success: false, error: err.message };
    }
}

export async function updateAvatarGrowthNotes(notes: string) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        await sql`UPDATE partners SET avatar_growth_notes = ${notes} WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)}`;
        return { success: true };
    } catch (err: any) {
        console.error("updateAvatarGrowthNotes error:", err);
        return { success: false, error: err.message };
    }
}

export async function addSessionInsight(insight: string, summary?: string) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        if (summary) {
            await sql`
                UPDATE relationship_state 
                SET session_insights = array_append(COALESCE(session_insights, '{}'::text[]), ${insight}),
                    last_session_summary = ${summary}
                WHERE user_id = ${user.id} AND ${companionScope(user.id)}
            `;
        } else {
            await sql`
                UPDATE relationship_state 
                SET session_insights = array_append(COALESCE(session_insights, '{}'::text[]), ${insight})
                WHERE user_id = ${user.id} AND ${companionScope(user.id)}
            `;
        }
        return { success: true };
    } catch (err: any) {
        console.error("addSessionInsight error:", err);
        return { success: false, error: err.message };
    }
}

export async function updateUserPresence() {
    const user = await getAuthUser();
    if (!user) return { success: false };

    try {
        let userAgent = null;
            const h = await headers();
            userAgent = h.get('user-agent');

        if (userAgent) {
            await sql`
                UPDATE users 
                SET last_seen_at = now(),
                    metadata = jsonb_set(
                        COALESCE(metadata, '{}'::jsonb),
                        '{device}',
                        jsonb_build_object('userAgent', ${userAgent}::text)
                    )
                WHERE id = ${user.id}
            `;
        } else {
            await sql`UPDATE users SET last_seen_at = now() WHERE id = ${user.id}`;
        }
        return { success: true };
    } catch (err) {
        return { success: false };
    }
}

export async function incrementUserPresence(minutes: number) {
    const user = await getAuthUser();
    if (!user) return { success: false };

    try {
        await sql`SELECT public.increment_user_presence(${user.id}, ${minutes})`;
        return { success: true };
    } catch (err) {
        return { success: false };
    }
}

export async function updateUserProfile(profile: {
    name?: string;
    bio?: string;
    gender?: string;
    user_hobbies?: string;
    user_lifestyle?: string;
    user_education?: string;
    user_spirituality?: string;
    user_sexual_experience?: string;
    selfie_image?: string | null;
}) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        const { executeUserProfileUpdate } = await import('@/lib/user-profile');
        return await executeUserProfileUpdate(user.id, profile);
    } catch (err: any) {
        console.error("updateUserProfile error:", err);
        return { success: false, error: err.message };
    }
}

export async function resetRelationship() {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        // Delete in order of dependencies to respect any foreign keys
        await sql`DELETE FROM messages WHERE user_id = ${user.id} AND ${companionScope(user.id)}`;
        await sql`DELETE FROM discovery WHERE user_id = ${user.id} AND ${companionScope(user.id)}`;
        await sql`DELETE FROM partner_milestones WHERE user_id = ${user.id} AND ${companionScope(user.id)}`;
        await sql`DELETE FROM relationship_state WHERE user_id = ${user.id} AND ${companionScope(user.id)}`;
        await sql`DELETE FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)}`;
        
        // Reset dynamic profile on the user
        await sql`UPDATE users SET dynamic_profile = '{}'::jsonb WHERE id = ${user.id}`;

        return { success: true };
    } catch (err: any) {
        console.error("resetRelationship error:", err);
        return { success: false, error: err.message };
    }
}


/** Zanmi Lab · message branching: delete the user's own assistant replies being replaced by a regenerated one. */
export async function deleteAssistantReplies(dbIds: string[]) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };
    const ids = (dbIds || []).filter((x) => typeof x === 'string' && x.length > 0).slice(0, 20);
    if (!ids.length) return { success: true, deleted: 0 };
    try {
        // mc:user-wide: deletes specific message ids the user owns (the reply being replaced), whichever companion
        const rows = await sql`DELETE FROM messages WHERE user_id = ${user.id} AND role = 'assistant' AND id::text IN ${sql(ids)} RETURNING id`;
        return { success: true, deleted: rows.length };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}
