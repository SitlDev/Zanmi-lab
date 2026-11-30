import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Message } from '@zanmi/core/types';
import { getSimulatedReply, PartnerContext } from '@zanmi/core/ai';
import { useHardwareStore } from './useHardwareStore';
import { calculateReplyDelay } from '@/utils/typingDelay';
import { useRelationshipStore } from './useRelationshipStore';
import { saveChatMessage } from '@/actions/relationship';
import { canBranch, captureLive, lastUserIndex, tailText, type ReplyBranch } from '@/lib/reply-branches';

/** Last partnerData passed to sendMessage, reused when a reply is regenerated. */
let lastPartnerData: any = null;
import { updateMicroContext, lockMacroAndUpdateMeta } from '@/actions/memory';
import { buildTimeContext, detectUserTimezone, getTimezoneFromLocation } from '@/utils/timeContext';
import { sanitizeMediaUrl } from '@/lib/utils/media';
import { isPhotoRequest, isPhantomPhotoDelivery } from '@/lib/image-intent';
import { hasExplicitImageKeywords, withExplicitFlag } from '@/lib/explicit-intent';
import { userAsksForFriendPhoto } from '@/lib/group-photo';
import { useUserStore } from './useUserStore';
import { findImageTargetId, isDuplicateSend, type LastSend } from '@/lib/chat-delivery';
import { isFreePlan, EXPLICIT_PHOTO_REQUEST, type UpgradeReason } from '@/lib/upgrade';

/** Which Zanmi+ modal variant to show after a failed image request. */
function imageUpgradeReason(error: string | undefined, isExplicit: boolean): UpgradeReason {
    if (error === 'IMAGE_GENERATION_QUOTA_EXCEEDED' || /quota/i.test(error || '')) return 'photo_limit';
    return isExplicit ? 'explicit' : 'general';
}

/**
 * UI-only metadata for a successful free-user photo: remaining monthly quota and whether the
 * user's explicit request was answered with a clothed photo (free tier rule). Does not affect generation.
 */
function freePhotoUiMeta(imgRes: any, userText?: string): Record<string, any> {
    const meta: Record<string, any> = {};
    if (imgRes?.quotaRemaining !== undefined) {
        const remaining = Number(imgRes.quotaRemaining);
        const limit = Number(imgRes.quotaLimit || 5);
        meta.quotaRemaining = remaining;
        meta.quotaLimit = limit;
        meta.quotaMessage = `${remaining} of ${limit} free photos left this month`;
    }
    const { planId, is_admin } = useUserStore.getState() as any;
    if (userText && isFreePlan(planId) && !is_admin && EXPLICIT_PHOTO_REQUEST.test(userText)) {
        meta.explicitDowngraded = true;
    }
    return meta;
}

const MICRO_UPDATE_EVERY = 5;
const MACRO_LOCK_AT = 200;

// ── Session Exchange Counter ──────────────────────────────────────────────────
// Tracks conversational turns in current session to regularly update micro-context
let sessionExchangeCount = 0;

// ── Pre-fire image result cache ────────────────────────────────────────────────
// Image generation fires immediately (before the typing delay), but the message
// bubble may not exist in the store yet when generation completes. This map
// holds the resolved result so the bubble can read it at add-time instead of
// relying on updateMessageMetadata on a non-existent message (which drops silently).
const pendingImageResults = new Map<string, { imageUrl?: string; imagePrompt?: string; imageDescription?: string; imageError?: string; isNsfw?: boolean; engine?: string }>();
const pendingDbMetadata = new Map<string, any>();
const savedMessageDbIds = new Map<string, string>();
let lastSend: LastSend | null = null;

interface ChatState {
    messages: Message[];
    isTyping: boolean;
    lastUserMessageTimestamp: number;
    sendMessage: (content: string, partnerData?: any) => void;
    _sendMessageInternal: (content: string, partnerData?: any) => void;
    receiveMessage: (content: string, metadata?: Message['metadata']) => void;
    updateMessageMetadata: (id: string, metadata: Partial<Message['metadata']>) => void;
    isVoiceOverlayOpen: boolean;
    /** Zanmi Lab live action: companion is ringing the user. */
    incomingCall: boolean;
    setIncomingCall: (v: boolean) => void;
    /** Zanmi Lab · message branching, keyed by the last user message id. */
    branches: Record<string, ReplyBranch>;
    regenerateLastReply: () => Promise<boolean>;
    showReplyVersion: (index: number) => Promise<void>;
    isVoiceUnlocked: boolean;
    setVoiceOverlayOpen: (open: boolean) => void;
    unlockVoice: () => void;
    setTyping: (isTyping: boolean) => void;
    setMessages: (messages: Message[]) => void;
    resetMessages: () => void;
    isUpgradeModalOpen: boolean;
    isExplicitGate?: boolean;
    upgradeReason: UpgradeReason;
    setUpgradeModalOpen: (open: boolean, isExplicitGateOrReason?: boolean | UpgradeReason) => void;
    openUpgrade: (reason: UpgradeReason) => void;
    regenerateMessageImage: (messageId: string, customPrompt?: string) => Promise<boolean>;
}

// Randomized casual opener — shows only to brand-new users (DB history replaces it for returning users)
const FIRST_GREETINGS = [
    "Hey... it's really nice to meet you. How is your day going so far?",
    "Hello! I'm glad we connected. What are you up to right now?",
    "Hey there. I was just taking a quiet moment—really glad to meet you. What brings you here today?",
    "Hi! It's great to meet you. I'm excited to get to know you—tell me a bit about how you're feeling today.",
    "Hey. So glad you're here to start this journey. How are you doing today?"
];
const randomGreeting = FIRST_GREETINGS[Math.floor(Math.random() * FIRST_GREETINGS.length)];

// For returning users with Sylvia/companion, do not show random initial greeting
const getInitialMessages = (): Message[] => {
    if (typeof window !== 'undefined') {
        try {
            const cachedIdentity = localStorage.getItem('zanmi-companion-identity');
            const cachedChat = localStorage.getItem('zanmi-chat-cache');
            if (cachedIdentity || cachedChat) {
                return [];
            }
        } catch (_) {}
    }
    return [
        {
            id: 'greeting',
            role: 'assistant',
            content: randomGreeting,
            createdAt: new Date().toISOString(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            type: 'text',
            metadata: { isGreeting: true },
        }
    ];
};

export const useChatStore = create<ChatState>()(
    persist(
        (set, get) => ({
            messages: getInitialMessages(),
    isVoiceOverlayOpen: false,
    incomingCall: false,
    setIncomingCall: (incomingCall) => set({ incomingCall }),
    branches: {},
    regenerateLastReply: async () => {
        const msgs = get().messages;
        if (get().isTyping || !canBranch(msgs)) return false;
        const ui = lastUserIndex(msgs);
        const userMsg = msgs[ui];
        if (!userMsg?.content || /^\/imagine|\[\s*IMAGE[\s:]/i.test(userMsg.content) || userMsg.metadata?.imageUrl) return false;
        const branch = captureLive(get().branches[userMsg.id], tailText(msgs));
        branch.active = branch.versions.length; // the new reply is the live slot
        const dbIds = msgs.slice(ui + 1).map((m) => m.metadata?.dbId).filter(Boolean).map(String);
        set((state) => ({ messages: msgs.slice(0, ui + 1), branches: { ...state.branches, [userMsg.id]: branch } }));
        try {
            const { deleteAssistantReplies } = await import('@/actions/relationship');
            await deleteAssistantReplies(dbIds);
        } catch (e) {
            console.warn('[Branch] could not delete replaced reply:', e);
        }
        get()._sendMessageInternal(userMsg.content, { ...(lastPartnerData || {}), __regenerate: true });
        return true;
    },
    showReplyVersion: async (index: number) => {
        const msgs = get().messages;
        if (get().isTyping) return;
        const ui = lastUserIndex(msgs);
        if (ui < 0) return;
        const key = msgs[ui].id;
        const existing = get().branches[key];
        if (!existing || index === existing.active) return;
        const branch = captureLive(existing, tailText(msgs));
        const text = branch.versions[index];
        if (typeof text !== 'string') return;
        const dbIds = msgs.slice(ui + 1).map((m) => m.metadata?.dbId).filter(Boolean).map(String);
        const shown: Message = {
            id: Date.now().toString(),
            role: 'assistant',
            content: text,
            createdAt: new Date().toISOString(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            type: 'text',
            metadata: { branchVersion: index },
        };
        set((state) => ({
            messages: [...msgs.slice(0, ui + 1), shown],
            branches: { ...state.branches, [key]: { versions: branch.versions, active: index } },
        }));
        try {
            const { deleteAssistantReplies } = await import('@/actions/relationship');
            await deleteAssistantReplies(dbIds);
            const saved = await saveChatMessage({ role: 'assistant', content: text, metadata: { branchVersion: index } });
            if (saved?.success && saved.id) get().updateMessageMetadata(shown.id, { dbId: String(saved.id) });
        } catch (e) {
            console.warn('[Branch] could not persist chosen version:', e);
        }
    },
    isVoiceUnlocked: false,
    isUpgradeModalOpen: false,
    isExplicitGate: false,
    upgradeReason: 'general' as UpgradeReason,
    isTyping: false,
    lastUserMessageTimestamp: 0,
    setVoiceOverlayOpen: (isVoiceOverlayOpen) => set({ isVoiceOverlayOpen }),
    setUpgradeModalOpen: (isUpgradeModalOpen, isExplicitGateOrReason = false) => {
        const reason: UpgradeReason = !isUpgradeModalOpen
            ? 'general'
            : typeof isExplicitGateOrReason === 'string'
                ? isExplicitGateOrReason
                : (isExplicitGateOrReason ? 'explicit' : 'general');
        set({ isUpgradeModalOpen, isExplicitGate: reason === 'explicit', upgradeReason: reason });
    },
    openUpgrade: (reason) => set({ isUpgradeModalOpen: true, isExplicitGate: reason === 'explicit', upgradeReason: reason }),
    unlockVoice: () => set({ isVoiceUnlocked: true }),
    setTyping: (isTyping) => set({ isTyping }),
    updateMessageMetadata: (id, metadata) => {
        let dbIdToUpdate: string | undefined = undefined;
        let persistableMetadata: any = {};

        const cleanMeta = { ...metadata };
        if (cleanMeta.imageUrl) cleanMeta.imageUrl = sanitizeMediaUrl(cleanMeta.imageUrl);
        if (cleanMeta.videoUrl) cleanMeta.videoUrl = sanitizeMediaUrl(cleanMeta.videoUrl);

        set((state) => {
            const msg = state.messages.find(m => m.id === id);
            const currentMeta = msg?.metadata || {};
            const dbId = cleanMeta?.dbId || currentMeta.dbId;
            
            const mergedMeta = { ...currentMeta, ...cleanMeta };
            // Only flush media/state properties to DB metadata. Never persist ephemeral UI flags
            // (e.g. isGeneratingImage, isGeneratingVideo) to avoid stuck spinners on page reload.
            const keys = ['imageUrl', 'videoUrl', 'imagePrompt', 'imageDescription', 'imageError', 'videoError', 'isResonant', 'mood', 'isNsfw', 'type', 'isQuotaExceeded', 'explicitDowngraded'];
            keys.forEach(k => {
                if (mergedMeta[k] !== undefined) {
                    persistableMetadata[k] = mergedMeta[k];
                }
            });

            if (dbId) {
                dbIdToUpdate = dbId;
            } else {
                const existingPending = pendingDbMetadata.get(id) || {};
                pendingDbMetadata.set(id, { ...existingPending, ...persistableMetadata });
            }

            return {
                messages: state.messages.map((m) => 
                    m.id === id ? { ...m, metadata: { ...m.metadata, ...metadata } } : m
                )
            };
        });

        if (dbIdToUpdate && Object.keys(persistableMetadata).length > 0) {
            import('@/actions/relationship').then(({ updateChatMessageMetadata }) => {
                updateChatMessageMetadata(dbIdToUpdate!, persistableMetadata);
            });
        }
    },
    sendMessage: (content, partnerData) => {
        lastPartnerData = partnerData;
        // Accidental double send (Enter + click, double tap): one chat reply and one photo, not two.
        const sendAt = Date.now();
        if (isDuplicateSend(lastSend, content, sendAt)) {
            console.warn('[Chat] Ignored duplicate send of the same message');
            return;
        }
        lastSend = { content, at: sendAt };
        const imagineMatch = content.match(/^\/imagine\s+(.*)/i);
        
        if (imagineMatch) {
            const prompt = imagineMatch[1];
            const tempId = Date.now().toString();
            set((state) => ({
                messages: [...state.messages, {
                    id: tempId,
                    role: 'user',
                    content: `*[Imagining scene...]*`,
                    createdAt: new Date().toISOString(),
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    type: 'text',
                    metadata: { isGeneratingImage: true }
                }],
                isTyping: true
            }));

            setTimeout(async () => {
                let finalImageUrl = sanitizeMediaUrl(partnerData.imageUrl);
                let finalContent = `*[Shared a generated image]*: ${prompt}`;
                try {
                    const { generateCompanionImageClient } = await import('@/lib/companion-image-client');
                    const imgRes = await generateCompanionImageClient(prompt, {
                        isUserGeneratedScene: true,
                    });
                    
                    if (imgRes.success && imgRes.url) {
                        finalImageUrl = sanitizeMediaUrl(imgRes.url);
                    } else {
                        finalContent = `*[Failed to generate image]*`;
                        if (imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED' || imgRes.error?.includes('quota') || imgRes.error?.includes('Upgrade') || /explicit|nsfw|nude|uncensored/i.test(imgRes.error || '')) {
                            const isExplicit = /explicit|nsfw|nude|uncensored|adult/i.test(prompt) || /explicit|nsfw|nude|uncensored/i.test(imgRes.error || '');
                            get().setUpgradeModalOpen(true, imageUpgradeReason(imgRes.error, isExplicit));
                        }
                    }
                } catch(e) {
                    finalContent = `*[Failed to generate image]*`;
                }

                // Remove temp message
                set((state) => ({
                    messages: state.messages.filter(m => m.id !== tempId)
                }));
                
                // Now trigger standard message flow
                get()._sendMessageInternal(finalContent, { ...partnerData, imageUrl: finalImageUrl, imagePrompt: prompt });
            }, 0);
            return;
        }

        get()._sendMessageInternal(content, partnerData);
    },
    _sendMessageInternal: (content, partnerData = {}) => {
        const safePartnerData = partnerData || {};
        const relState = useRelationshipStore.getState();

        const pData = {
            partnerName: safePartnerData.partnerName || relState.name,
            userName: safePartnerData.userName,
            userBio: safePartnerData.userBio,
            temperament: safePartnerData.temperament,
            humor: safePartnerData.humor,
            style: safePartnerData.style,
            communication: safePartnerData.communication,
            loveLanguage: safePartnerData.loveLanguage,
            innerWorld: safePartnerData.innerWorld,
            fears: safePartnerData.fears,
            aspirations: safePartnerData.aspirations,
            vulnerabilityLevel: safePartnerData.vulnerabilityLevel ?? relState.vulnerabilityLevel ?? 5,
            memories: safePartnerData.memories || relState.memories || [],
            isDisagreement: safePartnerData.isDisagreement ?? relState.isDisagreement,
            disagreementTrigger: safePartnerData.disagreementTrigger || relState.disagreementTrigger,
            isHapticEnabled: safePartnerData.isHapticEnabled,
            intimacyScore: safePartnerData.intimacyScore ?? relState.intimacyScore,
            isEternal: safePartnerData.isEternal ?? relState.isEternal,
            isSingularity: safePartnerData.isSingularity ?? relState.isSingularity,
            isIncarnation: safePartnerData.isIncarnation ?? relState.isIncarnation,
            isAbsolute: safePartnerData.isAbsolute ?? relState.isAbsolute,
            isRetired: safePartnerData.isRetired ?? relState.isRetired,
            isCompanion: safePartnerData.isCompanion ?? relState.isCompanion,
            isIntimateToolConnected: safePartnerData.isIntimateToolConnected ?? relState.isIntimateToolConnected,
            lastIntimateSuggestionDate: safePartnerData.lastIntimateSuggestionDate ?? relState.lastIntimateSuggestionDate,
            isSystemSyncActive: safePartnerData.isSystemSyncActive ?? relState.isSystemSyncActive,
            phaseId: safePartnerData.phaseId ?? relState.phaseId ?? 1,
            memorySummary: safePartnerData.memorySummary || relState.memorySummary,
            longTermMemory: safePartnerData.longTermMemory || relState.longTermMemory,
            physicalDescription: safePartnerData.physicalDescription,
            lifeStory: safePartnerData.lifeStory || relState.lifeStory,
            familyHistory: safePartnerData.familyHistory || relState.familyHistory,
            residence: safePartnerData.residence || relState.residence,
            voiceId: safePartnerData.voice_id || safePartnerData.voiceId || (relState as any).voiceId,
            timezone: safePartnerData.partner_timezone || safePartnerData.timezone || relState.partnerTimezone,
            partner_timezone: safePartnerData.partner_timezone || safePartnerData.timezone || relState.partnerTimezone,
            career: safePartnerData.career,
            hobbies: safePartnerData.hobbies,
            spirituality: safePartnerData.spirituality,
            politics: safePartnerData.politics,
            lifestyle: safePartnerData.lifestyle,
            familyDynamic: safePartnerData.familyDynamic,
            sexualExperience: safePartnerData.sexualExperience,
            secretWound: safePartnerData.secretWound,
            education: safePartnerData.education,
            userHobbies: safePartnerData.userHobbies,
            userLifestyle: safePartnerData.userLifestyle,
            userEducation: safePartnerData.userEducation,
            userSpirituality: safePartnerData.userSpirituality,
            userSexualExperience: safePartnerData.userSexualExperience,
            avatarId: safePartnerData.avatarId || (safePartnerData as any).avatar_id || relState.avatarId,
            avatarGender: safePartnerData.avatarGender || (safePartnerData as any).avatar_gender || relState.avatarGender,
            partnerAge: safePartnerData.partnerAge || safePartnerData.age || relState.partnerAge,
            userGender: safePartnerData.userGender,
            imageUrl: safePartnerData.imageUrl,
            customAvatarUrl: safePartnerData.customAvatarUrl,
            dynamicPartnerProfile: safePartnerData.dynamicPartnerProfile,
            dynamicUserProfile: safePartnerData.dynamicUserProfile,
            avatarGrowthNotes: safePartnerData.avatarGrowthNotes,
            sessionInsights: safePartnerData.sessionInsights,
            lastSessionSummary: safePartnerData.lastSessionSummary,
            lastInteractionDate: safePartnerData.lastInteractionDate || relState.lastInteractionDate,
        };

        const newMessage: Message = {
            id: Date.now().toString(),
            role: 'user',
            content,
            createdAt: new Date().toISOString(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            type: 'text',
            metadata: {
                imageUrl: pData.imageUrl ? sanitizeMediaUrl(pData.imageUrl) : undefined,
                imagePrompt: (safePartnerData as any)?.imagePrompt,
                isGeneratingImage: /\[\s*IMAGE\s*[:\s].*?\]/i.test(content)
            }
        };

        const now = Date.now();
        const isFastTyping = now - get().lastUserMessageTimestamp < 6000;

        const isRegenerate = Boolean((safePartnerData as any)?.__regenerate);
        set((state) => ({
            // Regenerate (message branching): the user message is already in the thread; only the reply is new.
            messages: isRegenerate ? state.messages : [...state.messages, newMessage],
            isTyping: true,
            lastUserMessageTimestamp: now
        }));

        // ── User Image Detection ─────────────────────────────────────────────
        const userImageMatch = content.match(/\[\s*IMAGE\s*[:\s]\s*(.*?)\]/i);
        if (userImageMatch) {
            const userPrompt = userImageMatch[1];
            const companionId = newMessage.id;
            setTimeout(async () => {
                try {
                    const { generateCompanionImageClient } = await import('@/lib/companion-image-client');
                    const { getPortraitById } = await import('@zanmi/core/types/portrait');
                    // We generate a "Shared Vision" of the partner based on user prompt
                    const basePortrait = getPortraitById(pData.avatarId || 'f1', pData.avatarGender || 'f', pData.partnerAge || 24);
                    const portrait = pData.customAvatarUrl ? { ...basePortrait, imageUrl: pData.customAvatarUrl } : basePortrait;
                    const { useUserStore } = await import('@/hooks/useUserStore');
                    const imgRes = await generateCompanionImageClient(userPrompt, {
                        portrait: (portrait as any) || undefined,
                        customAvatarUrl: pData.customAvatarUrl || undefined,
                        physical_description: pData.physicalDescription || undefined,
                        avatarId: pData.avatarId || undefined,
                        avatar_gender: pData.avatarGender
                            || (pData.avatarId?.startsWith('m') ? 'm' : pData.avatarId?.startsWith('nb') ? 'nb' : 'f'),
                        phase_id: pData.phaseId ?? 1,
                        userMessage: content,
                        user_gender: (useUserStore.getState().gender as any) || undefined,
                    });
                    if (!imgRes.success && (imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED' || imgRes.error?.includes('quota') || imgRes.error?.includes('Upgrade') || /explicit|nsfw|nude|uncensored/i.test(imgRes.error || ''))) {
                        const isExplicit = /explicit|nsfw|nude|uncensored|adult/i.test(userPrompt) || /explicit|nsfw|nude|uncensored/i.test(imgRes.error || '');
                        get().setUpgradeModalOpen(true, imageUpgradeReason(imgRes.error, isExplicit));
                    }
                    let result: any;
                    if (imgRes.success && imgRes.url) {
                        result = { imageUrl: imgRes.url, isNsfw: imgRes.isNsfw, engine: imgRes.engine, imageDescription: imgRes.imageDescription };
                        Object.assign(result, freePhotoUiMeta(imgRes, content));
                    } else {
                        let errorMessage = imgRes.error || 'Vision faded...';
                        if (imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED') {
                            errorMessage = "✨ You've used all 5 free images this month! Upgrade to Zanmi+ for unlimited photos.";
                        }
                        result = { imageError: errorMessage, isQuotaExceeded: imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED' };
                    }
                    
                    get().updateMessageMetadata(companionId, { ...result, imagePrompt: userPrompt, isGeneratingImage: false });
                } catch (e: any) {
                    get().updateMessageMetadata(companionId, { isGeneratingImage: false, imageError: e?.message || 'Connection lost' });
                }
            }, 0);
        }

        // Calling real AI via server action
        setTimeout(async () => {
            // Lorebook Integration (SillyTavern style)
            const { entries: loreEntries } = (await import('./useLoreStore')).useLoreStore.getState();
            const activeLore = loreEntries.filter(e => e.isEnabled).map(e => ({ key: e.key, value: e.value }));

            const ctx: Partial<PartnerContext> & { lorebook?: any } = {
                name: pData.partnerName,
                user_name: pData.userName,
                user_bio: pData.userBio,
                temperament: pData.temperament,
                humor: pData.humor,
                style: pData.style,
                communication: pData.communication,
                love_language: pData.loveLanguage,
                inner_world: pData.innerWorld,
                fears: pData.fears,
                aspirations: pData.aspirations,
                vulnerability_level: pData.vulnerabilityLevel || 5,
                memories: pData.memories || [],
                is_disagreement: pData.isDisagreement,
                disagreement_trigger: pData.disagreementTrigger,
                is_haptic_enabled: pData.isHapticEnabled,
                intimacy_score: pData.intimacyScore,
                is_eternal: pData.isEternal,
                is_singularity: pData.isSingularity,
                is_incarnation: pData.isIncarnation,
                is_absolute: pData.isAbsolute,
                is_retired: pData.isRetired,
                is_companion: pData.isCompanion,
                is_intimate_tool_connected: pData.isIntimateToolConnected,
                is_system_sync_active: pData.isSystemSyncActive,
                can_suggest_intimate_tool: (function () {
                    if (!pData.isCompanion) return false;
                    const lastDate = pData.lastIntimateSuggestionDate ? new Date(pData.lastIntimateSuggestionDate).getTime() : 0;
                    const daysSince = (Date.now() - lastDate) / (1000 * 60 * 60 * 24);
                    return pData.isIntimateToolConnected ? daysSince >= 7 : daysSince >= 30;
                })(),
                phase_id: pData.phaseId,
                memory_summary: pData.memorySummary,
                long_term_memory: pData.longTermMemory,
                physical_description: pData.physicalDescription,
                life_story: pData.lifeStory,
                family_history: pData.familyHistory,
                lorebook: activeLore,
                residence: pData.residence,
                partner_timezone: pData.partner_timezone || pData.timezone,
                career: pData.career,
                hobbies: pData.hobbies,
                spirituality: pData.spirituality,
                politics: pData.politics,
                lifestyle: pData.lifestyle,
                family_dynamic: pData.familyDynamic,
                sexual_experience: pData.sexualExperience,
                secret_wound: pData.secretWound,
                education: pData.education,
                user_hobbies: pData.userHobbies,
                user_lifestyle: pData.userLifestyle,
                user_education: pData.userEducation,
                user_spirituality: pData.userSpirituality,
                user_sexual_experience: pData.userSexualExperience,
                avatar_id: pData.avatarId || (pData as any).avatar_id,
                avatar_gender: pData.avatarGender || (pData as any).avatar_gender,
                user_gender: pData.userGender,
                user_image_url: pData.imageUrl,

                // ── Advanced Temporal Logic ─────────────────────────────────
                ...(function() {
                    const timeCtx = buildTimeContext(
                        partnerData.partner_timezone || partnerData.timezone || 'UTC',
                        detectUserTimezone(),
                        partnerData.partnerName,
                        partnerData.userName,
                        partnerData.lastInteractionDate
                    );

                    return {
                        current_time: timeCtx.partnerLocalTime,
                        user_time: timeCtx.userLocalTime,
                        last_interaction: partnerData.lastInteractionDate,
                        user_timezone: detectUserTimezone(),
                        time_behavior_hint: timeCtx.behavioralHint,
                        hours_since_last_interaction: timeCtx.hoursSinceLastInteraction,
                    };
                })(),
                dynamic_partner_profile: partnerData.dynamicPartnerProfile,
                dynamic_user_profile: partnerData.dynamicUserProfile,
                avatar_growth_notes: partnerData.avatarGrowthNotes,
                session_insights: partnerData.sessionInsights,
                last_session_summary: partnerData.lastSessionSummary,
            };

            // Build context: exclude the static greeting and return greetings so they don't eat history slots
            const stateMessages = get().messages;
            const relationshipStore = useRelationshipStore.getState();
            const companionGender = relationshipStore.avatarGender
                || (relationshipStore.avatarId?.startsWith('m') ? 'm' : relationshipStore.avatarId?.startsWith('nb') ? 'nb' : 'f');
            const companionPronoun = companionGender === 'm' ? 'himself' : companionGender === 'nb' ? 'themself' : 'herself';

            const apiMessages = [
                ...stateMessages
                    .filter((m: Message) => !m.metadata?.isGreeting && !m.metadata?.isReturn)
                    .slice(-30) // Last 30 messages for richer conversational continuity
                    .map((m: Message) => {
                        let text = m.content || '';

                        // Retrieve any image prompt/caption from metadata if available
                        // What the delivered photo actually showed (final prompt) beats the planner's tag text.
                        const deliveredDesc = (m.metadata?.imageUrl || m.metadata?.image_url) ? m.metadata?.imageDescription : undefined;
                        const metaPrompt = deliveredDesc || m.metadata?.imagePrompt || m.metadata?.prompt || m.metadata?.caption;
                        const hasMedia = !!(m.metadata?.imageUrl || m.metadata?.image_url || metaPrompt);

                        // Strip functional tags from history — convert to natural dialogue context
                        text = text
                            .replace(/\[\s*IMAGE[\s:][\s\S]*?(?:\]|$)/gi, (match) => {
                                const desc = deliveredDesc || match.replace(/^\[\s*IMAGE[\s:]/i, '').replace(/\]$/, '').trim();
                                const pronoun = m.role === 'assistant' ? ` of ${companionPronoun}` : '';
                                return desc ? `[sent a photo${pronoun}: ${desc}]` : `[sent a photo${pronoun}]`;
                            })
                            .replace(/\[\s*VIDEO\s*\]/gi, '[shared a video]')
                            .replace(/\[\s*EMAIL\s*[:\s][\s\S]*?(?:\]|$)/gi, '[sent an email]')
                            .replace(/\[\s*(?:PDF|DOCUMENT)\s*[:\s][\s\S]*?(?:\]|$)/gi, '[shared a document]')
                            .replace(/\[\s*EXPAND_CAPABILITY\s*[:\s][\s\S]*?(?:\]|$)/gi, '[expanded a capability]')
                            .replace(/\[\s*PROJECT_FEATURE\s*[:\s][\s\S]*?(?:\]|$)/gi, '[registered a project feature]')
                            .replace(/\[NEXT\]/gi, ' ')
                            .replace(/\[SET_RESIDENCE:[^\]]*\]/gi, '')
                            .replace(/\[HAPTICS:\s*(ON|OFF)\]/gi, '')
                            .replace(/\[PULSE:\s*\d+,\s*\d+\]/gi, '')
                            .replace(/\[HEARTBEAT:\s*\d+\]/gi, '')
                            .replace(/\[SENSATION:[^\]]*\]/gi, '')
                            .trim();

                        // If the message had an image attached or generated, ensure the semantic description is present in history
                        const hasPhotoMarker = /\[(?:sent|shared)\s+a\s+photo/i.test(text);
                        if (hasMedia && !hasPhotoMarker) {
                            const desc = metaPrompt ? `: ${metaPrompt}` : '';
                            const pronoun = m.role === 'assistant' ? ` of ${companionPronoun}` : '';
                            const photoTag = m.role === 'assistant'
                                ? `[sent a photo${pronoun}${desc}]`
                                : (metaPrompt ? `[shared a photo: ${metaPrompt}]` : `[shared a photo]`);
                            text = text ? `${photoTag} ${text}` : photoTag;
                        }

                        return {
                            role: m.role as 'user' | 'assistant' | 'system',
                            content: text
                        };
                    })
                    // Remove any entries that became empty after stripping
                    .filter((m: any) => m.content.length > 0),
            ];

            // Guarantee the current user message is the last entry.
            // The store may have committed it already; deduplicate by checking the tail.
            const lastMsg = apiMessages[apiMessages.length - 1];
            if (!lastMsg || lastMsg.role !== 'user' || lastMsg.content !== content) {
                apiMessages.push({ role: 'user', content });
            }

            try {
                const { generateChatResponse } = await import('@/actions/chat');
                const aiResponse = (await generateChatResponse(apiMessages, ctx, 'openrouter')) as any;

                if (aiResponse?.incomingCall && !get().isVoiceOverlayOpen) set({ incomingCall: true });
                if (aiResponse?.hideUserImage) {
                    // Store app blocked the photo the user just sent: drop it from the thread.
                    set((state) => {
                        const msgs = [...state.messages];
                        for (let i = msgs.length - 1; i >= 0; i--) {
                            if (msgs[i].role === 'user' && msgs[i].metadata?.imageUrl) {
                                const { imageUrl: _hidden, ...rest } = msgs[i].metadata || {};
                                msgs[i] = { ...msgs[i], metadata: { ...rest, hiddenInApp: true } };
                                break;
                            }
                        }
                        return { messages: msgs };
                    });
                }
                const responseText = aiResponse?.content || aiResponse?.text;
                let reply = (aiResponse?.success && responseText) ? responseText : getSimulatedReply(ctx, content);
                let totalCostCents = aiResponse?.cost_cents || 0;
                // Neutral "explicit photos off" line from the server; shown at most once per conversation per session.
                let systemNoticeText: string | null = null;
                if (aiResponse?.success && typeof aiResponse?.systemNotice === 'string' && aiResponse.systemNotice) {
                    const { claimExplicitOffNotice } = await import('@/lib/explicit-off-notice');
                    const convKey = `${(ctx as any)?.name || ''}:${(ctx as any)?.avatarId || ''}`;
                    if (claimExplicitOffNotice(convKey)) systemNoticeText = aiResponse.systemNotice;
                }

                // Cut-off completion logic: if the message ends abruptly
                const textWithoutTags = reply
                    .replace(/\[\s*IMAGE[\s:][\s\S]*?(?:\]|$)/gi, '')
                    .replace(/\[\s*VIDEO\s*\]/gi, '')
                    .replace(/\[IMAGE\]/gi, '')
                    .replace(/\[[^\]]+\]/gi, '')
                    .trim();

                const terminalRegex = /([.!?~…—:"'”’»*_)]|\p{Extended_Pictographic})$/u;
                const isCutOff = Boolean(
                    textWithoutTags &&
                    textWithoutTags.length > 50 &&
                    !terminalRegex.test(textWithoutTags)
                );

                if (isCutOff) {
                    console.log(`[Chat AI] Detecting cut-off (${textWithoutTags.length} chars). Requesting continuation...`);
                    const continuationMessages = [
                        ...apiMessages,
                        { role: 'assistant', content: reply },
                        { role: 'user', content: '[Finish your thought naturally in 1 brief sentence starting from the next character. Do not repeat words already said.]' }
                    ];
                    try {
                        const contRes = await generateChatResponse(continuationMessages as any, ctx, 'openrouter') as any;
                        if (contRes.success && contRes.content) {
                            // Join with a space unless the last char of the cut-off was a partial word
                            const joiner = /[a-zA-Z0-9]$/.test(reply) ? "" : " ";
                            reply += joiner + contRes.content;
                            totalCostCents += (contRes.cost_cents || 0);
                        }
                    } catch (e) {
                        console.error("Continuation failed", e);
                    }
                }

                // ── Post-processing: length cap + duplicate sentence removal ──────────
                /**
                 * Strips sentences from a bubble that are semantically close to
                 * a sentence already seen in the same bubble.
                 * "Close" = >60% of words overlap after stop-word removal.
                 */
                const deduplicateSentences = (text: string, maxSentences = 3): string => {
                    // ── Protect special tags before trimming ─────────────────────────
                    // Extract [IMAGE:...], [VIDEO], [EMAIL:...], and [PDF:...] before sentence splitting so the
                    // sentence limiter never cuts them off mid-tag. Re-inject at the end.
                    const tagPlaceholders: string[] = [];
                    const textWithoutTags = text
                        .replace(/\[\s*IMAGE\s*[:\s]\s*[\s\S]*?(?:\]|$)/gi, (match) => {
                            tagPlaceholders.push(match.endsWith(']') ? match : match + ']');
                            return `__TAG_${tagPlaceholders.length - 1}__`;
                        })
                        .replace(/\[\s*VIDEO\s*\]/gi, (match) => {
                            tagPlaceholders.push(match);
                            return `__TAG_${tagPlaceholders.length - 1}__`;
                        })
                        .replace(/\[\s*EMAIL\s*[:\s][\s\S]*?(?:\]|$)/gi, (match) => {
                            tagPlaceholders.push(match.endsWith(']') ? match : match + ']');
                            return `__TAG_${tagPlaceholders.length - 1}__`;
                        })
                        .replace(/\[\s*(?:PDF|DOCUMENT)\s*[:\s][\s\S]*?(?:\]|$)/gi, (match) => {
                            tagPlaceholders.push(match.endsWith(']') ? match : match + ']');
                            return `__TAG_${tagPlaceholders.length - 1}__`;
                        })
                        .replace(/\[\s*EXPAND_CAPABILITY\s*[:\s][\s\S]*?(?:\]|$)/gi, (match) => {
                            tagPlaceholders.push(match.endsWith(']') ? match : match + ']');
                            return `__TAG_${tagPlaceholders.length - 1}__`;
                        })
                        .replace(/\[\s*PROJECT_FEATURE\s*[:\s][\s\S]*?(?:\]|$)/gi, (match) => {
                            tagPlaceholders.push(match.endsWith(']') ? match : match + ']');
                            return `__TAG_${tagPlaceholders.length - 1}__`;
                        });

                    const stopWords = new Set(['i','you','the','a','an','and','or','but','so','it','is','was','are','were','be','been','to','of','in','that','this','with','for','on','at','as','by','have','has','had','not','do','did','will','would','could','should','just','me','my','your','we','us','they','he','she','him','her','its','what','how','when','why','if','up','out','no','yes','oh','well','like','about','really','very','so','now','then','there','here','know','get','got','gonna','want','need']);
                    const keyWords = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 2 && !stopWords.has(w));
                    const overlap = (a: string[], b: string[]) => {
                        const setA = new Set(a);
                        const common = b.filter(w => setA.has(w)).length;
                        return common / Math.max(setA.size, b.length, 1);
                    };

                    const sentences = textWithoutTags.match(/[^.!?]+[.!?]*/g) || [textWithoutTags];
                    const kept: string[] = [];
                    const seenKeyWords: string[][] = [];

                    for (const sentence of sentences) {
                        // Never count placeholder lines against the sentence limit
                        if (/__TAG_\d+__/.test(sentence)) { kept.push(sentence); continue; }
                        if (kept.filter(s => !/__TAG_\d+__/.test(s)).length >= maxSentences) break;

                        const kw = keyWords(sentence);
                        if (kw.length === 0) { kept.push(sentence); continue; }
                        const isDup = seenKeyWords.some(prev => overlap(prev, kw) > 0.6);
                        if (!isDup) {
                            kept.push(sentence);
                            seenKeyWords.push(kw);
                        }
                    }

                    // Re-inject the protected tags back into the result
                    let result = kept.join('').trim();
                    tagPlaceholders.forEach((tag, idx) => {
                        result = result.replace(`__TAG_${idx}__`, tag);
                    });
                    return result;
                };

                /**
                 * Trims a bubble to at most maxWords words, cutting at the last
                 * complete sentence boundary within that limit.
                 * NOTE: Not used in the pipeline — trimming mid-thought is worse than a long reply.
                 * Length control is handled at the prompt (idea-count) level only.
                 */
                // const trimBubble = (text: string, maxWords = 80): string => { ... };

                // Multi-bubble Splitting & Speed Matching
                const replyParts = reply
                    .split(/\[NEXT\]/i)
                    .map((p: string) => deduplicateSentences(p.trim()))
                    .filter(Boolean);

                // Voice mode: no delays — respond immediately like a live call
                const isVoice = get().isVoiceOverlayOpen;
                let cumulativeDelay = isVoice ? 0 : calculateReplyDelay(content, replyParts[0] || "", { ...ctx, isFastTyping });

                // Pre-compute stable message IDs once — shared by the early-fire loop and the forEach
                const baseTs = Date.now();
                const messageIds = replyParts.map((_: string, i: number) => (baseTs + i).toString());

                // ── Pre-fire Image Generation (before typing delay) ─────────────────
                // Find the first part that contains an [IMAGE:] tag and kick off generation
                // immediately so the image is ready (or nearly ready) by the time the text bubble appears.
                let earlyImageMessageId: string | null = null;
                let earlyPromptText: string | null = null;
                for (let i = 0; i < replyParts.length; i++) {
                    // Allow unclosed bracket at end-of-string so LLM-truncated [IMAGE:...] tags are still captured.
                    // Use [\s\S] instead of dotAll flag 's' for ES2017 compatibility.
                    const earlyImageMatch = replyParts[i].match(/\[\s*IMAGE\s*[:\s]\s*([\s\S]*?)(?:\]|$)/i);
                    if (earlyImageMatch) {
                        earlyImageMessageId = messageIds[i];
                        const earlyPrompt = earlyImageMatch[1];
                        earlyPromptText = earlyPrompt;
                        const capturedId = messageIds[i]; // stable closure
                        const capturedIndex = i;
                        const capturedPart = replyParts[i];
                        setTimeout(async () => {
                            try {
                                let dbId = savedMessageDbIds.get(capturedId);
                                if (!dbId) {
                                    try {
                                        const { saveChatMessage } = await import('@/actions/relationship');
                                        const saveRes = await saveChatMessage({
                                            role: 'assistant',
                                            content: capturedPart,
                                            metadata: { isGeneratingImage: true, imagePrompt: earlyPrompt },
                                            cost_cents: capturedIndex === 0 ? totalCostCents : 0,
                                        });
                                        if (saveRes?.success && saveRes.id) {
                                            dbId = String(saveRes.id);
                                            savedMessageDbIds.set(capturedId, dbId);
                                            get().updateMessageMetadata(capturedId, { dbId });
                                        }
                                    } catch (saveErr) {
                                        console.warn('[Chat] Early DB save error:', saveErr);
                                    }
                                }

                                const { generateCompanionImageClient } = await import('@/lib/companion-image-client');
                                const { getPortraitById } = await import('@zanmi/core/types/portrait');
                                const { useUserStore } = await import('@/hooks/useUserStore');
                                const store = useRelationshipStore.getState();
                                const userStore = useUserStore.getState();
                                const basePortrait = getPortraitById(store.avatarId || 'f1', store.avatarGender || 'f', store.partnerAge || 24);
                                const portrait = store.customAvatarUrl ? { ...basePortrait, imageUrl: store.customAvatarUrl } : basePortrait;
                                const imgRes = await generateCompanionImageClient(dbId ? { messageId: dbId, prompt: earlyPrompt } : earlyPrompt, {
                                    avatar_gender: store.avatarGender
                                        || (store.avatarId?.startsWith('m') ? 'm' : store.avatarId?.startsWith('nb') ? 'nb' : 'f'),
                                    portrait: (portrait as any) || undefined,
                                    customAvatarUrl: store.customAvatarUrl || undefined,
                                    physical_description: store.physicalDescription || undefined,
                                    avatarId: store.avatarId || undefined,
                                    phase_id: store.phaseId ?? 1,
                                    userMessage: content,
                                    companionMessage: capturedPart,
                                    user_gender: (userStore.gender as any) || undefined,
                                });
                                if (!imgRes.success && (imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED' || imgRes.error?.includes('quota') || imgRes.error?.includes('Upgrade') || /explicit|nsfw|nude|uncensored/i.test(imgRes.error || ''))) {
                                    const isExplicit = /explicit|nsfw|nude|uncensored|adult/i.test(content) || /explicit|nsfw|nude|uncensored/i.test(imgRes.error || '');
                                    get().setUpgradeModalOpen(true, imageUpgradeReason(imgRes.error, isExplicit));
                                }
                                let result: any;
                                if (imgRes.success && imgRes.url) {
                                    result = { imageUrl: sanitizeMediaUrl(imgRes.url), imagePrompt: earlyPrompt, imageDescription: imgRes.imageDescription, isNsfw: imgRes.isNsfw, engine: imgRes.engine || 'novita' };
                                    Object.assign(result, freePhotoUiMeta(imgRes, content));
                                } else {
                                    let errorMessage = imgRes.error || 'Vision faded...';
                                    if (imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED') {
                                        errorMessage = "✨ You've used all 5 free images this month! Upgrade to Zanmi+ for unlimited photos.";
                                    }
                                    result = { imageError: errorMessage, isQuotaExceeded: imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED' };
                                }

                                // Try updating existing message first (normal path when bubble is already in store)
                                // Match the bubble by its local id OR its DB id (a history sync may have swapped it).
                                const targetId = findImageTargetId(get().messages, capturedId, dbId);
                                if (targetId) {
                                    get().updateMessageMetadata(targetId, { ...result, imagePrompt: earlyPrompt, isGeneratingImage: false });
                                } else {
                                    // Bubble not yet in store — cache result for bake-in at add time
                                    pendingImageResults.set(capturedId, { ...result, imagePrompt: earlyPrompt });
                                }
                            } catch (e: any) {
                                const errorMsg = e?.message || 'Materialization error';
                                const targetId = findImageTargetId(get().messages, capturedId, savedMessageDbIds.get(capturedId));
                                if (targetId) {
                                    get().updateMessageMetadata(targetId, { isGeneratingImage: false, imageError: errorMsg });
                                } else {
                                    pendingImageResults.set(capturedId, { imageError: errorMsg });
                                }
                            }
                        }, 0); // ← Fire immediately, no delay
                        break; // Only one image per response
                    }
                }

                // ── Missing Tag Recovery & Confirmation Fallback ───────────────────
                // If no [IMAGE:] tag was found but either the user requested a photo or the
                // companion's text suggests that a photo was sent/attached, synthesize the tag and fire generation.
                if (!earlyImageMessageId && replyParts.length > 0) {
                    const fullReplyText = replyParts.join(' ');
                    const ASSISTANT_SENT_PHOTO_PATTERNS = [
                        /\b(?:here(?:'s| is)|sending|sent|took|look at|snapped|check out|sharing|shared|attached|showing you|here you go|this is me|wanted to show you|wanted you to see)\b.{0,60}\b(?:pic|pics|photo|photos|selfie|selfies|picture|pictures|image|images|snap|snapshot|portrait|view|outfit|dress)\b/i,
                        /\b(?:look at us|here(?:'s| is) (?:a )?(?:picture|photo|selfie) of us|here(?:'s| is) us|photo of us|picture of the two of us|couple photo|picture of us together|photo of us together)\b/i,
                        /\b(?:hope you (?:like|love) this (?:pic|photo|selfie|picture)|tell me what you think of (?:this )?(?:photo|pic|selfie|picture|outfit))\b/i,
                        /\b(?:snapped this (?:for you|just now|earlier)|took this (?:for you|just now|earlier)|just took a (?:quick )?(?:selfie|photo|picture|snap))\b/i,
                        /\b(?:photo|picture|selfie|snapshot) attached\b/i,
                        /\b(?:just slipped into|changed into|wearing my|dressed up in|put on my)\s+(?:an?|the|my|this)?\s+[a-zA-Z\s\-]{3,30}\b/i
                    ];
                    // Shared list (lib/explicit-intent): 'bare' needs a body word; 'ass'/'sex' only next to photo wording.
                    const EXPLICIT_KEYWORDS = { test: (t: string) => hasExplicitImageKeywords(t) };
                    const COUPLE_KEYWORDS = /\b(us|together|both of us|the two of us|the 2 of us|2 of us|both of us|us two|us 2|couple|with you|with me|cuddling|hugging|kissing|beside each other|side by side|making love|photo of us|pic of us|picture of us|us in a pic|us in a photo|us in a picture)\b/i;

                    const cleanReplyForPhotoDetection = fullReplyText.replace(/\[[^\]]+\]/g, ' ').trim();
                    const assistantSuggestedPhoto = isPhantomPhotoDelivery(cleanReplyForPhotoDetection, content) || ASSISTANT_SENT_PHOTO_PATTERNS.some(pat => pat.test(cleanReplyForPhotoDetection));
                    const userRequestedPhoto = EXPLICIT_KEYWORDS.test(content) || isPhotoRequest(content);

                    if (userRequestedPhoto || assistantSuggestedPhoto) {
                        let targetIdx = replyParts.findIndex((p: string) => ASSISTANT_SENT_PHOTO_PATTERNS.some(pat => pat.test(p.replace(/\[[^\]]+\]/g, ' '))));
                        if (targetIdx === -1) targetIdx = replyParts.length - 1;

                        const targetPart = replyParts[targetIdx];
                        const cleanPartText = targetPart.replace(/\[[^\]]+\]/g, '').trim();
                        const sentences = cleanPartText.split(/[.!?\n]/).map((s: string) => s.trim()).filter((s: string) => s.length > 5);
                        let desc = sentences.find((s: string) => /\b(wearing|sitting|standing|lying|walking|holding|drinking|enjoying|beach|bed|cafe|coffee|dress|skirt|shirt|outfit|outside|morning|night|sunset|room)\b/i.test(s)) || sentences[0] || 'smiling warmly at camera';
                        if (/connection|issue|error|glitch|reconnect|server|try again/i.test(desc)) {
                            desc = 'smiling warmly at camera';
                        }

                        const recentHasCouple = get().messages.slice(-4).some(m => /\[IMAGE:\s*COUPLE:/i.test(m.content || '') || /COUPLE:/i.test(m.metadata?.imagePrompt || ''));
                        const isFriendPhoto = userAsksForFriendPhoto(content);
                        const isCouple = !isFriendPhoto && (COUPLE_KEYWORDS.test(content) || COUPLE_KEYWORDS.test(fullReplyText) || (recentHasCouple && !/solo|just me|only me/i.test(content)));
                        const isExplicit = EXPLICIT_KEYWORDS.test(content) || EXPLICIT_KEYWORDS.test(fullReplyText);

                        let synthesizedPrompt = "";
                        const { planId: fallbackPlanId } = (await import('@/hooks/useUserStore')).useUserStore.getState();
                        const isFreePlan = !fallbackPlanId || fallbackPlanId === 'signal';
                        if (isExplicit && isFreePlan) {
                            // Free users: clothed, suggestive photo (explicit images are Zanmi+ only)
                            synthesizedPrompt = isFriendPhoto
                                ? `FRIENDS: companion with one adult friend, distinct faces, fully clothed, stylish outfits, ${desc.slice(0, 80)}, photorealistic`
                                : isCouple
                                ? `COUPLE: romantic close embrace, user and companion together, fully clothed, stylish outfits, warm candlelight, photorealistic`
                                : `flirty fully-clothed portrait, elegant fitted dress, playful smile, soft warm bedroom lighting, photorealistic`;
                        } else if (isExplicit) {
                            synthesizedPrompt = isFriendPhoto
                                ? `FRIENDS: two consenting adults, companion and one adult friend with a clearly different face, both look 30+, completely unclothed, nude, bare skin, ${desc.slice(0, 80) || 'in a private bedroom'}, photorealistic`
                                : isCouple 
                                ? `COUPLE: intimate passionate moment, user and companion together, natural bare skin, photorealistic`
                                : `uncensored nude portrait, completely unclothed, natural bare skin, detailed body physique, sensual bedroom lighting`;
                        } else if (isFriendPhoto) {
                            synthesizedPrompt = `FRIENDS: companion with one adult friend, distinct faces, fully clothed, ${desc.slice(0, 100)}, candid lifestyle shot, photorealistic`;
                        } else if (isCouple) {
                            synthesizedPrompt = `COUPLE: romantic couple scene, companion and user together, ${desc.slice(0, 100)}, natural lighting, candid shot, photorealistic`;
                        } else {
                            synthesizedPrompt = `aesthetic selfie portrait, ${desc.slice(0, 100)}, soft natural lighting, authentic candid photo, photorealistic`;
                        }

                        // Attach tag to replyPart so downstream renderer and store see it
                        // App-synthesized tag: explicitness comes from the shared list (Zanmi+/admin only).
                        replyParts[targetIdx] = `${replyParts[targetIdx].trim()} [IMAGE: ${withExplicitFlag(synthesizedPrompt, isExplicit && !isFreePlan)}]`;
                        earlyImageMessageId = messageIds[targetIdx];
                        const capturedId = messageIds[targetIdx];
                        const capturedIndex = targetIdx;
                        const capturedPart = replyParts[targetIdx];

                        setTimeout(async () => {
                            try {
                                let dbId = savedMessageDbIds.get(capturedId);
                                if (!dbId) {
                                    try {
                                        const { saveChatMessage } = await import('@/actions/relationship');
                                        const saveRes = await saveChatMessage({
                                            role: 'assistant',
                                            content: capturedPart,
                                            metadata: { isGeneratingImage: true, imagePrompt: synthesizedPrompt },
                                            cost_cents: capturedIndex === 0 ? totalCostCents : 0,
                                        });
                                        if (saveRes?.success && saveRes.id) {
                                            dbId = String(saveRes.id);
                                            savedMessageDbIds.set(capturedId, dbId);
                                            get().updateMessageMetadata(capturedId, { dbId });
                                        }
                                    } catch (saveErr) {
                                        console.warn('[Chat] Early DB save error for synthesized prompt:', saveErr);
                                    }
                                }

                                const { generateCompanionImageClient } = await import('@/lib/companion-image-client');
                                const { getPortraitById } = await import('@zanmi/core/types/portrait');
                                const { useUserStore } = await import('@/hooks/useUserStore');
                                const store = useRelationshipStore.getState();
                                const userStore = useUserStore.getState();
                                const basePortrait = getPortraitById(store.avatarId || 'f1', store.avatarGender || 'f', store.partnerAge || 24);
                                const portrait = store.customAvatarUrl ? { ...basePortrait, imageUrl: store.customAvatarUrl } : basePortrait;
                                earlyPromptText = synthesizedPrompt;
                                const imgRes = await generateCompanionImageClient(dbId ? { messageId: dbId, prompt: synthesizedPrompt } : synthesizedPrompt, {
                                    avatar_gender: store.avatarGender
                                        || (store.avatarId?.startsWith('m') ? 'm' : store.avatarId?.startsWith('nb') ? 'nb' : 'f'),
                                    portrait: (portrait as any) || undefined,
                                    customAvatarUrl: store.customAvatarUrl || undefined,
                                    physical_description: store.physicalDescription || undefined,
                                    avatarId: store.avatarId || undefined,
                                    phase_id: store.phaseId ?? 1,
                                    userMessage: content,
                                    companionMessage: targetPart || fullReplyText,
                                    user_gender: (userStore.gender as any) || undefined,
                                });
                                // Handle quota exceeded - show upgrade modal with upsell message
                                if (!imgRes.success && imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED') {
                                    const isExplicit = /explicit|nsfw|nude|uncensored|adult/i.test(content);
                                    get().setUpgradeModalOpen(true, imageUpgradeReason(imgRes.error, isExplicit));
                                    console.log('[Chat] Free user quota exceeded:', (imgRes as any).upsellMessage);
                                }
                                // Handle other upgrade prompts (legacy quota/explicit messages)
                                else if (!imgRes.success && (imgRes.error?.includes('quota') || imgRes.error?.includes('Upgrade') || /explicit|nsfw|nude|uncensored/i.test(imgRes.error || ''))) {
                                    const isExplicit = /explicit|nsfw|nude|uncensored|adult/i.test(content) || /explicit|nsfw|nude|uncensored/i.test(imgRes.error || '');
                                    get().setUpgradeModalOpen(true, imageUpgradeReason(imgRes.error, isExplicit));
                                }
                                
                                // Build result with quota info for free users
                                let result: any;
                                if (imgRes.success && imgRes.url) {
                                    result = { 
                                        imageUrl: sanitizeMediaUrl(imgRes.url), 
                                        imagePrompt: synthesizedPrompt, 
                                        imageDescription: imgRes.imageDescription,
                                        isNsfw: imgRes.isNsfw, 
                                        engine: imgRes.engine || 'novita' 
                                    };
                                    // Include quota remaining info (and explicit→clothed note flag) for free users
                                    Object.assign(result, freePhotoUiMeta(imgRes, content));
                                } else {
                                    // Error case - show appropriate message
                                    let errorMessage = imgRes.error || 'Vision faded...';
                                    if (imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED') {
                                        errorMessage = "✨ You've used all 5 free images this month! Upgrade to Zanmi+ for unlimited photos.";
                                    }
                                    result = { 
                                        imageError: errorMessage,
                                        isQuotaExceeded: imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED'
                                    };
                                }

                                // Match the bubble by its local id OR its DB id (a history sync may have swapped it).
                                const targetId = findImageTargetId(get().messages, capturedId, dbId);
                                if (targetId) {
                                    get().updateMessageMetadata(targetId, { ...result, imagePrompt: synthesizedPrompt, isGeneratingImage: false });
                                } else {
                                    // Bubble not yet in store — cache result for bake-in at add time
                                    pendingImageResults.set(capturedId, { ...result, imagePrompt: synthesizedPrompt });
                                }
                            } catch (e: any) {
                                const errorMsg = e?.message || 'Materialization error';
                                const targetId = findImageTargetId(get().messages, capturedId, savedMessageDbIds.get(capturedId));
                                if (targetId) {
                                    get().updateMessageMetadata(targetId, { isGeneratingImage: false, imageError: errorMsg });
                                } else {
                                    pendingImageResults.set(capturedId, { imageError: errorMsg });
                                }
                            }
                        }, 0);
                    }
                }

                replyParts.forEach((part: string, index: number) => {
                    // Use pre-computed stable ID — matches earlyImageMessageId exactly
                    const messageId = messageIds[index];
                    
                    setTimeout(async () => {
                        // High impact intimacy detection on monumental commitments only (not routine affection)
                        const lowerPart = part.toLowerCase();
                        const HIGH_INTIMACY_KEYWORDS = [
                            'will you marry me', 'i marry you', 'i vow my life to you',
                            'eternal vow accepted', 'pledge my entire existence to you',
                            'forever and always until my last breath'
                        ];
                        const IntimacyDetected = HIGH_INTIMACY_KEYWORDS.some(k => lowerPart.includes(k));

                        const meta: any = {};
                        if (systemNoticeText && index === replyParts.length - 1) {
                            meta.systemNotice = systemNoticeText;
                        }
                        if (IntimacyDetected) {
                            meta.isHighIntimacy = true;
                            meta.mood = 'vulnerable';
                        }
                        
                        // Parallel Image & Video Generation (Robust Regex)
                        const imageTagMatch = part.match(/\[\s*IMAGE\s*[:\s]\s*(.*?)\]/i);
                        const imagePrompt = imageTagMatch ? imageTagMatch[1] : null;
                        const videoTagMatch = part.match(/\[\s*VIDEO\s*\]/i);
                        const videoRequested = !!videoTagMatch;

                        // Haptic Control Logic (AI Agency)
                        const hapticMatch = part.match(/\[HAPTICS:\s*(ON|OFF)\]/i);
                        if (hapticMatch) {
                            const enabled = hapticMatch[1].toUpperCase() === 'ON';
                            (async () => {
                                const settings = (await import('./useSettingsStore')).useSettingsStore.getState();
                                settings.setHaptics(enabled);
                                // Visual & Tactile feedback if connector is active
                                if (enabled && useHardwareStore.getState().isConnected) {
                                    useHardwareStore.getState().triggerPulse(100, 1500);
                                }
                            })();
                        }

                        const pulseMatch = part.match(/\[PULSE:\s*(\d+),\s*(\d+)\]/i);
                        if (pulseMatch) {
                            const intensity = parseInt(pulseMatch[1]);
                            const duration = parseInt(pulseMatch[2]);
                            useHardwareStore.getState().triggerPulse(intensity, duration);
                        }

                        const heartbeatMatch = part.match(/\[HEARTBEAT:\s*(\d+)\]/i);
                        if (heartbeatMatch) {
                            const bpm = parseInt(heartbeatMatch[1]);
                            if (bpm > 0) {
                                useHardwareStore.getState().startHeartbeat(bpm);
                            } else {
                                useHardwareStore.getState().stopHeartbeat();
                            }
                        }

                        const sensationMatch = part.match(/\[SENSATION:\s*(.*?),\s*(\d+),\s*(\d+)\]/i);
                        if (sensationMatch) {
                            const pattern = sensationMatch[1].trim();
                            const intensity = parseInt(sensationMatch[2]);
                            const duration = parseInt(sensationMatch[3]);
                            useHardwareStore.getState().triggerPattern(pattern, intensity, duration);
                        }

                        // [TOY: pattern, intensity, duration] — avatar-controlled device command
                        const toyMatch = part.match(/\[TOY:\s*STOP\]/i);
                        if (toyMatch) {
                            useHardwareStore.getState().triggerPulse(0, 0);
                        }
                        const toyPatternMatch = part.match(/\[TOY:\s*(PULSE|WAVE|CLIMAX),\s*(\d+),\s*(\d+)\]/i);
                        if (toyPatternMatch) {
                            const pattern = toyPatternMatch[1].trim();
                            const intensity = parseInt(toyPatternMatch[2]);
                            const duration = parseInt(toyPatternMatch[3]);
                            useHardwareStore.getState().triggerPattern(pattern, intensity, duration);
                        }

                        // Residence & Timezone Tracking
                        const residenceMatch = part.match(/\[SET_RESIDENCE:\s*(.*?)\]/i);
                        if (residenceMatch) {
                            const args = residenceMatch[1].split(',').map(s => s.trim());
                            const store = useRelationshipStore.getState();
                            const city = args[0];
                            const country = args[1] || '';
                            const residence = `${city}${country ? `, ${country}` : ''}`;
                            
                            // Automatically resolve timezone if not provided/invalid
                            const resolvedTz = args[2] || getTimezoneFromLocation(residence, detectUserTimezone());
                            
                            if (city) store.setResidence(residence);
                            store.setIdentity(store.name, store.avatarId, store.avatarGender, store.partnerAge, resolvedTz);
                            
                            // PERSIST Location & Timezone IMMEDIATELY to DB context modal for flow
                            import('@/actions/chat').then(({ updatePartnerSettings }) => {
                                updatePartnerSettings({ 
                                    residence,
                                    partner_timezone: resolvedTz 
                                });
                            });
                        }

                        // Living Profile — LEARN_USER
                        const learnUserMatches = part.matchAll(/\[LEARN_USER:\s*(.*?)=(.*?)\]/gi);
                        for (const match of learnUserMatches) {
                            const key = match[1].trim();
                            const val = match[2].trim();
                            useRelationshipStore.getState().updateDynamicProfile('user', key, val);
                            import('@/actions/relationship').then(({ updateDynamicProfile }) => {
                                updateDynamicProfile('user', { [key]: val });
                            });
                        }

                        // Living Profile — LEARN_PARTNER
                        const learnPartnerMatches = part.matchAll(/\[LEARN_PARTNER:\s*(.*?)=(.*?)\]/gi);
                        for (const match of learnPartnerMatches) {
                            const key = match[1].trim();
                            const val = match[2].trim();
                            useRelationshipStore.getState().updateDynamicProfile('partner', key, val);
                            import('@/actions/relationship').then(({ updateDynamicProfile }) => {
                                updateDynamicProfile('partner', { [key]: val });
                            });
                        }

                        // Living Profile — AVATAR_GROWS
                        const avatarGrowsMatch = part.match(/\[AVATAR_GROWS:\s*(.*?)\]/i);
                        if (avatarGrowsMatch) {
                            const narrative = avatarGrowsMatch[1].trim();
                            const currentNotes = useRelationshipStore.getState().avatarGrowthNotes;
                            const updated = currentNotes ? `${currentNotes}\n- ${narrative}` : `- ${narrative}`;
                            useRelationshipStore.setState({ avatarGrowthNotes: updated });
                            import('@/actions/relationship').then(({ updateAvatarGrowthNotes }) => {
                                updateAvatarGrowthNotes(updated);
                            });
                        }

                        // Companion Email & PDF Document Actions
                        const emailMatch = part.match(/\[\s*EMAIL\s*[:\s]\s*([\s\S]*?)(?:\]|$)/i);
                        let emailSubject: string | null = null;
                        let emailBody: string | null = null;
                        if (emailMatch) {
                            const raw = emailMatch[1].trim();
                            const pipeIdx = raw.indexOf('|');
                            if (pipeIdx !== -1) {
                                emailSubject = raw.slice(0, pipeIdx).trim();
                                emailBody = raw.slice(pipeIdx + 1).trim();
                            } else {
                                emailSubject = 'A letter for you';
                                emailBody = raw;
                            }
                        }

                        const docMatch = part.match(/\[\s*(?:PDF|DOCUMENT)\s*[:\s]\s*([\s\S]*?)(?:\]|$)/i);
                        let docTitle: string | null = null;
                        let docContent: string | null = null;
                        if (docMatch) {
                            const rawDoc = docMatch[1].trim();
                            const pipeIdx = rawDoc.indexOf('|');
                            if (pipeIdx !== -1) {
                                docTitle = rawDoc.slice(0, pipeIdx).trim();
                                docContent = rawDoc.slice(pipeIdx + 1).trim();
                            } else {
                                docTitle = 'Document';
                                docContent = rawDoc;
                            }
                            meta.document = {
                                title: docTitle,
                                content: docContent,
                                type: 'pdf',
                                createdAt: new Date().toISOString()
                            };
                        }

                        if (emailBody) {
                            meta.emailSent = {
                                subject: emailSubject || 'A letter for you',
                                hasAttachment: !!docMatch,
                                timestamp: new Date().toISOString()
                            };
                            (async () => {
                                try {
                                    const { sendCompanionEmailToUser } = await import('@/actions/companion-email');
                                    await sendCompanionEmailToUser({
                                        subject: emailSubject || 'A letter from your companion',
                                        body: emailBody,
                                        attachPdf: !!docMatch,
                                        pdfTitle: docTitle || undefined,
                                        pdfContent: docContent || undefined
                                    });
                                } catch (mailErr) {
                                    console.error('[Companion Email] Error dispatching email:', mailErr);
                                }
                            })();
                        }

                        // Companion Capability Expansion Handling
                        const capMatch = part.match(/\[\s*EXPAND_CAPABILITY\s*[:\s]\s*([\s\S]*?)(?:\]|$)/i);
                        if (capMatch) {
                            const rawCap = capMatch[1].trim();
                            const pipeIdx = rawCap.indexOf('|');
                            const capName = pipeIdx !== -1 ? rawCap.slice(0, pipeIdx).trim() : 'Expanded Capability';
                            const capInstructions = pipeIdx !== -1 ? rawCap.slice(pipeIdx + 1).trim() : rawCap;
                            meta.capabilityExpanded = {
                                name: capName,
                                instructions: capInstructions,
                                timestamp: new Date().toISOString()
                            };
                            (async () => {
                                try {
                                    const { expandCompanionCapability } = await import('@/actions/companion-capabilities');
                                    await expandCompanionCapability({
                                        name: capName,
                                        instructions: capInstructions
                                    });
                                } catch (capErr) {
                                    console.error('[Companion Capability] Error expanding capability:', capErr);
                                }
                            })();
                        }

                        // Project Feature Addition Handling
                        const featMatch = part.match(/\[\s*PROJECT_FEATURE\s*[:\s]\s*([\s\S]*?)(?:\]|$)/i);
                        if (featMatch) {
                            const rawFeat = featMatch[1].trim();
                            const featParts = rawFeat.split('|').map(s => s.trim());
                            const featureId = featParts[0] || `feature_${Date.now()}`;
                            const featureName = featParts[1] || featureId;
                            const description = featParts[2] || 'New feature requested by Admin in chat.';
                            const allowedTiers = featParts[3] ? featParts[3].split(',').map(t => t.trim().toLowerCase()) : ['soulmate'];
                            const technicalSpec = featParts.slice(4).join('|').trim();

                            meta.projectFeature = {
                                featureId,
                                featureName,
                                description,
                                allowedTiers,
                                technicalSpec,
                                timestamp: new Date().toISOString()
                            };

                            (async () => {
                                try {
                                    const { addProjectFeatureFromAdmin } = await import('@/actions/companion-capabilities');
                                    await addProjectFeatureFromAdmin({
                                        featureId,
                                        featureName,
                                        description,
                                        allowedTiers,
                                        technicalSpec
                                    });
                                } catch (featErr) {
                                    console.error('[Project Feature] Error adding project feature:', featErr);
                                }
                            })();
                        }

                        // Removed SESSION_INSIGHT as per request

                        let cleanPart = part
                            .replace(/\[\s*IMAGE\s*[:\s][\s\S]*?(?:\]|$)/gi, '')
                            .replace(/\[\s*VIDEO\s*\]/gi, '')
                            .replace(/\[\s*EMAIL\s*[:\s][\s\S]*?(?:\]|$)/gi, '')
                            .replace(/\[\s*(?:PDF|DOCUMENT)\s*[:\s][\s\S]*?(?:\]|$)/gi, '')
                            .replace(/\[\s*EXPAND_CAPABILITY\s*[:\s][\s\S]*?(?:\]|$)/gi, '')
                            .replace(/\[\s*PROJECT_FEATURE\s*[:\s][\s\S]*?(?:\]|$)/gi, '')
                            .replace(/\[SET_RESIDENCE:\s*.*?\]/gi, '')
                            .replace(/\[HAPTICS:\s*(ON|OFF)\]/gi, '')
                            .replace(/\[PULSE:\s*\d+,\s*\d+\]/gi, '')
                            .replace(/\[HEARTBEAT:\s*\d+\]/gi, '')
                            .replace(/\[SENSATION:.*?\d+,\s*\d+\]/gi, '')
                            .replace(/\[TOY:\s*(?:STOP|PULSE|WAVE|CLIMAX)(?:,\s*\d+,\s*\d+)?\]/gi, '')
                            .replace(/\[LEARN_USER:\s*.*?=.*?\]/gi, '')
                            .replace(/\[LEARN_PARTNER:\s*.*?=.*?\]/gi, '')
                            .replace(/\[AVATAR_GROWS:\s*.*?\]/gi, '')
                            .replace(/#\.image_caption[^\n]*/gi, '')
                            .replace(/\[\/NEXT\]/gi, '')
                            .replace(/\*[^*]+\*/g, '')
                            .replace(/\([^)]*(?:smiles?|laughs?|sighs?|nods?|looks?|touches?|reaches?)[^)]*\)/gi, '')
                            .trim();

                        if (!cleanPart) {
                            if (featMatch) {
                                cleanPart = "I've registered and added this feature to the project for you.";
                            } else if (capMatch) {
                                cleanPart = "I've registered and integrated this new capability into my abilities.";
                            } else if (docMatch && emailMatch) {
                                cleanPart = "I've sent an email to your inbox with a copy of this document.";
                            } else if (docMatch) {
                                cleanPart = "I've prepared this document for you.";
                            } else if (emailMatch) {
                                cleanPart = "I've sent an email to your inbox.";
                            }
                        }

                        if (imagePrompt || earlyImageMessageId === messageId) {
                            const DESCRIPTION_PATTERNS = [
                                // "Here is/Here's a photo/picture/selfie/snap of me/us <any words until end of sentence>..."
                                /(?:^|[.!?\n]|\s)\s*(?:here(?:'s| is)|this is|attached is|i took|i snapped|sharing|sending)\s+(?:a\s+)?(?:photo|picture|selfie|snapshot|pic|image)\s+of\s+(?:me|myself|us|the two of us|both of us)[^.!?\n]*[.!?:]?\s*/gi,
                                // "Here is/Here's a photo/picture/selfie for you..." or "Here's a photo of me:"
                                /(?:^|[.!?\n]|\s)\s*(?:here(?:'s| is)|this is|attached is|i took|i snapped|sharing|sending)\s+(?:a\s+)?(?:photo|picture|selfie|snapshot|pic|image)(?:\s+of\s+(?:me|myself|us))?(?:\s+(?:for you|just now|i took))?[:.]?\s*$/gi,
                                // "In this photo/picture/selfie/image, I am/we are/you can see..."
                                /(?:^|[.!?\n]|\s)\s*(?:in this (?:photo|picture|selfie|image|shot),?\s*[^.!?\n]*[.!?:]?\s*)/gi,
                                // "I'm wearing ... in this photo/picture/selfie"
                                /(?:^|[.!?\n]|\s)\s*(?:i(?:'m| am) wearing\s+[^.!?\n]*(?:in this (?:photo|picture|selfie)|for you)[.!?:]?\s*)/gi,
                                // Trailing announcements like "Here's a photo:" or "Check this out:"
                                /(?:^|[.!?\n]|\s)\s*(?:here(?:'s| is) (?:a )?(?:photo|picture|selfie|pic|snapshot)|check this out|take a look)[:.]?\s*$/gi,
                            ];
                            for (const p of DESCRIPTION_PATTERNS) {
                                cleanPart = cleanPart.replace(p, '').trim();
                            }
                        }

                        // Image generation was pre-fired above (before typing delay).
                        // Just mark the bubble as isGeneratingImage so the spinner shows
                        // while the early-fired generation resolves.
                        if (imagePrompt) {
                            meta.imagePrompt = imagePrompt;
                            if (earlyImageMessageId === messageId) {
                                meta.isGeneratingImage = true;
                            }
                        } else if (earlyImageMessageId === messageId) {
                            meta.isGeneratingImage = true;
                            if (earlyPromptText) {
                                meta.imagePrompt = earlyPromptText;
                            }
                        }

                        // [VIDEO] — silent feature, fires only on explicit user request
                        // Pipeline: txt2img → img2video (always generate a fresh frame, never rely on history)
                        if (videoRequested) {
                            meta.isGeneratingVideo = true;
                            (async () => {
                                try {
                                    const { generateCompanionImageClient } = await import('@/lib/companion-image-client');
                                    const { getPortraitById } = await import('@zanmi/core/types/portrait');
                                    const store = useRelationshipStore.getState();
                                    const basePortrait = getPortraitById(store.avatarId || 'f1', store.avatarGender || 'f', store.partnerAge || 24);
                                    const portrait = store.customAvatarUrl ? { ...basePortrait, imageUrl: store.customAvatarUrl } : basePortrait;

                                    // Step 1: Use the most recent delivered photo as the first frame (no new still, no re-screening)
                                    const allMessages = get().messages || [];
                                    let publicFrameUrl: string | null = null;
                                    let sourceImagePrompt: string | null = null;
                                    let sourceIsNsfw = false;

                                    for (let i = allMessages.length - 1; i >= 0; i--) {
                                        const m = allMessages[i];
                                        const url = m.metadata?.publicUrl || m.metadata?.imageUrl || m.metadata?.image_url;
                                        if (url && typeof url === 'string' && url.trim().length > 0) {
                                            publicFrameUrl = url;
                                            sourceImagePrompt = typeof m.metadata?.imagePrompt === 'string' ? m.metadata.imagePrompt : null;
                                            sourceIsNsfw = m.metadata?.isNsfw === true;
                                            break;
                                        }
                                    }

                                    const nearbyImgMatch = part.match(/\[\s*IMAGE\s*[:\s]\s*(.*?)\]/i);
                                    const videoImagePrompt = nearbyImgMatch
                                        ? nearbyImgMatch[1]
                                        : cleanPart.slice(0, 200) ||
                                          (portrait ? `${portrait.hair} hair, ${portrait.skin} skin, looking at camera, soft natural light, portrait` : 'portrait, soft light');

                                    // Motion follows what's in the source photo: same scene continued, movement implied by the image.
                                    const sceneForMotion = (publicFrameUrl && sourceImagePrompt ? sourceImagePrompt : videoImagePrompt)
                                        .replace(/\|\s*explicit\s*=\s*true/gi, '')
                                        .replace(/^[A-Z]+:\s*/, '')
                                        .slice(0, 400);
                                    // The server wraps the scene in the editable motion prompt (video_motion / video_motion_explicit blocks).
                                    const sourceIsExplicit = !!publicFrameUrl && (sourceIsNsfw || (!!sourceImagePrompt && /\|\s*explicit\s*=\s*true/i.test(sourceImagePrompt)));

                                    // Step 2: Fallback only if no image exists in history at all
                                    if (!publicFrameUrl) {
                                        console.log('[Video AI] No existing image found in chat history. Generating source photo frame:', videoImagePrompt.slice(0, 80));
                                        const imgRes = await generateCompanionImageClient(videoImagePrompt, {
                                            portrait: (portrait as any) || undefined,
                                            customAvatarUrl: store.customAvatarUrl || undefined,
                                            physical_description: store.physicalDescription || undefined,
                                            avatarId: store.avatarId || undefined,
                                            avatar_gender: store.avatarGender
                                                || (store.avatarId?.startsWith('m') ? 'm' : store.avatarId?.startsWith('nb') ? 'nb' : 'f'),
                                            phase_id: store.phaseId ?? 1,
                                            userMessage: content,
                                            companionMessage: cleanPart || part,
                                        });

                                        if (imgRes.success && imgRes.url) {
                                            get().updateMessageMetadata(messageId, { imageUrl: imgRes.url });
                                            publicFrameUrl = (imgRes as any).publicUrl || imgRes.url;
                                        }
                                    } else {
                                        console.log('[Video AI] Animating most recent generated image frame:', publicFrameUrl?.startsWith('data:') ? `${publicFrameUrl.slice(0, 50)}... (base64 ${publicFrameUrl.length} chars)` : publicFrameUrl);
                                    }

                                    // Step 3: Start a background video job. It keeps running if the app is closed;
                                    // the server writes the clip onto this message when fal finishes.
                                    let dbId: string | undefined;
                                    for (let w = 0; w < 40 && !dbId; w++) {
                                        dbId = get().messages.find(m => m.id === messageId)?.metadata?.dbId;
                                        if (!dbId) await new Promise(r => setTimeout(r, 500));
                                    }
                                    const { startVideoJob, watchVideoJob } = await import('@/lib/video-jobs-client');
                                    const jobRes = await startVideoJob({ imageUrl: publicFrameUrl, scene: sceneForMotion, explicit: sourceIsExplicit, messageId: dbId || null });
                                    if (jobRes.success && jobRes.jobId) {
                                        get().updateMessageMetadata(messageId, { videoJobId: jobRes.jobId });
                                        watchVideoJob(jobRes.jobId, messageId);
                                    } else {
                                        console.warn('[Video AI] Video restricted or failed to start:', jobRes.error);
                                        const isRestricted = !!jobRes.error && /Zanmi\+|restricted|subscribers|upgrade/.test(jobRes.error);
                                        get().updateMessageMetadata(messageId, {
                                            isGeneratingVideo: false,
                                            videoLocked: isRestricted,
                                            videoError: jobRes.error || 'Video moments can only be generated by Zanmi+ subscribers.'
                                        });
                                        if (isRestricted) {
                                            get().setUpgradeModalOpen(true, false);
                                        }
                                    }
                                } catch (e: any) {
                                    console.error('[Video AI] Error:', e?.message);
                                    get().updateMessageMetadata(messageId, { isGeneratingVideo: false, videoError: 'Render error: ' + (e?.message || 'unknown') });
                                }
                            })();
                        }

                        // Bake in any pre-resolved image result (handles the race where generation
                        // completed before this bubble even existed in the store)
                        const pendingImg = pendingImageResults.get(messageId);
                        if (pendingImg) {
                            Object.assign(meta, { ...pendingImg, isGeneratingImage: false });
                            pendingImageResults.delete(messageId);
                        }

                        if (meta.imageUrl) meta.imageUrl = sanitizeMediaUrl(meta.imageUrl);
                        if (meta.videoUrl) meta.videoUrl = sanitizeMediaUrl(meta.videoUrl);

                        const newMessage: Message = {
                            id: messageId,
                            role: 'assistant',
                            content: cleanPart,
                            createdAt: new Date().toISOString(),
                            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                            type: 'text',
                            metadata: Object.keys(meta).length > 0 ? meta : undefined
                        };

                        set((state) => ({
                            messages: [...state.messages, newMessage],
                            isTyping: index < replyParts.length - 1
                        }));

                        // Neural Persistence: Save Assistant Message (static import — reliable on unmount)
                        // The explicit-off notice is session-only UI; don't persist it with the message.
                        const { systemNotice: _sessionNotice, ...persistMeta } = meta;
                        const existingDbId = savedMessageDbIds.get(messageId);

                        if (existingDbId) {
                            get().updateMessageMetadata(messageId, { dbId: existingDbId });

                            // Flush any pending or resolved image/video metadata to DB
                            const currentMsg = get().messages.find(m => m.id === messageId);
                            const currentMeta = currentMsg?.metadata || {};
                            const pendingMeta = pendingDbMetadata.get(messageId) || {};
                            const combinedMeta = { ...currentMeta, ...pendingMeta, ...persistMeta };

                            const keysToFlush: Record<string, any> = {};
                            ['imageUrl', 'videoUrl', 'imagePrompt', 'imageDescription', 'isNsfw', 'imageError', 'videoError', 'type', 'document', 'emailSent', 'capabilityExpanded', 'projectFeature', 'isQuotaExceeded', 'explicitDowngraded'].forEach(k => {
                                if (combinedMeta[k] !== undefined) {
                                    keysToFlush[k] = combinedMeta[k];
                                }
                            });

                            if (Object.keys(keysToFlush).length > 0) {
                                import('@/actions/relationship').then(({ updateChatMessageMetadata }) => {
                                    updateChatMessageMetadata(existingDbId, keysToFlush);
                                });
                            }
                            pendingDbMetadata.delete(messageId);
                            savedMessageDbIds.delete(messageId);
                        } else {
                            saveChatMessage({ 
                                role: 'assistant', 
                                content: cleanPart,
                                metadata: Object.keys(persistMeta).length > 0 ? persistMeta : undefined,
                                cost_cents: index === 0 ? totalCostCents : 0
                            }).then((saveRes) => {
                                if (saveRes?.success && saveRes.id) {
                                    get().updateMessageMetadata(messageId, { dbId: saveRes.id });

                                    // Flush any pending or resolved image/video metadata to DB now that dbId is available
                                    const currentMsg = get().messages.find(m => m.id === messageId);
                                    const currentMeta = currentMsg?.metadata || {};
                                    const pendingMeta = pendingDbMetadata.get(messageId) || {};
                                    const combinedMeta = { ...currentMeta, ...pendingMeta };

                                    const keysToFlush: Record<string, any> = {};
                                    ['imageUrl', 'videoUrl', 'imagePrompt', 'imageDescription', 'isNsfw', 'imageError', 'videoError', 'type', 'document', 'emailSent', 'capabilityExpanded', 'projectFeature', 'isQuotaExceeded', 'explicitDowngraded'].forEach(k => {
                                        if (combinedMeta[k] !== undefined) {
                                            keysToFlush[k] = combinedMeta[k];
                                        }
                                    });

                                    if (Object.keys(keysToFlush).length > 0) {
                                        import('@/actions/relationship').then(({ updateChatMessageMetadata }) => {
                                            updateChatMessageMetadata(saveRes.id, keysToFlush);
                                        });
                                    }
                                    pendingDbMetadata.delete(messageId);
                                }
                            });
                        }

                        // ── Hierarchical Memory System ───────────────────────────
                        sessionExchangeCount++;

                        // Every 5 partner exchanges: revise micro context
                        if (sessionExchangeCount > 0 && sessionExchangeCount % MICRO_UPDATE_EVERY === 0) {
                            const recent = get().messages
                                .filter(m => !m.metadata?.isGreeting)
                                .slice(-MICRO_UPDATE_EVERY * 2)
                                .map(m => ({ role: m.role, content: m.content }));
                            if (recent.length >= 2) {
                                console.log('[Memory] Triggering micro context update at session exchange:', sessionExchangeCount);
                                updateMicroContext(
                                    recent,
                                    ctx.name || 'Partner',
                                    ctx.user_name || 'User'
                                ).catch(e => console.warn('[Memory] Micro update failed:', e));
                            }
                        }

                        // Every 200 messages in total relationship history: lock macro + synthesize meta
                        const lifetimeMsgCount = useRelationshipStore.getState().totalMessagesCount || get().messages.length;
                        if (lifetimeMsgCount > 0 && lifetimeMsgCount % MACRO_LOCK_AT === 0) {
                            lockMacroAndUpdateMeta(
                                ctx.name || 'Partner',
                                ctx.user_name || 'User'
                            ).catch(e => console.warn('[Memory] Macro lock failed:', e));
                        }

                        // ONE-TIME VISUAL DNA ANALYSIS (If missing)
                        if (!useRelationshipStore.getState().physicalDescription && partnerData.avatarId) {
                            (async () => {
                                const { analyzeAvatarVisualDNA, updatePartnerSettings } = await import('@/actions/chat');
                                const res = await analyzeAvatarVisualDNA(partnerData.avatarId);
                                if (res.success && res.dna) {
                                    useRelationshipStore.getState().setPhysicalDescription(res.dna);
                                    updatePartnerSettings({ physical_description: res.dna });
                                }
                            })();
                        }

                    }, cumulativeDelay);

                    // Calculate delay for the NEXT bubble (skip in voice mode)
                    if (!isVoice && index < replyParts.length - 1) {
                        const nextPart = replyParts[index+1];
                        cumulativeDelay += calculateReplyDelay("...", nextPart, { ...ctx, isFastTyping }) + 600; // Extra pause for "read" time
                    }
                });

            } catch (err: any) {
                console.error("[Chat Flow Error]:", err);
                set({ isTyping: false });
                if (typeof window !== 'undefined' && (err?.message?.includes('Server Action') || err?.message?.includes('deployment'))) {
                    console.warn('[Chat AI] New deployment detected, refreshing page...');
                    window.location.reload();
                    return;
                }
                get().receiveMessage(getSimulatedReply(ctx, content));
            }
        }, 500);
    },
    receiveMessage: (content, metadata) => {
        const sanitizedMeta = metadata ? { ...metadata } : undefined;
        if (sanitizedMeta?.imageUrl) sanitizedMeta.imageUrl = sanitizeMediaUrl(sanitizedMeta.imageUrl);
        if (sanitizedMeta?.videoUrl) sanitizedMeta.videoUrl = sanitizeMediaUrl(sanitizedMeta.videoUrl);

        const newMessage: Message = {
            id: Date.now().toString(),
            role: 'assistant',
            content,
            createdAt: new Date().toISOString(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            type: 'text',
            metadata: sanitizedMeta
        };
        set((state) => ({
            messages: [...state.messages, newMessage],
            isTyping: false
        }));

        // Narrative Haptics: Trigger pulse for high-intimacy messages
        if (metadata?.isHighIntimacy) {
            useHardwareStore.getState().triggerPulse(80, 800);
        } else if (metadata?.mood === 'vulnerable' || metadata?.mood === 'hurt') {
            useHardwareStore.getState().triggerPulse(40, 400);
        }
    },
    regenerateMessageImage: async (messageId: string, customPrompt?: string): Promise<boolean> => {
        const msg = get().messages.find(m => m.id === messageId);
        if (!msg) return false;
        const allMsgs = get().messages;
        const msgIdx = allMsgs.findIndex(m => m.id === messageId);
        const retryUserMessage = allMsgs.slice(0, Math.max(0, msgIdx)).reverse().find(m => m.role === 'user')?.content || undefined;

        let prompt = customPrompt || msg.metadata?.prompt || msg.metadata?.imagePrompt;
        if (!prompt) {
            const match = msg.content.match(/\[\s*IMAGE\s*[:\s]\s*([\s\S]*?)(?:\]|$)/i);
            if (match) {
                prompt = match[1];
            } else {
                const cleanText = msg.content.replace(/\[[^\]]+\]/g, '').trim();
                const sentences = cleanText.split(/[.!?\n]/).map((s: string) => s.trim()).filter((s: string) => s.length > 5);
                const desc = sentences.find((s: string) => /\b(wearing|sitting|standing|lying|walking|holding|drinking|enjoying|beach|bed|cafe|coffee|dress|skirt|shirt|outfit|outside|morning|night|sunset|room)\b/i.test(s)) || sentences[0] || 'smiling warmly at camera';
                prompt = `aesthetic portrait, ${desc.slice(0, 100)}, soft natural lighting, photorealistic`;
            }
        }

        // Set generating state in UI
        get().updateMessageMetadata(messageId, { isGeneratingImage: true, imageError: undefined });

        try {
            const { generateCompanionImageClient } = await import('@/lib/companion-image-client');
            const { getPortraitById } = await import('@zanmi/core/types/portrait');
            const { useUserStore } = await import('@/hooks/useUserStore');
            const store = useRelationshipStore.getState();
            const userStore = useUserStore.getState();
            const basePortrait = getPortraitById(store.avatarId || 'f1', store.avatarGender || 'f', store.partnerAge || 24);
            const portrait = store.customAvatarUrl ? { ...basePortrait, imageUrl: store.customAvatarUrl } : basePortrait;

            const dbId = msg.metadata?.dbId || (msg.id.length <= 15 ? msg.id : undefined);
            const imgRes = await generateCompanionImageClient(dbId ? { messageId: dbId, prompt } : prompt, {
                avatar_gender: store.avatarGender
                    || (store.avatarId?.startsWith('m') ? 'm' : store.avatarId?.startsWith('nb') ? 'nb' : 'f'),
                portrait: (portrait as any) || undefined,
                customAvatarUrl: store.customAvatarUrl || undefined,
                physical_description: store.physicalDescription || undefined,
                avatarId: store.avatarId || undefined,
                phase_id: store.phaseId ?? 1,
                // Retry/regenerate: pass the user message this photo answered so the server sees the original request
                // (solo vs couple, explicit intent) instead of only the companion's reply.
                userMessage: retryUserMessage,
                companionMessage: msg.content,
                user_gender: (userStore.gender as any) || undefined,
            });

            if (imgRes.success && imgRes.url) {
                const updateMeta: any = {
                    imageUrl: imgRes.url,
                    isGeneratingImage: false,
                    imageError: undefined,
                    engine: imgRes.engine || 'novita',
                    ...(imgRes.imageDescription ? { imageDescription: imgRes.imageDescription } : {}),
                };
                updateMeta.isQuotaExceeded = false;
                Object.assign(updateMeta, freePhotoUiMeta(imgRes));
                get().updateMessageMetadata(messageId, updateMeta);
                return true;
            } else {
                if (imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED' || imgRes.error?.includes('quota') || imgRes.error?.includes('Upgrade') || /explicit|nsfw|nude|uncensored/i.test(imgRes.error || '')) {
                    const isExplicit = /explicit|nsfw|nude|uncensored|adult/i.test(prompt) || /explicit|nsfw|nude|uncensored/i.test(imgRes.error || '');
                    get().setUpgradeModalOpen(true, imageUpgradeReason(imgRes.error, isExplicit));
                }
                let errorMessage = imgRes.error || 'Failed to generate photo. Tap to retry.';
                if (imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED') {
                    errorMessage = "✨ You've used all 5 free images this month! Upgrade to Zanmi+ for unlimited photos.";
                }
                get().updateMessageMetadata(messageId, {
                    isGeneratingImage: false,
                    imageError: errorMessage,
                    isQuotaExceeded: imgRes.error === 'IMAGE_GENERATION_QUOTA_EXCEEDED'
                });
                return false;
            }
        } catch (e: any) {
            get().updateMessageMetadata(messageId, {
                isGeneratingImage: false,
                imageError: e?.message || 'Generation error. Tap to retry.'
            });
            return false;
        }
    },
    setMessages: (messages) => set({ messages }),
    resetMessages: () => set({ messages: [] }),
    }),
    {
        name: 'zanmi-chat-cache',
        partialize: (state) => ({
            messages: state.messages
                .filter((m) => !m.metadata?.isGreeting && m.id !== 'greeting')
                .slice(-40),
        }),
    }
));

