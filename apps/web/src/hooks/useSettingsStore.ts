import { create } from 'zustand';
import { saveUserSettings, getUserSettings } from '@/actions/persistence';
import { useRelationshipStore } from './useRelationshipStore';

export type VisualTheme = 'romantic-dark' | 'calm-light' | 'motivational-warm' | 'sunset' | 'midnight' | 'ethereal' | 'celestial' | 'singularity' | 'incarnation' | 'absolute';
export type LoveLanguage = 'Words of Affirmation' | 'Acts of Service' | 'Receiving Gifts' | 'Quality Time' | 'Physical Touch';

interface SettingsState {
    theme: VisualTheme;
    loveLanguage: LoveLanguage;
    isWhisperMode: boolean;
    isHapticEnabled: boolean;
    isSoundscapeEnabled: boolean;
    soundscapeId: string;
    isAutoVisionMemoryEnabled: boolean;
    isRealisticFrictionEnabled: boolean;
    voiceVolume: number;
    ambientVolume: number;
    voiceId: 'nova' | 'shimmer' | 'onyx' | 'fable';
    isLoaded: boolean;
    setTheme: (theme: VisualTheme) => void;
    setLoveLanguage: (language: LoveLanguage) => void;
    setWhisperMode: (enabled: boolean) => void;
    setHaptics: (enabled: boolean) => void;
    setSoundscapeEnabled: (enabled: boolean) => void;
    setSoundscapeId: (id: string) => void;
    setAutoVisionMemoryEnabled: (enabled: boolean) => void;
    setRealisticFrictionEnabled: (enabled: boolean) => void;
    setVolumes: (voice: number, ambient: number) => void;
    setVoiceId: (voiceId: 'nova' | 'shimmer' | 'onyx' | 'fable') => void;
    loadFromDB: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
    theme: 'romantic-dark',
    loveLanguage: 'Words of Affirmation',
    isWhisperMode: false,
    isHapticEnabled: true,
    isSoundscapeEnabled: false,
    soundscapeId: 'rain',
    isAutoVisionMemoryEnabled: true,
    isRealisticFrictionEnabled: true,
    voiceVolume: 0.8,
    ambientVolume: 0.2,
    voiceId: 'nova',
    isLoaded: false,

    setTheme: (theme) => {
        // Enforce phase-based locks for themes
        const THEME_LOCKS: Record<VisualTheme, number> = {
            'romantic-dark': 1,
            'sunset': 2,
            'midnight': 3,
            'ethereal': 4,
            'celestial': 5,
            'singularity': 6,
            'incarnation': 7,
            'absolute': 8,
            'calm-light': 0, // Legacy/Admin
            'motivational-warm': 0
        };

        const { phaseId } = useRelationshipStore.getState();
        const requiredPhase = THEME_LOCKS[theme] || 0;

        if (phaseId < requiredPhase) {
            console.warn(`[Settings] Theme ${theme} is locked until Phase ${requiredPhase}`);
            return;
        }

        set({ theme });
        document.documentElement.setAttribute('data-theme', theme);
        saveUserSettings({ theme });
    },
    setLoveLanguage: (loveLanguage) => {
        set({ loveLanguage });
        saveUserSettings({ love_language: loveLanguage });
    },
    setWhisperMode: (isWhisperMode) => {
        set({ isWhisperMode });
        saveUserSettings({ whisper_mode: isWhisperMode });
    },
    setHaptics: (isHapticEnabled) => {
        set({ isHapticEnabled });
        saveUserSettings({ haptic_enabled: isHapticEnabled });
    },
    setSoundscapeEnabled: (isSoundscapeEnabled) => {
        set({ isSoundscapeEnabled });
        saveUserSettings({ soundscape_enabled: isSoundscapeEnabled });
    },
    setSoundscapeId: (soundscapeId) => {
        set({ soundscapeId });
        saveUserSettings({ soundscape_id: soundscapeId });
    },
    setAutoVisionMemoryEnabled: (isAutoVisionMemoryEnabled) => {
        set({ isAutoVisionMemoryEnabled });
        saveUserSettings({ auto_vision_memory: isAutoVisionMemoryEnabled });
    },
    setRealisticFrictionEnabled: (isRealisticFrictionEnabled) => {
        set({ isRealisticFrictionEnabled });
        saveUserSettings({ realistic_friction: isRealisticFrictionEnabled });
    },
    setVolumes: (voiceVolume, ambientVolume) => {
        set({ voiceVolume, ambientVolume });
        saveUserSettings({ voice_volume: voiceVolume, ambient_volume: ambientVolume });
    },
    setVoiceId: (voiceId) => {
        set({ voiceId });
        saveUserSettings({ voice_id: voiceId });
    },

    loadFromDB: async () => {
        if (get().isLoaded) return;
        const data = await getUserSettings();
        if (data) {
            set({
                theme: data.theme || 'romantic-dark',
                loveLanguage: data.love_language || 'Words of Affirmation',
                isWhisperMode: data.whisper_mode ?? false,
                isHapticEnabled: data.haptic_enabled ?? true,
                isSoundscapeEnabled: data.soundscape_enabled ?? false,
                soundscapeId: data.soundscape_id || 'rain',
                isAutoVisionMemoryEnabled: data.auto_vision_memory ?? true,
                isRealisticFrictionEnabled: data.realistic_friction ?? true,
                voiceVolume: data.voice_volume ?? 0.8,
                ambientVolume: data.ambient_volume ?? 0.2,
                voiceId: data.voice_id || 'nova',
                isLoaded: true,
            });
            document.documentElement.setAttribute('data-theme', data.theme || 'romantic-dark');
        } else {
            set({ isLoaded: true }); // No settings yet — use defaults
        }
    },
}));
