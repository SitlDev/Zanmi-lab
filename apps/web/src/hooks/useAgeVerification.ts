import { create } from 'zustand';
import { setAgeVerified, getAgeVerificationStatus } from '@/actions/persistence';
import { calculateAgeFromDob, MIN_USER_AGE } from '@/lib/age-policy';

export type AgeVerifyResult = { verified: boolean; error?: 'UNAUTHORIZED' | 'INVALID_DOB' | 'UNDER_MIN_AGE' | 'SERVER_ERROR' };

interface AgeVerificationState {
    isVerified: boolean;
    isLoaded: boolean;
    verify: (dob: string) => Promise<AgeVerifyResult>;
    loadFromDB: () => Promise<void>;
}

export const useAgeVerification = create<AgeVerificationState>((set) => ({
    isVerified: false,
    isLoaded: false,

    verify: async (dob: string) => {
        const age = calculateAgeFromDob(dob);
        if (age === null) return { verified: false, error: 'INVALID_DOB' };
        if (age < MIN_USER_AGE) return { verified: false, error: 'UNDER_MIN_AGE' };
        // The server re-checks the DOB (25+) and persists verification so the gate never shows again on any device.
        const res = await setAgeVerified(age, dob);
        if (!res?.success) return { verified: false, error: res?.error || 'SERVER_ERROR' };
        set({ isVerified: true });
        return { verified: true };
    },

    loadFromDB: async () => {
        const verified = await getAgeVerificationStatus();
        set({ isVerified: verified, isLoaded: true });
    },
}));
