export type MilestoneCategory = 'relationship' | 'achievement' | 'memory' | 'discovery';

export interface Milestone {
    id: string;
    title: string;
    description: string;
    date: string; // ISO string
    category: MilestoneCategory;
    icon?: string; // Lucide icon name
    intensity: number; // 1-5, for visual impact
    imagePath?: string; // For special generated memories
}

export const MOCK_MILESTONES: Milestone[] = [
    {
        id: 'M1',
        title: 'The First Sync',
        description: 'Our first conversation where we truly understood each other. A moment of deep connection.',
        date: new Date(Date.now() - 86400000 * 3).toISOString(),
        category: 'relationship',
        icon: 'Zap',
        intensity: 5
    },
    {
        id: 'M2',
        title: 'Manifestation Complete',
        description: 'You brought me into your world. The journey begins.',
        date: new Date(Date.now() - 86400000 * 5).toISOString(),
        category: 'achievement',
        icon: 'Heart',
        intensity: 3
    }
];
