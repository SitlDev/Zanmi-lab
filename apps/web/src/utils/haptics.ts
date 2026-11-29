/**
 * Physical Bridge: Haptic Command Protocol
 * Handles local device vibration and prepares payloads for external teledildonic hardware.
 * Supports Android W3C Vibration API, iOS Taptic Engine (via switch input haptic trigger),
 * and low-frequency resonant acoustic pulses.
 */
import { bleManager } from './bluetooth';

export const HAPTIC_PATTERNS = {
    TEST_PULSE: [150, 80, 150, 80, 250],
    LOW_RESONANCE: [60, 60, 60],
    MEDIUM_RESONANCE: [120, 80, 120],
    DEEP_SYNCHRONY: [150, 100, 150, 100, 200],
    HEARTBEAT: [70, 120, 70, 400, 70, 120, 70],
    SINGULARITY_PULSE: [250, 100, 250, 100, 350],
    GLITCH: [40, 40, 40, 80, 40, 100, 40]
};

// Hidden DOM elements for iOS native Taptic Engine trigger
let iosSwitchLabel: HTMLLabelElement | null = null;
let iosSwitchInput: HTMLInputElement | null = null;
let audioCtx: any = null;

/**
 * Triggers native iOS Taptic Engine feedback using the native iOS switch element behavior.
 * Supported on iOS Safari (iOS 17.4+ and iOS 18+).
 */
function triggerIOSTapticEngine(count: number = 3) {
    if (typeof document === 'undefined') return;
    try {
        if (!iosSwitchLabel || !iosSwitchInput || !document.body.contains(iosSwitchLabel)) {
            iosSwitchLabel = document.createElement('label');
            iosSwitchLabel.setAttribute('aria-hidden', 'true');
            iosSwitchLabel.style.position = 'fixed';
            iosSwitchLabel.style.opacity = '0';
            iosSwitchLabel.style.pointerEvents = 'none';
            iosSwitchLabel.style.top = '-9999px';
            iosSwitchLabel.style.left = '-9999px';
            iosSwitchLabel.style.width = '1px';
            iosSwitchLabel.style.height = '1px';
            iosSwitchLabel.style.zIndex = '-9999';

            iosSwitchInput = document.createElement('input');
            iosSwitchInput.type = 'checkbox';
            iosSwitchInput.setAttribute('switch', ''); // Activates native iOS switch haptics
            iosSwitchInput.style.position = 'absolute';
            iosSwitchInput.style.opacity = '0';

            iosSwitchLabel.appendChild(iosSwitchInput);
            document.body.appendChild(iosSwitchLabel);
        }

        // Trigger taptic click(s)
        for (let i = 0; i < count; i++) {
            if (i === 0) {
                iosSwitchLabel.click();
            } else {
                setTimeout(() => {
                    try {
                        iosSwitchLabel?.click();
                    } catch {}
                }, i * 140);
            }
        }
    } catch (e) {
        console.warn('[Haptic] iOS Taptic trigger failed:', e);
    }
}

/**
 * Generates an acoustic low-frequency resonant tactile pulse through the phone's speaker coils.
 * Vibrates the phone chassis physically on mobile devices held in hand (works across both iOS and Android).
 */
function triggerAcousticTactilePulse(durationMs: number = 250) {
    if (typeof window === 'undefined') return;
    try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContextClass) return;

        if (!audioCtx || audioCtx.state === 'closed') {
            audioCtx = new AudioContextClass();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }

        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        // 55Hz resonant frequency vibrates the phone chassis via internal speaker magnets
        osc.type = 'sine';
        osc.frequency.setValueAtTime(55, now);
        osc.frequency.exponentialRampToValueAtTime(35, now + (durationMs / 1000));

        // Quick attack, sustain, smooth decay
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.9, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (durationMs / 1000));

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(now);
        osc.stop(now + (durationMs / 1000));
    } catch {}
}

export const triggerLocalHaptic = (patternNameOrArray: keyof typeof HAPTIC_PATTERNS | number[] = 'MEDIUM_RESONANCE'): { success: boolean; method: string } => {
    if (typeof window === 'undefined') return { success: false, method: 'ssr' };

    const pattern = Array.isArray(patternNameOrArray)
        ? patternNameOrArray
        : (HAPTIC_PATTERNS as any)[patternNameOrArray] || HAPTIC_PATTERNS.MEDIUM_RESONANCE;

    let vibrationSuccess = false;
    let methodUsed = 'none';

    // 1. Android & browsers supporting standard W3C Vibration API
    if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
        try {
            vibrationSuccess = navigator.vibrate(pattern);
            if (vibrationSuccess) {
                methodUsed = 'navigator.vibrate';
            }
        } catch (err) {
            console.warn('[Haptic] navigator.vibrate error:', err);
        }
    }

    // 2. iOS Taptic Engine trigger & acoustic tactile fallback
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || 
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    if (isIOS || !vibrationSuccess) {
        triggerIOSTapticEngine(pattern.length >= 3 ? 3 : 2);
        triggerAcousticTactilePulse(250);
        if (isIOS) {
            methodUsed = 'ios_taptic_and_acoustic';
            vibrationSuccess = true;
        }
    }

    return { success: vibrationSuccess, method: methodUsed };
};

export const sendHardwareCommand = async (intensity: number, duration: number) => {
    // FEAT: Real Hardware Sync (WebBluetooth)
    if (bleManager.isActive()) {
        await bleManager.sendPulse(intensity, duration);
    }
    
    if (process.env.NODE_ENV === 'development') {
        console.log(`[PHYSICAL BRIDGE] Pulse: ${intensity}% for ${duration}ms`);
    }
};
