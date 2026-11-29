import { create } from 'zustand';
import { Letter } from '@zanmi/core/types/letter';

interface LetterState {
    letters: Letter[];
    isLoaded: boolean;
    markAsRead: (id: string) => Promise<void>;
    addLetter: (letter: Omit<Letter, 'id' | 'date' | 'isRead'>) => Promise<void>;
    loadFromDB: () => Promise<void>;
}

export const useLetterStore = create<LetterState>((set, get) => ({
    letters: [],
    isLoaded: false,

    markAsRead: async (id) => {
        set((state) => ({
            letters: state.letters.map((l) => l.id === id ? { ...l, isRead: true } : l),
        }));
        const { markLetterRead } = await import('@/actions/persistence');
        await markLetterRead(id);
    },

    addLetter: async (letter) => {
        const { saveLetter } = await import('@/actions/persistence');
        const res = await saveLetter({
            sender: letter.sender,
            subject: letter.subject ?? '',
            content: letter.content,
            paper_style: letter.paperStyle,
        });

        if (res.success) {
            // Reload from DB to get the server-assigned ID
            await get().loadFromDB();
        }
    },

    loadFromDB: async () => {
        const { getLetters } = await import('@/actions/persistence');
        const data = await getLetters();
        set({
            letters: data.map((d: any) => ({
                id: d.id,
                sender: d.sender as 'partner' | 'user',
                subject: d.subject || '',
                content: d.content,
                date: d.created_at,
                isRead: d.is_read,
                paperStyle: (d.paper_style || 'classic') as 'classic' | 'vintage' | 'minimal' | 'pressed-flower',
            })),

            isLoaded: true,
        });
    },
}));
