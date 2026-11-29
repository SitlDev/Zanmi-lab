import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getUserAbundance, purchaseSyncPack, getFeatureGatesForPlan } from '@/actions/abundance';
import { PackId } from '@/lib/stripe-products';

interface UserState {
    userId: string | null;
    credits: number;
    planId: string | null;
    gender: string | null;
    trialStarted: string | null;
    createdAt: string | null;
    metadata: any | null;
    is_admin: boolean;
    featureGates: Record<string, boolean>;
    isSyncing: boolean;
    syncAbundance: () => Promise<void>;
    addCredits: (amount: number) => void;
    setPlan: (planId: string) => void;
    buyPack: (packId: PackId) => Promise<boolean>;
}

export const useUserStore = create<UserState>()(
    persist(
        (set) => ({
            userId: null,
            credits: 100,
            planId: 'signal', // Free tier by default
            gender: null,
            trialStarted: null,
            createdAt: null,
            metadata: null,
            is_admin: false,
            featureGates: {
                bucket_list: true // Default fallback
            },
            isSyncing: false,

            syncAbundance: async () => {
                set({ isSyncing: true });
                const abundance = await getUserAbundance();
                if (abundance) {
                    const gates = await getFeatureGatesForPlan(abundance.plan_id);
                    set({
                        userId: abundance.userId || null,
                        credits: abundance.credits,
                        planId: abundance.plan_id,
                        gender: abundance.gender || null,
                        trialStarted: abundance.trial_started,
                        createdAt: abundance.created_at || null,
                        metadata: abundance.metadata || null,
                        is_admin: abundance.is_admin ?? false,
                        featureGates: gates || {}
                    });
                }
                set({ isSyncing: false });
            },

            addCredits: (amount) => set((state) => ({ credits: state.credits + amount })),
            setPlan: (planId) => set({ planId }),

            buyPack: async (packId) => {
                const res = await purchaseSyncPack(packId);
                if (res.success) {
                    const abundance = await getUserAbundance();
                    if (abundance) {
                        const gates = await getFeatureGatesForPlan(abundance.plan_id);
                        set({
                            credits: abundance.credits,
                            planId: abundance.plan_id,
                            metadata: abundance.metadata || null,
                            featureGates: gates || {}
                        });
                    }
                    return true;
                }
                return false;
            }
        }),
        {
            name: 'user-abundance-storage',
        }
    )
);
