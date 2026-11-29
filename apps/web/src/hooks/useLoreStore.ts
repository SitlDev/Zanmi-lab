import { create } from 'zustand';
import { saveLoreEntry, updateLoreEntry, deleteLoreEntry, clearLoreEntries, getLoreEntries } from '@/actions/persistence';

export interface LoreEntry {
    id: string;
    key: string;
    value: string;
    isEnabled: boolean;
}

interface LoreState {
    entries: LoreEntry[];
    isLoaded: boolean;
    addEntry: (entry: Omit<LoreEntry, 'id' | 'isEnabled'>) => Promise<void>;
    updateEntry: (id: string, updates: Partial<LoreEntry>) => Promise<void>;
    removeEntry: (id: string) => Promise<void>;
    importSillyTavernLore: (json: any) => Promise<void>;
    clearLore: () => Promise<void>;
    loadFromDB: () => Promise<void>;
}

export const useLoreStore = create<LoreState>((set, get) => ({
    entries: [],
    isLoaded: false,

    addEntry: async (entry) => {
        const res = await saveLoreEntry({ key: entry.key, value: entry.value });
        if (res.success && res.id) {
            set((state) => ({
                entries: [...state.entries, { ...entry, id: res.id!, isEnabled: true }]
            }));
        }
    },

    updateEntry: async (id, updates) => {
        set((state) => ({
            entries: state.entries.map((e) => e.id === id ? { ...e, ...updates } : e)
        }));
        await updateLoreEntry(id, {
            key: updates.key,
            value: updates.value,
            is_enabled: updates.isEnabled
        });
    },

    removeEntry: async (id) => {
        set((state) => ({ entries: state.entries.filter((e) => e.id !== id) }));
        await deleteLoreEntry(id);
    },

    importSillyTavernLore: async (json) => {
        const stEntries = json.entries || json;
        const newEntries: Omit<LoreEntry, 'id' | 'isEnabled'>[] = Object.values(stEntries)
            .map((st: any) => ({
                key: Array.isArray(st.key) ? st.key.join(', ') : (st.key || ""),
                value: st.content || st.comment || "",
            }))
            .filter((e: any) => e.key && e.value) as any;

        const saved: LoreEntry[] = [];
        for (const entry of newEntries) {
            const res = await saveLoreEntry({ key: entry.key, value: entry.value });
            if (res.success && res.id) {
                saved.push({ ...entry, id: res.id, isEnabled: true });
            }
        }
        set((state) => ({ entries: [...state.entries, ...saved] }));
    },

    clearLore: async () => {
        set({ entries: [] });
        await clearLoreEntries();
    },

    loadFromDB: async () => {
        if (get().isLoaded) return;
        const data = await getLoreEntries();
        set({
            entries: data.map((d: any) => ({
                id: d.id,
                key: d.key,
                value: d.value,
                isEnabled: d.is_enabled ?? true,
            })),
            isLoaded: true,
        });
    },
}));
