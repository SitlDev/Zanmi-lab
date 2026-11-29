/**
 * Zanmi Physical Bridge: WebBluetooth Implementation
 * Handles communication with BLE intimacy devices:
 *   - LELO (F1s, TIANI, SORAYA, IDA)
 *   - Lovense (Lush, Hush, Ferri, Osci, Diamo, Max, Nora, etc.)
 *   - Kiiroo (KEON, Titan, Pearl 2+, OhMiBod)
 *   - We-Vibe (Sync, Chorus, Moxie, Nova, Pivot, etc.)
 */
declare global {
    interface Navigator {
        bluetooth?: any;
    }
    interface BluetoothDevice {
        name?: string | null;
        gatt?: any;
        addEventListener: (type: string, listener: () => void) => void;
    }
    interface BluetoothRemoteGATTCharacteristic {
        writeValue: (value: BufferSource) => Promise<void>;
    }
}

type DeviceBrand = 'LELO' | 'LOVENSE' | 'KIIROO' | 'WEVIBE' | 'FLESHLIGHT' | 'GENERIC';

const BRAND_PROFILES: Record<DeviceBrand, {
    namePrefixes: string[];
    service: string;
    characteristic: string;
    encodeIntensity: (intensity: number) => Uint8Array;
}> = {
    LELO: {
        namePrefixes: ['LELO', 'F1s', 'TIANI', 'SORAYA', 'IDA', 'Lelo', 'Ona', 'Gigi', 'Sona', 'Hugo', 'Tiani', 'Soraya', 'Ida', 'Smart Wand'],
        service: '0000feed-0000-1000-8000-00805f9b34fb',
        characteristic: '0000aa00-0000-1000-8000-00805f9b34fb',
        // LELO: single byte 0–100
        encodeIntensity: (i) => new Uint8Array([Math.round(i)])
    },
    LOVENSE: {
        namePrefixes: ['LVS', 'Lovense', 'Hush', 'Lush', 'Ferri', 'Osci', 'Diamo', 'Max', 'Nora', 'Calor', 'Solace', 'Edge', 'Gush', 'Ridge', 'Telescope', 'Gravity', 'Flexer', 'Domina'],
        service: '0000fff0-0000-1000-8000-00805f9b34fb',
        characteristic: '0000fff1-0000-1000-8000-00805f9b34fb',
        // Lovense: ASCII command "Vibrate:X;" where X is 0–20
        encodeIntensity: (i) => new TextEncoder().encode(`Vibrate:${Math.round((i / 100) * 20)};`)
    },
    KIIROO: {
        namePrefixes: ['KEON', 'Keon', 'Titan', 'Pearl', 'OhMiBod', 'Kiiroo', 'Kiiroo Keon', 'Onyx', 'Cliona'],
        service: '49535343-fe7d-4ae5-8fa9-9fafd205e455',
        characteristic: '49535343-1e4d-4bd9-ba61-23c647249616',
        // Kiiroo: byte [0, intensity_0_to_100]
        encodeIntensity: (i) => new Uint8Array([0, Math.round(i)])
    },
    WEVIBE: {
        namePrefixes: ['We-Vibe', 'Sync', 'Chorus', 'Moxie', 'Nova', 'Pivot', 'Melt', 'Wish', 'Vector', 'Touch', 'Tango'],
        service: 'f000aa60-0451-4000-b000-000000000000',
        characteristic: 'f000aa61-0451-4000-b000-000000000000',
        // We-Vibe: 3-byte command [0x0F, main_intensity, 0x00] (0–15 scale)
        encodeIntensity: (i) => new Uint8Array([0x0F, Math.round((i / 100) * 15), 0x00])
    },
    FLESHLIGHT: {
        namePrefixes: ['Launch', 'Fleshlight', 'FL-Launch', 'Launch01', 'Fleshlight Launch'],
        service: '88f80580-0000-01e6-aace-0002a5d5c51b',
        characteristic: '88f80581-0000-01e6-aace-0002a5d5c51b',
        // Fleshlight Launch: single byte 0–100 stroke intensity/speed
        encodeIntensity: (i) => new Uint8Array([Math.round(i)])
    },
    GENERIC: {
        namePrefixes: [],
        service: '0000180a-0000-1000-8000-00805f9b34fb',
        characteristic: '00002a00-0000-1000-8000-00805f9b34fb',
        encodeIntensity: (i) => new Uint8Array([Math.round(i)])
    }
};

function detectBrand(name: string | undefined): DeviceBrand {
    if (!name) return 'GENERIC';
    const upper = name.toUpperCase();
    for (const [brand, profile] of Object.entries(BRAND_PROFILES)) {
        if (profile.namePrefixes.some(prefix => upper.includes(prefix.toUpperCase()))) {
            return brand as DeviceBrand;
        }
    }
    return 'GENERIC';
}

class BluetoothManager {
    private device: BluetoothDevice | null = null;
    private characteristic: BluetoothRemoteGATTCharacteristic | null = null;
    private brand: DeviceBrand = 'GENERIC';
    private deviceName: string | null = null;

    isActive() {
        return !!this.characteristic;
    }

    getBrand(): DeviceBrand {
        return this.brand;
    }

    getDeviceName(): string | null {
        return this.deviceName;
    }

    async requestDevice(targetBrand?: string): Promise<string | null> {
        try {
            if (typeof navigator === 'undefined' || !navigator.bluetooth) {
                console.warn('[Bluetooth] Web Bluetooth is not supported in this browser.');
                return null;
            }

            console.log('[Bluetooth] Opening device picker...');

            let filters: any[] | undefined = undefined;
            const normalized = targetBrand ? targetBrand.toUpperCase().replace(/[\s\-_]/g, '') : '';
            const matchedKey = Object.keys(BRAND_PROFILES).find(k => k === normalized || normalized.includes(k)) as DeviceBrand | undefined;

            if (matchedKey && BRAND_PROFILES[matchedKey] && BRAND_PROFILES[matchedKey].namePrefixes.length > 0) {
                filters = BRAND_PROFILES[matchedKey].namePrefixes.map(prefix => ({ namePrefix: prefix }));
            } else {
                filters = Object.values(BRAND_PROFILES).flatMap(p =>
                    p.namePrefixes.map(prefix => ({ namePrefix: prefix }))
                );
            }

            const allServices = [...new Set(Object.values(BRAND_PROFILES).map(p => p.service))];

            this.device = await navigator.bluetooth.requestDevice({
                filters: (filters && filters.length > 0) ? filters : undefined,
                optionalServices: allServices,
                acceptAllDevices: !filters || filters.length === 0
            });

            if (!this.device) return null;

            this.brand = detectBrand(this.device.name ?? undefined);
            this.deviceName = this.device.name || 'Connected Toy';
            const profile = BRAND_PROFILES[this.brand];

            console.log(`[Bluetooth] Found: ${this.deviceName} (Brand: ${this.brand}). Connecting...`);
            const server = await this.device.gatt?.connect();
            
            try {
                const service = await server?.getPrimaryService(profile.service);
                this.characteristic = await service?.getCharacteristic(profile.characteristic) || null;
            } catch (e) {
                console.warn(`[Bluetooth] Primary service not found for ${this.brand}, trying generic...`);
                try {
                    const service = await server?.getPrimaryService(BRAND_PROFILES.GENERIC.service);
                    this.characteristic = await service?.getCharacteristic(BRAND_PROFILES.GENERIC.characteristic) || null;
                    this.brand = 'GENERIC';
                } catch (e2) {
                    console.error('[Bluetooth] Could not find any compatible service.');
                }
            }

            this.device.addEventListener('gattserverdisconnected', () => {
                console.log('[Bluetooth] Device disconnected.');
                this.characteristic = null;
                this.device = null;
                this.brand = 'GENERIC';
                this.deviceName = null;
            });

            return this.deviceName;
        } catch (error: any) {
            if (error?.name === 'NotFoundError') {
                console.log('[Bluetooth] User cancelled device selection or no device chosen.');
            } else {
                console.error('[Bluetooth] Connection Failed:', error);
            }
            return null;
        }
    }

    async sendPulse(intensity: number, duration: number) {
        if (!this.characteristic) return;

        try {
            const profile = BRAND_PROFILES[this.brand];
            const onValue = profile.encodeIntensity(Math.min(100, Math.max(0, intensity)));
            const offValue = profile.encodeIntensity(0);

            await this.characteristic.writeValue(onValue);
            console.log(`[Bluetooth:${this.brand}] Pulse ON: ${intensity}%`);

            if (duration > 0) {
                setTimeout(async () => {
                    if (this.characteristic) {
                        await this.characteristic.writeValue(offValue);
                        console.log(`[Bluetooth:${this.brand}] Pulse OFF`);
                    }
                }, duration);
            }
        } catch (error) {
            console.error('[Bluetooth] Pulse failed:', error);
        }
    }

    disconnect() {
        if (this.device?.gatt?.connected) {
            this.device.gatt.disconnect();
        }
        this.characteristic = null;
        this.device = null;
        this.brand = 'GENERIC';
        this.deviceName = null;
    }
}

export const bleManager = new BluetoothManager();
