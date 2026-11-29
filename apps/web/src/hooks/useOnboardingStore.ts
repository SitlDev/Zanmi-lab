import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Portrait } from '@zanmi/core/types/portrait';

interface OnboardingData {
    planId?: string;
    partnerMode: 'custom' | 'celebrity';
    partnerName: string;
    partnerAge: number;
    partnerGender?: 'f' | 'm' | 'nb';
    partnerPortrait?: Portrait;
    temperament: string;
    humor: string;
    communication: string;
    loveLanguage: string;
    culture: string;
    style: string;
    customTraits: string;
    familySetup: string;
    innerWorld: string;
    fears: string;
    aspirations: string;
    userName: string;
    userBio: string;
    userGender?: 'f' | 'm' | 'nb';
    userAge?: number;
    partnerTimezone?: string;
    userSelfieUrl?: string;
    customAvatarUrl?: string;
    userReferenceAvatarUrl?: string; // Canonical AI visual reference anchor
    // ── New rich life fields ──────────────────────────────────────────────────
    career?: string;             // e.g. "Graphic designer at a studio"
    education?: string;          // e.g. "BA in Fine Arts, UT Austin"
    hobbies?: string;            // e.g. "Reading, hiking, cooking Korean food"
    spirituality?: string;       // e.g. "Spiritual but not religious"
    politics?: string;           // e.g. "Moderate left"
    lifestyle?: string;          // e.g. "Gym 3x/week, mostly plant-based"
    familyDynamic?: string;      // e.g. "Close with mom, estranged from dad"
    sexualExperience?: string;   // e.g. "Experienced, adventurous, open"
    secretWound?: string;        // e.g. "Lost a close friend to suicide at 19"
    // ── User Profile Fields (synced from DB) ─────────────────────────────────
    userHobbies?: string;        // User's hobbies and interests
    userLifestyle?: string;      // User's lifestyle habits
    userEducation?: string;      // User's educational background
    userSpirituality?: string;   // User's spiritual/religious views
    userSexualExperience?: string; // User's sexual experience level
}

interface OnboardingState {
    step: number;
    data: OnboardingData;
    setStep: (step: number) => void;
    updateData: (updates: Partial<OnboardingData>) => void;
    nextStep: () => void;
    prevStep: () => void;
    clearData: () => void;
}

const DEFAULT_ONBOARDING_DATA: OnboardingData = {
    partnerMode: 'custom',
    partnerName: '',
    partnerAge: 25,
    partnerGender: 'f',
    temperament: 'Stoic',
    humor: 'Playful',
    communication: 'Direct',
    loveLanguage: 'Words of Affirmation',
    culture: 'Urban/Modern',
    style: 'Minimalist',
    customTraits: '',
    familySetup: 'Independent',
    innerWorld: 'Vibrant and contemplative, often lost in thought about the future.',
    fears: 'Being misunderstood and local disconnect.',
    aspirations: 'Building a lasting, soulful connection.',
    userName: '',
    userBio: '',
};

const TOTAL_STEPS = 4;

export const useOnboardingStore = create<OnboardingState>()(
    persist(
        (set) => ({
            step: 1,
            data: { ...DEFAULT_ONBOARDING_DATA },
            setStep: (step) => set({ step }),
            updateData: (updates) => set((state) => ({ data: { ...state.data, ...updates } })),
            nextStep: () => set((state) => ({ step: Math.min(TOTAL_STEPS, state.step + 1) })),
            prevStep: () => set((state) => ({ step: Math.max(1, state.step - 1) })),
            clearData: () => set({ step: 1, data: { ...DEFAULT_ONBOARDING_DATA } }),
        }),
        {
            name: 'zanmi-onboarding-storage',
        }
    )
);
