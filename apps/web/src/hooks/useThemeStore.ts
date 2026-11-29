import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeType = 'romantic-dark' | 'calm-light' | 'motivational-warm';

interface ThemeState {
    theme: ThemeType;
    setTheme: (theme: ThemeType) => void;
}

export const useThemeStore = create<ThemeState>()(
    persist(
        (set) => ({
            theme: 'romantic-dark',
            setTheme: (theme) => {
                set({ theme });
                if (typeof document !== 'undefined') {
                    document.documentElement.setAttribute('data-theme', theme);
                }
            },
        }),
        {
            name: 'theme-storage',
            onRehydrateStorage: () => (state) => {
                if (state && typeof document !== 'undefined') {
                    document.documentElement.setAttribute('data-theme', state.theme);
                }
            },
        }
    )
);
