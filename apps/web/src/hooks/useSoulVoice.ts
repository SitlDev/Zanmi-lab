import { useState, useCallback, useRef, useEffect } from 'react';
import { generateSoulVoice, PartnerVoiceProfile } from '@/actions/voice';
import { useSettingsStore } from './useSettingsStore';
import { useRelationshipStore } from './useRelationshipStore';
import { useChatStore } from './useChatStore';
import { useOnboardingStore } from './useOnboardingStore';

export const useSoulVoice = () => {
    const [isPlaying, setIsPlaying] = useState(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const sfxAudioRef = useRef<HTMLAudioElement | null>(null);
    const { voiceVolume, isWhisperMode } = useSettingsStore();
    const { isVoiceUnlocked, unlockVoice } = useChatStore();

    // ── Use a ref so the speak callback always reads the latest value
    //    without being recreated every time isVoiceUnlocked changes.
    //    This eliminates the stale-closure bug where speak always saw false.
    const isVoiceUnlockedRef = useRef(isVoiceUnlocked);
    useEffect(() => {
        isVoiceUnlockedRef.current = isVoiceUnlocked;
    }, [isVoiceUnlocked]);

    const isWhisperModeRef = useRef(isWhisperMode);
    useEffect(() => {
        isWhisperModeRef.current = isWhisperMode;
    }, [isWhisperMode]);

    // Auto-select voice from partner gender — no user setting needed
    const avatarGender = useRelationshipStore((s) => s.avatarGender);
    // Phase drives TTS engine: Phase 1-3 → ElevenLabs, Phase 4+ → Cartesia
    const phaseId = useRelationshipStore((s) => s.phaseId);
    const phaseIdRef = useRef(phaseId);
    useEffect(() => { phaseIdRef.current = phaseId; }, [phaseId]);

    // ── Companion profile data for voice profile selection ────────────────────
    const mood        = useRelationshipStore((s) => s.mood);
    const residence   = useRelationshipStore((s) => s.residence);
    const partnerAge  = useRelationshipStore((s) => s.partnerAge);
    const voiceId     = useRelationshipStore((s) => s.voiceId);
    const temperament = useOnboardingStore((s) => s.data.temperament);
    const loveLanguage = useOnboardingStore((s) => s.data.loveLanguage);
    const humor       = useOnboardingStore((s) => s.data.humor);

    // Use refs so the speak callback reads latest values without stale closures
    const partnerProfileRef = useRef<PartnerVoiceProfile>({ temperament, loveLanguage, humor, mood, residence, age: partnerAge, voiceId });
    useEffect(() => {
        partnerProfileRef.current = { temperament, loveLanguage, humor, mood, residence, age: partnerAge, voiceId };
    }, [temperament, loveLanguage, humor, mood, residence, partnerAge, voiceId]);

    // Called when user opens Voice Overlay — unlocks browser autoplay
    const unlock = useCallback(() => {
        unlockVoice();
    }, [unlockVoice]);

    const speak = useCallback(async (
        text: string,
        opts?: { force?: boolean } // force=true for manual button taps
    ) => {
        // Suppress auto-speak until user has opened the voice overlay.
        // Read from ref — NEVER from closure — to avoid stale value.
        if (!opts?.force && !isVoiceUnlockedRef.current) {
            console.log('[Voice] Suppressed: no user gesture yet.');
            return;
        }

        setIsPlaying(true);
        try {
            const avatarId = useRelationshipStore.getState().avatarId;
            const rawGender = (avatarGender || (avatarId?.startsWith('m') ? 'm' : avatarId?.startsWith('nb') ? 'nb' : 'f')).toLowerCase();
            const gender = (rawGender.startsWith('m') ? 'm' : rawGender.startsWith('n') ? 'nb' : 'f') as 'f' | 'm' | 'nb';
            // Pass phaseId + whisperMode via refs — avoids stale closure
            const result = await generateSoulVoice(
                text,
                gender,
                phaseIdRef.current,
                isWhisperModeRef.current,
                partnerProfileRef.current,
            );

            if (result.success && result.audioData) {
                console.log(`[Voice] ✓ Engine: ${result.engine} | Gender: ${gender} | STS Whisper: ${isWhisperModeRef.current}`);

                if (audioRef.current) {
                    audioRef.current.pause();
                    audioRef.current.currentTime = 0;
                }
                if (sfxAudioRef.current) {
                    sfxAudioRef.current.pause();
                    sfxAudioRef.current.currentTime = 0;
                }

                const audio = new Audio(result.audioData);
                audio.volume = Math.min(voiceVolume, 1);
                audioRef.current = audio;

                audio.onended = () => {
                    setIsPlaying(false);
                    if (sfxAudioRef.current) {
                        sfxAudioRef.current.pause();
                        sfxAudioRef.current.currentTime = 0;
                    }
                };
                audio.onerror = () => {
                    setIsPlaying(false);
                    if (sfxAudioRef.current) {
                        sfxAudioRef.current.pause();
                        sfxAudioRef.current.currentTime = 0;
                    }
                };

                // Play contextual sound effect concurrently if returned
                if (result.sfxAudioData) {
                    const sfxAudio = new Audio(result.sfxAudioData);
                    sfxAudio.volume = Math.min(voiceVolume * 0.7, 1);
                    sfxAudioRef.current = sfxAudio;
                    sfxAudio.play().catch(err => {
                        console.warn('[Voice SFX] Playback blocked:', err.message);
                    });
                }

                await audio.play().catch(err => {
                    console.warn('[Voice] Playback blocked:', err.message);
                    setIsPlaying(false);
                    if (sfxAudioRef.current) {
                        sfxAudioRef.current.pause();
                    }
                });
            } else {
                console.warn('[Voice] Generation failed:', result.error);
                setIsPlaying(false);
            }
        } catch (error: any) {
            console.error('[Voice] Unhandled exception:', error);
            setIsPlaying(false);
        }
    }, [voiceVolume, avatarGender]); // phaseId + isVoiceUnlocked + whisperMode intentionally read via refs

    const stop = useCallback(() => {
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
        }
        if (sfxAudioRef.current) {
            sfxAudioRef.current.pause();
            sfxAudioRef.current.currentTime = 0;
        }
        setIsPlaying(false);
    }, []);

    return { speak, stop, isPlaying, unlock };
};
