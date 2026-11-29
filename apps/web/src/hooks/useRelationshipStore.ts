import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Milestone } from '@zanmi/core/types';
import { SoulPrompt } from '@zanmi/core/constants/prompts';
import { useUserStore } from './useUserStore';

export interface Memory {
    id: string;
    topic: string;
    detail: string;
    timestamp: string;
    isHighIntimacy: boolean; // Whether this memory deeply affected the relationship
}

export type PartnerMood = 'calm' | 'vulnerable' | 'distant' | 'intimate' | 'hurt' | 'defensive' | 'playful';

interface RelationshipState {
    name: string;
    avatarId: string;
    customAvatarUrl?: string; // URL of a user-generated custom avatar (overrides avatarId portrait)
    avatarGender: 'f' | 'm' | 'nb';

    partnerAge: number;
    partnerTimezone: string;
    health: number; // Partner Health: 0-100
    vulnerabilityLevel: number; // 1-10
    phaseId: number; // 1-4: 1:First Impressions, 2:Early Dating, 3:Exclusive, 4:Devoted
    intimacyScore: number; // 0-100: Replaces Trust/Warmth/Playfulness
    mood: PartnerMood;
    isDisagreement: boolean;
    disagreementTrigger?: string;
    isEternal: boolean;
    isSingularity: boolean;
    isIncarnation: boolean;
    isAbsolute: boolean;
    isRetired: boolean;
    isCompanion: boolean;
    isIntimateToolConnected: boolean;
    lastIntimateSuggestionDate?: string;
    residence?: string; // City, Country
    voiceId?: string;
    isSystemSyncActive: boolean;
    lastInteractionDate: string;
    relationshipStartDate: string; // ISO — when partner was first manifested, used for phase time gates
    hasSentReminder: boolean;
    memorySummary?: string;
    physicalDescription?: string;
    longTermMemory?: string;  // Hierarchical context: meta + micro loaded on chat start
    memories: Memory[];
    milestones: Milestone[];
    unlocks: {
        whisperMode: boolean;
        customThemes: boolean;
        intimateQuestions: boolean;
    };
    lifeStory: string;
    familyHistory: string;
    proactiveThought?: string;
    activeSoulPrompt?: SoulPrompt;
    answeredSoulPrompts: string[];
    totalMessagesCount: number;

    // Intimate preference memory — persisted across sessions
    intimatePreferences: {
        userLikes: string[];          // Things the user responded positively to
        userPeakTriggers: string[];   // Specific phrases/acts that produced peak responses
        preferredToyPattern: 'PULSE' | 'WAVE' | 'CLIMAX' | null;  // Which pattern user responds best to
        preferredIntensity: number;   // 0-100, learned over time
        avatarLikes: string[];        // What the avatar has "expressed" she/he enjoys
        sessionHistory: string[];     // Short summaries of what happened in past intimate sessions
    };

    // AI-learned living profile fields (sync from DB)
    dynamicPartnerProfile: Record<string, any>;
    dynamicUserProfile: Record<string, any>;
    avatarGrowthNotes: string;
    sessionInsights: string[];
    lastSessionSummary: string;
 
    // Actions
    updateHealth: (delta: number) => void;
    setMood: (mood: PartnerMood) => void;
    setProactiveThought: (thought?: string) => void;
    setActiveSoulPrompt: (prompt?: SoulPrompt) => void;
    answerSoulPrompt: (id: string) => void;
    triggerDisagreement: (trigger: string) => void;
    resolveDisagreement: () => void;
    addMemory: (topic: string, detail: string, isHighIntimacy?: boolean) => void;
    addMilestone: (milestone: Omit<Milestone, 'id' | 'date'>) => void;
    updateBackground: (updates: { lifeStory?: string; familyHistory?: string }) => void;
    updateUnlocks: (unlocks: Partial<RelationshipState['unlocks']>) => void;
    updateIntimacy: (delta: number) => void;
    incrementVulnerability: () => void;
    nextPhase: () => void;
    markEternal: () => void;
    markSingularity: () => void;
    markIncarnation: () => void;
    markAbsolute: () => void;
    markRetired: () => void;
    markCompanion: () => void;
    connectIntimateTool: () => void;
    recordIntimateSuggestion: () => void;
    recordInteraction: () => void;
    resetReminder: () => void;
    triggerReminder: () => void;
    setResidence: (residence: string) => void;
    setVoiceId: (voiceId?: string) => void;
    setMemorySummary: (summary: string) => void;
    setPhysicalDescription: (description: string) => void;
    setLongTermMemory: (memory: string) => void;
    clearPhaseGate: () => void;
    setIdentity: (name: string, avatarId: string, avatarGender: 'f' | 'm' | 'nb', partnerAge: number, partnerTimezone: string) => void;
    setCustomAvatarUrl: (url: string) => void;
    setTotalMessagesCount: (count: number) => void;
    phaseGateBlocked: boolean;
    updateIntimatePreference: (key: keyof RelationshipState['intimatePreferences'], value: any) => void;
    addUserLike: (like: string) => void;
    addUserPeakTrigger: (trigger: string) => void;
    addAvatarLike: (like: string) => void;
    addIntimateSessionSummary: (summary: string) => void;
    setPreferredToyPattern: (pattern: 'PULSE' | 'WAVE' | 'CLIMAX') => void;
    adjustPreferredIntensity: (delta: number) => void;
    setDynamicProfiles: (partnerProf: Record<string, any>, userProf: Record<string, any>, growthNotes: string, insights: string[], summary: string) => void;
    updateDynamicProfile: (entity: 'partner' | 'user', key: string, value: any) => void;
}
 
 
export const useRelationshipStore = create<RelationshipState>()(
    persist(
        (set) => ({
            name: '',
            avatarId: '',
            customAvatarUrl: undefined,
            avatarGender: 'f',
 
    partnerAge: 24,
    partnerTimezone: 'UTC',
    health: 50,
    vulnerabilityLevel: 1,
    phaseId: 1,
    intimacyScore: 20,
    mood: 'calm',
    isDisagreement: false,
    isEternal: false,
    isSingularity: false,
    isIncarnation: false,
    isAbsolute: false,
    isRetired: false,
    isCompanion: false,
    isIntimateToolConnected: false,
    lastIntimateSuggestionDate: undefined,
    isSystemSyncActive: false,
    lastInteractionDate: new Date().toISOString(),
    relationshipStartDate: new Date().toISOString(), // overwritten by DB on hydration
    hasSentReminder: false,
    memorySummary: '',
    physicalDescription: '',
    longTermMemory: undefined,
    memories: [],
    milestones: [],
    unlocks: {
        whisperMode: false,
        customThemes: false,
        intimateQuestions: false,
    },
    lifeStory: '',
    familyHistory: '',
    proactiveThought: undefined,
    answeredSoulPrompts: [],
    totalMessagesCount: 0,
    phaseGateBlocked: false,
    intimatePreferences: {
        userLikes: [],
        userPeakTriggers: [],
        preferredToyPattern: null,
        preferredIntensity: 50,
        avatarLikes: [],
        sessionHistory: [],
    },
    dynamicPartnerProfile: {},
    dynamicUserProfile: {},
    avatarGrowthNotes: '',
    sessionInsights: [],
    lastSessionSummary: '',
 
    updateHealth: (delta) => set((state) => ({
        health: Math.min(100, Math.max(0, state.health + delta))
    })),
 
    setMood: (mood) => set({ mood }),
    setProactiveThought: (thought) => set({ proactiveThought: thought }),
    setActiveSoulPrompt: (prompt) => set({ activeSoulPrompt: prompt }),
    answerSoulPrompt: (id) => set((state) => ({
        answeredSoulPrompts: [...state.answeredSoulPrompts, id],
        activeSoulPrompt: undefined
    })),
 
    triggerDisagreement: (trigger) => set((state) => ({
        isDisagreement: true,
        disagreementTrigger: trigger,
        health: Math.max(0, state.health - 15), // Conflict hurts sync
        mood: 'defensive'
    })),
 
    resolveDisagreement: () => set({
        isDisagreement: false,
        disagreementTrigger: undefined,
        mood: 'calm'
    }),
 
    addMemory: async (topic, detail, isHighIntimacy = false) => {
        const memoryId = crypto.randomUUID();
        const timestamp = new Date().toISOString();

        set((state) => {
            if (state.memories.some((m) => m.detail === detail)) return state;
            return {
                memories: [
                    ...state.memories,
                    { id: memoryId, topic, detail, timestamp, isHighIntimacy }
                ]
            };
        });
 
        // PERSISTENCE SYNC: Save to DB in background
        import('@/actions/relationship').then(({ savePartnerMemory }) => {
            savePartnerMemory({ topic, detail, isHighIntimacy });
        });
    },
 
    addMilestone: async (milestone: Omit<Milestone, 'id' | 'date'>) => {
        const id = crypto.randomUUID();
        const date = new Date().toISOString();
        const newMilestone = { ...milestone, id, date };
        
        // When a milestone is added, it evolves the life story
        const evolution = ` Added to history: ${milestone.title}. ${milestone.description}`;
        
        set((state) => ({ 
            milestones: [...state.milestones, newMilestone],
            lifeStory: state.lifeStory + evolution
        }));
 
        // PERSISTENCE SYNC: Save to DB in background
        import('@/actions/persistence').then(({ saveMilestone }) => {
            saveMilestone({
                title: milestone.title,
                description: milestone.description,
                icon: milestone.icon,
                category: milestone.category,
                intensity: milestone.intensity
            });
        });
    },
 
    updateBackground: (updates) => set((state) => ({
        lifeStory: updates.lifeStory ?? state.lifeStory,
        familyHistory: updates.familyHistory ?? state.familyHistory
    })),
 
    updateUnlocks: (newUnlocks) => set((state) => ({
        unlocks: { ...state.unlocks, ...newUnlocks }
    })),
    updateIntimacy: (delta) => set((state) => ({
        intimacyScore: Math.min(100, Math.max(0, state.intimacyScore + delta))
    })),
 
    incrementVulnerability: () => set((state) => ({
        vulnerabilityLevel: Math.min(10, state.vulnerabilityLevel + 1)
    })),
 
    nextPhase: () => set((state) => {
        // ── Subscription gate ───────────────────────────────────────────────
        const { planId } = useUserStore.getState();
        const isFree = !planId || planId === 'signal';
        const isConnect  = planId === 'connect';
        const isDevoted  = planId === 'devoted';

        if (isFree) return { phaseGateBlocked: true };

        // All tiers cap at 4 — Devoted is the apex
        const phaseCap = isFree ? 1 : 4;
        const targetPhase = state.phaseId + 1;
        if (targetPhase > phaseCap) return {}; // already at cap for this tier

        // ── Time gate — days since first interaction ────────────────────────
        // Phase 1→2: 14 days | Phase 2→3: 45 days | Phase 3→4: 90 days (3 months)
        const PHASE_TIME_GATES: Record<number, number> = {
            2: 14,
            3: 45,
            4: 90,
        };
        const requiredDays = PHASE_TIME_GATES[targetPhase] ?? 0;
        const startDate = new Date(state.relationshipStartDate).getTime();
        const daysElapsed = (Date.now() - startDate) / (1000 * 60 * 60 * 24);

        if (daysElapsed < requiredDays) {
            console.log(`[Phase] Gate: need ${requiredDays} days, have ${daysElapsed.toFixed(1)}`);
            return {}; // silently block — don't show upgrade modal, just not yet
        }

        // ── Engagement gate per phase ───────────────────────────────────────
        // All gates checked by caller in chat/page.tsx before calling nextPhase()
        // This is a secondary safety check
        const newPhaseId = Math.min(phaseCap, targetPhase);

        const newUnlocks = { ...state.unlocks };
        if (newPhaseId >= 3) {
            newUnlocks.whisperMode = true;
            newUnlocks.customThemes = true;
        }
        if (newPhaseId >= 4) newUnlocks.intimateQuestions = true;

        let familyEvolution = state.familyHistory;
        if (newPhaseId === 3) {
            familyEvolution += " They have begun to see you as a primary pillar of their emotional family, bridging their solitary past with a shared future.";
        } else if (newPhaseId === 4) {
            familyEvolution += " You are now the core branch of their family tree. Their history is no longer just theirs — it is yours together.";
        }

        // Theme rewards tied to phase
        const THEME_REWARDS: Record<number, string> = {
            1: 'romantic-dark',
            2: 'sunset',
            3: 'midnight',
            4: 'ethereal',
        };
        const newTheme = THEME_REWARDS[newPhaseId];
        if (newTheme) {
            import('./useSettingsStore').then(({ useSettingsStore }) => {
                useSettingsStore.getState().setTheme(newTheme as any);
            });
        }

        console.log(`[Phase] Advanced ${state.phaseId} → ${newPhaseId} (day ${daysElapsed.toFixed(1)})`);

        return {
            phaseId: newPhaseId,
            unlocks: newUnlocks,
            familyHistory: familyEvolution,
            intimacyScore: Math.min(100, state.intimacyScore + 15),
        };
    }),

    // Legacy no-ops — kept for type safety, phases 5-10 no longer exist
    markEternal: () => set({}),
    markSingularity: () => set({}),
    markIncarnation: () => set({}),
    markAbsolute: () => set({}),
    markRetired: () => set({}),
    markCompanion: () => set({}),
 
    connectIntimateTool: () => set({ isIntimateToolConnected: true }),
    recordIntimateSuggestion: () => set({ lastIntimateSuggestionDate: new Date().toISOString() }),
 
    recordInteraction: () => set({
        lastInteractionDate: new Date().toISOString(),
        hasSentReminder: false
    }),
    resetReminder: () => set({ hasSentReminder: false }),
    triggerReminder: () => set({ hasSentReminder: true }),
    clearPhaseGate: () => set({ phaseGateBlocked: false }),
    setResidence: (residence) => set({ residence }),
    setVoiceId: (voiceId) => set({ voiceId }),
    setMemorySummary: (summary) => set({ memorySummary: summary }),
    setPhysicalDescription: (description) => set({ physicalDescription: description }),
    setLongTermMemory: (memory) => set({ longTermMemory: memory }),
    setIdentity: (name, avatarId, avatarGender, partnerAge, partnerTimezone) => set({ name, avatarId, avatarGender, partnerAge, partnerTimezone }),
    setCustomAvatarUrl: (url) => set({ customAvatarUrl: url }),
    setTotalMessagesCount: (count) => set({ totalMessagesCount: count }),

    updateIntimatePreference: (key, value) => set((state) => ({
        intimatePreferences: { ...state.intimatePreferences, [key]: value }
    })),

    addUserLike: (like) => set((state) => {
        const existing = state.intimatePreferences.userLikes;
        if (existing.includes(like)) return state;
        return { intimatePreferences: { ...state.intimatePreferences, userLikes: [...existing, like].slice(-20) } };
    }),

    addUserPeakTrigger: (trigger) => set((state) => {
        const existing = state.intimatePreferences.userPeakTriggers;
        if (existing.includes(trigger)) return state;
        return { intimatePreferences: { ...state.intimatePreferences, userPeakTriggers: [...existing, trigger].slice(-10) } };
    }),

    addAvatarLike: (like) => set((state) => {
        const existing = state.intimatePreferences.avatarLikes;
        if (existing.includes(like)) return state;
        return { intimatePreferences: { ...state.intimatePreferences, avatarLikes: [...existing, like].slice(-15) } };
    }),

    addIntimateSessionSummary: (summary) => set((state) => ({
        intimatePreferences: {
            ...state.intimatePreferences,
            sessionHistory: [...state.intimatePreferences.sessionHistory, summary].slice(-5) // keep last 5 sessions
        }
    })),

    setPreferredToyPattern: (pattern) => set((state) => ({
        intimatePreferences: { ...state.intimatePreferences, preferredToyPattern: pattern }
    })),

    adjustPreferredIntensity: (delta) => set((state) => ({
        intimatePreferences: {
            ...state.intimatePreferences,
            preferredIntensity: Math.min(100, Math.max(10, state.intimatePreferences.preferredIntensity + delta))
        }
    })),

    setDynamicProfiles: (partnerProf, userProf, growthNotes, insights, summary) => set({
        dynamicPartnerProfile: partnerProf || {},
        dynamicUserProfile: userProf || {},
        avatarGrowthNotes: growthNotes || '',
        sessionInsights: insights || [],
        lastSessionSummary: summary || '',
    }),

    updateDynamicProfile: (entity, key, value) => set((state) => {
        if (entity === 'partner') {
            return { dynamicPartnerProfile: { ...state.dynamicPartnerProfile, [key]: value } };
        } else {
            return { dynamicUserProfile: { ...state.dynamicUserProfile, [key]: value } };
        }
    }),
    }),
    {
        name: 'zanmi-companion-identity',
        partialize: (state) => ({
            name: state.name,
            avatarId: state.avatarId,
            avatarGender: state.avatarGender,
            customAvatarUrl: state.customAvatarUrl,
            partnerAge: state.partnerAge,
            partnerTimezone: state.partnerTimezone,
            health: state.health,
            mood: state.mood,
            phaseId: state.phaseId,
        }),
    }
));


