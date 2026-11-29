import { create } from 'zustand';
import { Milestone } from '@zanmi/core/types/milestone';
import { saveMilestone, getMilestones } from '@/actions/persistence';

interface MilestoneState {
    milestones: Milestone[];
    isLoaded: boolean;
    addMilestone: (milestone: Omit<Milestone, 'id' | 'date'>) => Promise<void>;
    loadFromDB: () => Promise<void>;
}

export const useMilestoneStore = create<MilestoneState>((set, get) => ({
    milestones: [],
    isLoaded: false,

    addMilestone: async (milestone) => {
        const res = await saveMilestone({
            title: milestone.title,
            description: milestone.description,
            icon: milestone.icon,
            category: milestone.category,
            intensity: milestone.intensity,
        });

        if (res.success) {
            await get().loadFromDB(); // reload to get server-assigned ID + date
        }
    },

    loadFromDB: async () => {
        const data = await getMilestones();
        set({
            milestones: data.map((d: any) => ({
                id: d.id,
                title: d.title,
                description: d.description,
                icon: d.icon,
                category: (d.category || 'relationship') as 'relationship' | 'achievement' | 'memory' | 'discovery',
                intensity: d.intensity ?? 3,
                date: d.created_at,
            })),
            isLoaded: true,
        });
    },
}));
