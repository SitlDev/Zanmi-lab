import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { triggerLocalHaptic, sendHardwareCommand } from '@/utils/haptics';
import { useSettingsStore } from './useSettingsStore';
import { useUserStore } from './useUserStore';

interface HardwareState {
    isConnected: boolean;
    batteryLevel: number;
    signalStrength: number;
    lastPulseTimestamp: string | null;
    isScanning: boolean;
    heartbeatActive: boolean;

    // Actions
    scanForHardware: (targetBrand?: string) => Promise<void>;
    connectDevice: (targetBrand?: string) => Promise<boolean>;
    disconnectDevice: () => void;
    triggerPulse: (intensity?: number, duration?: number) => void;
    startHeartbeat: (bpm: number) => void;
    stopHeartbeat: () => void;
    triggerPattern: (pattern: string, intensity: number, duration: number) => void;
}

let heartbeatTimer: any = null;

function isToyIntegrationAllowed(): boolean {
    const { planId, is_admin: isAdmin, featureGates } = useUserStore.getState();
    const isZanmiPlus = (planId && planId !== 'signal') || planId === 'soulmate' || featureGates?.haptic_sync === true;
    return Boolean(isAdmin || isZanmiPlus);
}

export const useHardwareStore = create<HardwareState>()(
    persist(
        (set, get) => ({
            isConnected: false,
            batteryLevel: 0,
            signalStrength: 0,
            lastPulseTimestamp: null,
            isScanning: false,
            heartbeatActive: false,

            scanForHardware: async (targetBrand?: string) => {
                if (!isToyIntegrationAllowed()) {
                    return;
                }
                set({ isScanning: true });
                const { bleManager } = await import('@/utils/bluetooth');
                const name = await bleManager.requestDevice(targetBrand);
                if (name) {
                    set({
                        isConnected: true,
                        batteryLevel: 100,
                        signalStrength: 100,
                        lastPulseTimestamp: new Date().toISOString(),
                        isScanning: false
                    });
                    triggerLocalHaptic('MEDIUM_RESONANCE');
                    return;
                }
                set({ isScanning: false });
            },

            connectDevice: async (targetBrand?: string) => {
                if (!isToyIntegrationAllowed()) {
                    return false;
                }
                const { bleManager } = await import('@/utils/bluetooth');
                const name = await bleManager.requestDevice(targetBrand);
                
                if (name) {
                    set({
                        isConnected: true,
                        batteryLevel: 100, // Placeholder
                        signalStrength: 100,
                        lastPulseTimestamp: new Date().toISOString(),
                        isScanning: false
                    });
                    triggerLocalHaptic('MEDIUM_RESONANCE');
                    return true;
                }
                set({ isScanning: false });
                return false;
            },

            disconnectDevice: () => {
                get().stopHeartbeat();
                import('@/utils/bluetooth').then(({ bleManager }) => bleManager.disconnect()).catch(() => {});
                set({
                    isConnected: false,
                    batteryLevel: 0,
                    signalStrength: 0
                });
            },

            triggerPulse: (intensity = 50, duration = 500) => {
                const { isHapticEnabled } = useSettingsStore.getState();
                if (!isHapticEnabled) return;

                if (get().isConnected && isToyIntegrationAllowed()) {
                    sendHardwareCommand(intensity, duration);
                    set({ lastPulseTimestamp: new Date().toISOString() });
                }
                triggerLocalHaptic(intensity > 80 ? 'SINGULARITY_PULSE' : 'TEST_PULSE');
            },

            startHeartbeat: (bpm = 60) => {
                if (heartbeatTimer) clearInterval(heartbeatTimer);
                set({ heartbeatActive: true });

                const intervalMs = (60 / bpm) * 1000;
                heartbeatTimer = setInterval(() => {
                    const intensity = 20 + Math.random() * 10; // Subtle
                    get().triggerPulse(intensity, 150);
                }, intervalMs);
            },

            stopHeartbeat: () => {
                if (heartbeatTimer) clearInterval(heartbeatTimer);
                heartbeatTimer = null;
                set({ heartbeatActive: false });
            },
            
            triggerPattern: (pattern, intensity = 50, duration = 2000) => {
                const { isHapticEnabled } = useSettingsStore.getState();
                if (!isHapticEnabled || !isToyIntegrationAllowed()) return;
                
                const type = pattern.toUpperCase();
                
                if (type === 'CONSTANT') {
                    get().triggerPulse(intensity, duration);
                } else if (type === 'WAVE') {
                    // Simulating a wave with several smaller pulses
                    const steps = 5;
                    const stepDuration = duration / steps;
                    for (let i = 0; i < steps; i++) {
                        setTimeout(() => {
                            const waveIntensity = intensity * (0.5 + Math.sin(i * (Math.PI / steps)) * 0.5);
                            get().triggerPulse(waveIntensity, stepDuration);
                        }, i * stepDuration);
                    }
                } else if (type === 'CLIMAX') {
                    // Speeding up pulses leading to a finale
                    const pulses = 8;
                    let elapsed = 0;
                    for (let i = 0; i < pulses; i++) {
                       const currentDelay = 500 * Math.pow(0.7, i); // Getting faster
                       setTimeout(() => {
                           const climaxIntensity = intensity * (0.4 + (i / pulses) * 0.6);
                           get().triggerPulse(climaxIntensity, 200);
                       }, elapsed);
                       elapsed += currentDelay;
                    }
                } else {
                    // Default to sharp pulse
                    get().triggerPulse(intensity, duration);
                }
            }
        }),
        {
            name: 'hardware-storage',
            partialize: (state) => ({
                isConnected: state.isConnected,
                batteryLevel: state.batteryLevel,
                signalStrength: state.signalStrength
            }),
        }
    )
);
