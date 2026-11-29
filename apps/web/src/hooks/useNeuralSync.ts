import { useEffect } from 'react';
import { mergeImageMetadata } from '@/lib/chat-delivery';
import { useRelationshipStore } from './useRelationshipStore';
import { useChatStore } from './useChatStore';
import { useUserStore } from './useUserStore';
import { useOnboardingStore } from './useOnboardingStore';
import { useSettingsStore } from './useSettingsStore';
import { useAgeVerification } from './useAgeVerification';

import { useMilestoneStore } from './useMilestoneStore';
import { useLoreStore } from './useLoreStore';
import { getRelationshipHistory } from '@/actions/relationship';
import { loadMemoryContext } from '@/actions/memory';
import { getPortraitById } from '@zanmi/core/types/portrait';
import { generateAndLockBackstory } from '@/actions/chat';
import { resolveGender } from '@/lib/gender';
import { getTimezoneFromLocation } from '@/utils/timeContext';
import { normalizeMessageMetadata } from '@/lib/utils/metadata';
import { sanitizeMediaUrl } from '@/lib/utils/media';

export function useNeuralSync() {
    const { setIdentity, updateHealth, setMood, addMemory, updateBackground, setLongTermMemory } = useRelationshipStore();
    const { setMessages } = useChatStore();
    const { syncAbundance } = useUserStore();

    useEffect(() => {
        const sync = async () => {
            try {
                // Stage 1 (Critical Path): Immediately fetch and apply relationship history
                // (companion identity, state, messages) so the active chat screen updates instantly.
                const history = await getRelationshipHistory();

                // Stage 2 (Background Path): Hydrate auxiliary stores non-blockingly while user reads/chats
                loadMemoryContext().then((memoryCtx) => {
                    if (memoryCtx && (memoryCtx.meta || memoryCtx.micro)) {
                        const parts = [
                            memoryCtx.meta ? `[LONG-TERM MEMORY — ${memoryCtx.totalMessagesCovered}+ messages]:\n${memoryCtx.meta}` : null,
                            memoryCtx.micro ? `[RECENT CONTEXT — current session]:\n${memoryCtx.micro}` : null,
                        ].filter(Boolean);
                        setLongTermMemory(parts.join('\n\n'));
                    }
                }).catch((err) => console.warn('[Neural Sync] Background memoryCtx failed:', err));

                Promise.allSettled([
                    useSettingsStore.getState().loadFromDB(),
                    useMilestoneStore.getState().loadFromDB(),
                    useLoreStore.getState().loadFromDB(),
                    useAgeVerification.getState().loadFromDB(),
                ]).catch((err) => console.warn('[Neural Sync] Background stores failed:', err));

                if (!history) return;

                // ── Partner Identity ──────────────────────────────────────────
                if (history.partner) {
                    const resolvedPartnerGender = resolveGender(
                        history.partner.avatar_gender,
                        history.partner.avatar_id
                    );
                    const rawTz = history.user?.timezone || history.partner.timezone || 'UTC';
                    const safeTz = getTimezoneFromLocation(rawTz, 'UTC');
                    setIdentity(
                        history.partner.name,
                        history.partner.avatar_id,
                        resolvedPartnerGender,
                        history.partner.age,
                        safeTz
                    );

                    // Hydrate custom avatar URL if the user has generated one
                    if (history.partner.custom_avatar_url) {
                        useRelationshipStore.getState().setCustomAvatarUrl(history.partner.custom_avatar_url);
                    }

                    // Hydrate AI-learned living profiles and growth notes
                    useRelationshipStore.getState().setDynamicProfiles(
                        history.partner.dynamic_profile || {},
                        history.user?.dynamic_profile || {},
                        history.partner.avatar_growth_notes || '',
                        history.state?.session_insights || [],
                        history.state?.last_session_summary || ''
                    );

                    // Hydrate partner table attributes immediately
                    useRelationshipStore.setState((state) => ({
                        ...state,
                        residence: history.partner.residence || state.residence,
                        memorySummary: history.partner.memory_summary || state.memorySummary,
                        physicalDescription: history.partner.physical_description || state.physicalDescription,
                    }));

                    // Hydrate onboarding store so avatar UI has data
                    const portrait = getPortraitById(
                        history.partner.avatar_id,
                        history.partner.avatar_gender,
                        history.partner.age
                    );

                    useOnboardingStore.getState().updateData({
                        partnerName: history.partner.name,
                        partnerAge: history.partner.age,
                        partnerGender: resolvedPartnerGender,
                        partnerPortrait: portrait || undefined,
                        temperament: history.partner.temperament,
                        humor: history.partner.humor,
                        communication: history.partner.communication,
                        loveLanguage: history.partner.love_language,
                        culture: history.partner.culture,
                        style: history.partner.style,
                        innerWorld: history.partner.inner_world || history.partner.custom_traits, // inner_world column fallback to custom_traits
                        customTraits: history.partner.custom_traits || '',
                        fears: history.partner.fears,
                        aspirations: history.partner.aspirations,
                        career: history.partner.career,
                        hobbies: history.partner.hobbies,
                        spirituality: history.partner.spirituality,
                        politics: history.partner.politics,
                        lifestyle: history.partner.lifestyle,
                        familyDynamic: history.partner.family_dynamic,
                        sexualExperience: history.partner.sexual_experience,
                        secretWound: history.partner.secret_wound,
                        education: history.partner.education,
                        userName: history.user?.name || '',
                        userBio: history.user?.bio || '',
                        userGender: history.user?.gender || undefined,
                        userHobbies: history.user?.user_hobbies || '',
                        userLifestyle: history.user?.user_lifestyle || '',
                        userEducation: history.user?.user_education || '',
                        userSpirituality: history.user?.user_spirituality || '',
                        userSexualExperience: history.user?.user_sexual_experience || '',
                        userSelfieUrl: history.user?.avatar_url || history.user?.metadata?.selfie_image || history.user?.metadata?.user_portrait || '',
                        userReferenceAvatarUrl: history.user?.metadata?.canonical_user_avatar || history.user?.metadata?.user_reference_avatar_url || undefined,
                    });

                    if (history.user?.metadata) {
                        useUserStore.setState(s => ({
                            ...s,
                            metadata: { ...s.metadata, ...history.user.metadata }
                        }));
                    }

                    // ── Backstory: hydrate existing or generate once ──────────
                    if (history.partner.life_story) {
                        // Already generated — load into store
                        updateBackground({
                            lifeStory: history.partner.life_story,
                            familyHistory: history.partner.family_history || '',
                        });
                    } else {
                        // First time — generate silently in background
                        console.log('[Backstory] No backstory found, generating...');
                        generateAndLockBackstory({
                            name: history.partner!.name,
                            age: history.partner!.age,
                            temperament: history.partner!.temperament || 'Warm',
                            humor: history.partner!.humor || 'Playful',
                            communication: history.partner!.communication || 'Direct',
                            culture: history.partner!.culture || 'Western',
                            style: history.partner!.style || 'Casual',
                            family_setup: history.partner!.family_setup,
                            inner_world: history.partner!.custom_traits,
                            love_language: history.partner!.love_language,
                        }).then((result) => {
                            if (result.success) {
                                updateBackground({
                                    lifeStory: result.life_story!,
                                    familyHistory: result.family_history!,
                                });
                                console.log('[Backstory] Locked and loaded.');
                            }
                        }).catch(e => console.error(e));
                    }
                } else {
                    // No partner exists — redirect to onboarding
                    window.location.href = '/onboarding';
                    return;
                }

                // ── Relationship State ────────────────────────────────────────
                if (history.state) {
                    const meta = history.state.metadata || {};
                    useRelationshipStore.setState((state) => ({
                        ...state,
                        health: history.state.health_score ?? state.health,
                        phaseId: Math.min(4, history.state.phase_id ?? state.phaseId),
                        isDisagreement: history.state.disagreement_active ?? state.isDisagreement,
                        disagreementTrigger: history.state.disagreement_trigger ?? state.disagreementTrigger,
                        // Use DB created_at as the canonical relationship start for time-gating
                        relationshipStartDate: history.state.created_at ?? state.relationshipStartDate,
                        // Restore dynamic state from DB metadata
                        intimacyScore: meta.intimacyScore ?? state.intimacyScore,
                        mood: meta.mood ?? state.mood,
                        unlocks: meta.unlocks ?? state.unlocks,
                        proactiveThought: meta.proactiveThought ?? state.proactiveThought,
                        isEternal: meta.isEternal ?? state.isEternal,
                        isSingularity: meta.isSingularity ?? state.isSingularity,
                        isIncarnation: meta.isIncarnation ?? state.isIncarnation,
                        isAbsolute: meta.isAbsolute ?? state.isAbsolute,
                        isRetired: meta.isRetired ?? state.isRetired,
                        isCompanion: meta.isCompanion ?? state.isCompanion,
                        isIntimateToolConnected: meta.isIntimateToolConnected ?? state.isIntimateToolConnected,
                        lastIntimateSuggestionDate: meta.lastIntimateSuggestionDate ?? state.lastIntimateSuggestionDate,
                        hasSentReminder: meta.hasSentReminder ?? state.hasSentReminder
                    }));
                }

                // ── Memories ──────────────────────────────────────────────────
                if (history.memories && history.memories.length > 0) {
                    const mappedMemories = history.memories.map((m: any) => ({
                        id: m.id,
                        topic: m.topic,
                        detail: m.detail,
                        timestamp: m.timestamp,
                        isHighIntimacy: m.isHighIntimacy
                    }));
                    useRelationshipStore.setState({ memories: mappedMemories });
                }

                // ── Milestones ───────────────────────────────────────────────
                if (history.milestones && history.milestones.length > 0) {
                    const mappedMilestones = history.milestones.map((m: any) => ({
                        id: m.id,
                        title: m.title,
                        description: m.description,
                        icon: m.icon,
                        category: (m.category || 'relationship') as any,
                        intensity: m.intensity ?? 3,
                        date: m.created_at,
                    }));
                    useRelationshipStore.setState({ milestones: mappedMilestones });
                }

                // ── Chat Messages (Merge DB and Local Store) ─────────────────────
                if (history.messages && history.messages.length > 0) {
                    const currentMessages = useChatStore.getState().messages;

                    const getMsgTime = (m: any): number => {
                        if (m.createdAt) {
                            const t = new Date(m.createdAt).getTime();
                            if (!isNaN(t) && t > 0) return t;
                        }
                        if (m.id && /^\d{13}$/.test(m.id)) {
                            return Number(m.id);
                        }
                        return Date.now();
                    };

                    const dbRaw = history.messages.map((m: any) => {
                        const meta = normalizeMessageMetadata(m.metadata);
                        const sanitizedImg = sanitizeMediaUrl(meta.imageUrl);
                        const sanitizedVid = sanitizeMediaUrl(meta.videoUrl);
                        const hasImg = !!sanitizedImg;
                        const hasVid = !!sanitizedVid;
                        return {
                            id: m.id,
                            role: m.role,
                            content: m.content,
                            createdAt: m.created_at,
                            timestamp: new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                            type: meta.type || (hasImg ? 'image' : hasVid ? 'video' : 'text'),
                            metadata: { 
                                ...meta, 
                                ...(sanitizedImg ? { imageUrl: sanitizedImg } : {}),
                                ...(sanitizedVid ? { videoUrl: sanitizedVid } : {}),
                                dbId: m.id,
                                isFromDB: true,
                                isGeneratingImage: false,
                                isGeneratingVideo: false,
                            }
                        };
                    });

                    // Combine DB messages and local messages. DB messages are authoritative,
                    // but we must preserve local metadata (like imageUrl/videoUrl) if they are currently generating/resolved.
                    const merged = [...dbRaw];
                    for (const localMsg of currentMessages) {
                        // Skip initial greeting placeholder if real DB history exists
                        if ((localMsg.metadata?.isGreeting || localMsg.id === 'greeting') && dbRaw.length > 0) {
                            continue;
                        }
                        const localTime = getMsgTime(localMsg);

                        // Find matching authoritative DB message:
                        // 1. Exact ID match (both are DB UUID)
                        // 2. Local message holds dbId matching DB message id
                        // 3. Same role + content within 60 seconds (prevents old history from stealing newly sent words like "hi")
                        const matchingDbMsg = merged.find(dbMsg => {
                            if (dbMsg.id === localMsg.id) return true;
                            if (localMsg.metadata?.dbId && dbMsg.id === localMsg.metadata.dbId) return true;
                            if (dbMsg.role === localMsg.role && dbMsg.content.trim() === localMsg.content.trim()) {
                                const dbTime = getMsgTime(dbMsg);
                                return Math.abs(dbTime - localTime) < 60000;
                            }
                            return false;
                        });

                        if (matchingDbMsg) {
                            // Merge metadata cleanly to preserve imageUrl, videoUrl, or custom properties
                            const dbMeta = normalizeMessageMetadata(matchingDbMsg.metadata);
                            const localMeta = normalizeMessageMetadata(localMsg.metadata);
                            const finalImg = sanitizeMediaUrl(dbMeta.imageUrl || localMeta.imageUrl);
                            const finalVid = sanitizeMediaUrl(dbMeta.videoUrl || localMeta.videoUrl);
                            matchingDbMsg.metadata = {
                                // DB already has the photo: a stale local "generating" flag must not keep the spinner up.
                                ...mergeImageMetadata(dbMeta, localMeta),
                                ...(finalImg ? { imageUrl: finalImg } : {}),
                                ...(finalVid ? { videoUrl: finalVid } : {}),
                                ...(dbMeta.imagePrompt ? { imagePrompt: dbMeta.imagePrompt } : {}),
                                ...(dbMeta.imageDescription ? { imageDescription: dbMeta.imageDescription } : {}),
                                dbId: matchingDbMsg.id,
                                isFromDB: true
                            };
                        } else {
                            merged.push(localMsg);
                        }
                    }

                    // Remove duplicates while prioritizing objects that contain valid media metadata
                    const seen = new Map<string, any>();
                    merged.forEach((m) => {
                        const key = m.id || m.metadata?.dbId || `${m.role}::${m.createdAt || m.timestamp || ''}::${m.content.slice(0, 40)}`;
                        const existing = seen.get(key);
                        if (!existing) {
                            seen.set(key, m);
                        } else {
                            // If duplicate exists, keep the one that holds actual image/video assets
                            const existingHasMedia = existing.metadata?.imageUrl || existing.metadata?.videoUrl || existing.metadata?.imagePrompt;
                            const newHasMedia = m.metadata?.imageUrl || m.metadata?.videoUrl || m.metadata?.imagePrompt;
                            if (!existingHasMedia && newHasMedia) {
                                seen.set(key, m);
                            } else {
                                seen.set(key, { ...existing, metadata: { ...existing.metadata, ...m.metadata } });
                            }
                        }
                    });
                    const dedupedMessages = Array.from(seen.values());

                    // Sort chronologically using robust timestamp resolution (NEVER defaults to 0 for local messages)
                    dedupedMessages.sort((a, b) => getMsgTime(a) - getMsgTime(b));

                    // Only update messages if companion is not actively typing/generating a response
                    const isCurrentlyTyping = useChatStore.getState().isTyping;
                    if (!isCurrentlyTyping || currentMessages.length === 0) {
                        setMessages(dedupedMessages);
                        import('@/lib/video-jobs-client').then(({ resumeVideoJobs }) => resumeVideoJobs()).catch(() => {});
                    }
                }
                // Brand new user: leave the default greeting in place

                // ── Total messages count ──────────────────────────────────────
                if (history.total_messages !== undefined) {
                    useRelationshipStore.getState().setTotalMessagesCount(history.total_messages);
                }

                // ── Abundance ────────────────────────────────────────────────
                syncAbundance();

            } catch (error: any) {
                console.warn("[Neural Sync] Server Action error, falling back to REST API:", error);
                try {
                    const res = await fetch('/api/messages');
                    if (res.ok) {
                        const data = await res.json();
                        if (data.success && data.messages) {
                            const isCurrentlyTyping = useChatStore.getState().isTyping;
                            if (!isCurrentlyTyping || useChatStore.getState().messages.length === 0) {
                                setMessages(data.messages);
                                import('@/lib/video-jobs-client').then(({ resumeVideoJobs }) => resumeVideoJobs()).catch(() => {});
                            }
                            if (data.total_messages !== undefined) {
                                useRelationshipStore.getState().setTotalMessagesCount(data.total_messages);
                            }
                        }
                    }
                } catch (fallbackErr) {
                    console.error("[Neural Sync] REST API fallback failed:", fallbackErr);
                }
            }
        };

        // Run sync on tab visibility change with throttling (at most once every 15s)
        let lastSyncTime = Date.now();
        const throttledSync = () => {
            const now = Date.now();
            if (now - lastSyncTime < 15000) return;
            lastSyncTime = now;
            sync();
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                console.log('[Neural Sync] Tab became visible, refreshing state...');
                throttledSync();
            }
        };

        window.addEventListener('visibilitychange', handleVisibilityChange);

        sync();

        return () => {
            window.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Run once on mount — all hydration is DB-driven and visibility-driven
}
