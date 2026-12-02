"use client";
import { useIsStoreApp } from '@/lib/store-app-client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Activity, Battery, Disc, Bluetooth, Check, RefreshCw, X, Cpu, Plus, Send, Sparkles, ChevronRight, ChevronDown, ChevronUp, HelpCircle, AlertCircle, Smartphone, Laptop } from 'lucide-react';
import { useHardwareStore } from '@/hooks/useHardwareStore';
import { useUserStore } from '@/hooks/useUserStore';
import { usePricingCohort } from '@/hooks/usePricingCohort';
import { useSession } from 'next-auth/react';
import { isAdminEmail } from '@/lib/admins';
import { purchaseSyncPack } from '@/actions/abundance';
import { submitToySuggestion } from '@/actions/feedback';
import { bleManager } from '@/utils/bluetooth';
import { triggerLocalHaptic } from '@/utils/haptics';
import { cn } from '@/lib/utils';

interface PhysicalBridgeModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const SUPPORTED_HARDWARE = [
    { brand: "LELO", desc: "Luxury haptic control", supported: true, image: "/images/toys/lelo.jpg", mockDevice: "LELO Smart Wand" },
    { brand: "Lovense", desc: "Real-time sync via app", supported: true, image: "/images/toys/lovense.jpg", mockDevice: "Lovense Max 2" },
    { brand: "Kiiroo", desc: "Interactive feedback", supported: true, image: "/images/toys/kiiroo.jpg", mockDevice: "Kiiroo Onyx+" },
    { brand: "We-Vibe", desc: "Partner-mode pairing", supported: true, image: "/images/toys/wevibe.jpg", mockDevice: "We-Vibe Sync" },
    { brand: "Fleshlight Launch", desc: "Interactive stroke control", supported: true, image: "/images/toys/fleshlight.jpg", mockDevice: "Fleshlight Launch" },
    { brand: "Kiiroo Keon", desc: "High-speed stroke feedback", supported: true, image: "/images/toys/keon.jpg", mockDevice: "Kiiroo Keon" },
];

function PhysicalBridgeModalWeb({ isOpen, onClose }: PhysicalBridgeModalProps) {
    const [
        isConnected, batteryLevel, signalStrength, isScanning,
        scanForHardware, connectDevice, disconnectDevice
    ] = [
        useHardwareStore(s => s.isConnected),
        useHardwareStore(s => s.batteryLevel),
        useHardwareStore(s => s.signalStrength),
        useHardwareStore(s => s.isScanning),
        useHardwareStore(s => s.scanForHardware),
        useHardwareStore(s => s.connectDevice),
        useHardwareStore(s => s.disconnectDevice),
    ];

    const planId = useUserStore(s => s.planId);
    const isAdminStore = useUserStore(s => s.is_admin);
    const featureGates = useUserStore(s => s.featureGates);
    const createdAt = useUserStore(s => s.createdAt);
    const { data: session } = useSession();

    const isAdmin = isAdminStore || isAdminEmail(session?.user?.email) || (session?.user as any)?.role === 'admin';
    const isZanmiPlus = (planId && planId !== 'signal') || planId === 'soulmate' || featureGates?.haptic_sync === true;
    const hasHapticSync = isAdmin || isZanmiPlus;
    const [purchasing, setPurchasing] = useState(false);
    const { cohort, pricing: cohortPricing } = usePricingCohort();

    const handlePurchaseAddon = () => {
        setPurchasing(true);
        window.location.href = `/checkout?pack=zanmi_plus&interval=annual${cohort ? `&cohort=${cohort}` : ''}`;
    };

    const [nearbyDevices, setNearbyDevices] = useState<any[]>([]);
    const [connectedName, setConnectedName] = useState<string | null>(null);
    const [connectedBrand, setConnectedBrand] = useState<string | null>(null);
    const [scanStatus, setScanStatus] = useState<'idle' | 'scanning' | 'connected' | 'none_found' | 'unsupported'>('idle');
    const [statusMessage, setStatusMessage] = useState<string>('');
    const [showInstructions, setShowInstructions] = useState<boolean>(false);
    const [activeGuideTab, setActiveGuideTab] = useState<'steps' | 'browsers' | 'companion'>('steps');

    // Toy Suggestion State
    const [showSuggestForm, setShowSuggestForm] = useState(false);
    const [suggestBrand, setSuggestBrand] = useState('');
    const [suggestModel, setSuggestModel] = useState('');
    const [suggestEmail, setSuggestEmail] = useState('');
    const [suggestStatus, setSuggestStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
    const [suggestError, setSuggestError] = useState('');

    useEffect(() => {
        if (session?.user?.email && !suggestEmail) {
            setSuggestEmail(session.user.email);
        }
    }, [session?.user?.email, suggestEmail]);

    const handleSuggestToy = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!suggestModel.trim()) return;

        setSuggestStatus('submitting');
        setSuggestError('');

        const res = await submitToySuggestion(
            suggestModel.trim(),
            suggestBrand.trim() || undefined,
            suggestEmail.trim() || session?.user?.email || undefined
        );

        if (res.success) {
            setSuggestStatus('success');
            setSuggestModel('');
            setSuggestBrand('');
            setTimeout(() => {
                setSuggestStatus('idle');
                setShowSuggestForm(false);
            }, 4000);
        } else {
            setSuggestStatus('error');
            setSuggestError(res.error || 'Failed to submit toy suggestion.');
        }
    };

    const renderSuggestToySection = () => (
        <div className="pt-2.5">
            {!showSuggestForm ? (
                <button
                    type="button"
                    onClick={() => setShowSuggestForm(true)}
                    className="w-full p-3 rounded-2xl bg-white/[0.03] border border-dashed border-white/15 hover:border-emerald-500/40 hover:bg-emerald-500/[0.04] transition-all flex items-center justify-between text-left group cursor-pointer"
                >
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform shrink-0">
                            <Plus size={15} />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-white group-hover:text-emerald-300 transition-colors">
                                Don&apos;t see your toy? Suggest a Device
                            </p>
                            <p className="text-[10px] text-text-muted">
                                We&apos;ll notify you by email when support is added for your toy.
                            </p>
                        </div>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1 shrink-0 ml-2">
                        Suggest <ChevronRight size={12} />
                    </span>
                </button>
            ) : (
                <motion.form
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    onSubmit={handleSuggestToy}
                    className="p-4 rounded-2xl bg-white/[0.04] border border-emerald-500/30 space-y-3 relative text-left"
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white flex items-center gap-1.5">
                            <Sparkles size={13} className="text-emerald-400" /> Suggest a Toy for Bluetooth Integration
                        </span>
                        <button
                            type="button"
                            onClick={() => { setShowSuggestForm(false); setSuggestStatus('idle'); }}
                            className="text-text-muted hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
                        >
                            <X size={14} />
                        </button>
                    </div>

                    <p className="text-[11px] text-text-muted leading-relaxed">
                        Tell us which smart toy or device you own. You will be informed by email the moment Bluetooth sync support is added!
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                            <label className="text-[9px] font-bold uppercase tracking-wider text-text-muted block mb-1">Brand / Maker</label>
                            <input
                                type="text"
                                value={suggestBrand}
                                onChange={(e) => setSuggestBrand(e.target.value)}
                                placeholder="e.g. Satisfyer, Svakom, Dame"
                                className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-xs text-white placeholder:text-text-muted focus:outline-none focus:border-emerald-500/50 transition-colors"
                            />
                        </div>
                        <div>
                            <label className="text-[9px] font-bold uppercase tracking-wider text-text-muted block mb-1">Toy / Model Name *</label>
                            <input
                                type="text"
                                value={suggestModel}
                                onChange={(e) => setSuggestModel(e.target.value)}
                                placeholder="e.g. Pro 2, Sam, Eva, Ose"
                                required
                                className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-xs text-white placeholder:text-text-muted focus:outline-none focus:border-emerald-500/50 transition-colors"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="text-[9px] font-bold uppercase tracking-wider text-text-muted block mb-1">Notification Email *</label>
                        <input
                            type="email"
                            value={suggestEmail}
                            onChange={(e) => setSuggestEmail(e.target.value)}
                            placeholder="name@example.com"
                            required
                            className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-xs text-white placeholder:text-text-muted focus:outline-none focus:border-emerald-500/50 transition-colors"
                        />
                    </div>

                    {suggestStatus === 'error' && (
                        <p className="text-[11px] text-red-400 font-medium">{suggestError || 'Failed to submit suggestion.'}</p>
                    )}

                    {suggestStatus === 'success' ? (
                        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2.5">
                            <Check size={16} className="text-emerald-400 shrink-0" />
                            <span><strong>Suggestion received!</strong> You will be notified by email when support is added for your toy.</span>
                        </div>
                    ) : (
                        <div className="flex gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => { setShowSuggestForm(false); setSuggestStatus('idle'); }}
                                className="px-4 py-2 rounded-xl border border-white/10 hover:bg-white/5 text-text-muted text-[11px] font-bold transition-all cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={suggestStatus === 'submitting' || !suggestModel.trim()}
                                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-[11px] font-bold uppercase tracking-wider hover:opacity-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-lg shadow-emerald-500/20"
                            >
                                {suggestStatus === 'submitting' ? (
                                    <>
                                        <RefreshCw size={12} className="animate-spin" /> Submitting...
                                    </>
                                ) : (
                                    <>
                                        <Send size={12} /> Submit & Get Notified When Added
                                    </>
                                )}
                            </button>
                        </div>
                    )}
                </motion.form>
            )}
        </div>
    );

    const renderInstructionsSection = () => (
        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3 text-left">
            <button
                type="button"
                onClick={() => setShowInstructions(!showInstructions)}
                className="w-full flex items-center justify-between text-left cursor-pointer group"
            >
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform shrink-0">
                        <HelpCircle size={16} />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-white group-hover:text-emerald-300 transition-colors flex items-center gap-1.5">
                            How to Sync &amp; Connect Your Device
                            <span className="px-1.5 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                Instructions
                            </span>
                        </p>
                        <p className="text-[10px] text-text-muted">
                            Pairing steps, Bluetooth setup, and supported browsers
                        </p>
                    </div>
                </div>
                <div className="p-1 rounded-full text-text-muted group-hover:text-white transition-colors">
                    {showInstructions ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </div>
            </button>

            {showInstructions && (
                <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-3 pt-2 border-t border-white/5"
                >
                    {/* Navigation Tabs */}
                    <div className="flex rounded-xl bg-black/40 p-1 border border-white/5 gap-1">
                        <button
                            type="button"
                            onClick={() => setActiveGuideTab('steps')}
                            className={cn(
                                "flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all text-center cursor-pointer",
                                activeGuideTab === 'steps'
                                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-sm"
                                    : "text-text-muted hover:text-white"
                            )}
                        >
                            1. Quick Pairing
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveGuideTab('browsers')}
                            className={cn(
                                "flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all text-center cursor-pointer",
                                activeGuideTab === 'browsers'
                                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-sm"
                                    : "text-text-muted hover:text-white"
                            )}
                        >
                            2. Supported Browsers
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveGuideTab('companion')}
                            className={cn(
                                "flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all text-center cursor-pointer",
                                activeGuideTab === 'companion'
                                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-sm"
                                    : "text-text-muted hover:text-white"
                            )}
                        >
                            3. Live Haptic Sync
                        </button>
                    </div>

                    {activeGuideTab === 'steps' && (
                        <div className="space-y-2 text-[11px] text-text-muted leading-relaxed">
                            <div className="flex gap-2.5 items-start p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">1</span>
                                <div>
                                    <strong className="text-white block font-semibold text-xs">Turn On Pairing Mode</strong>
                                    Power on your smart toy (LELO, Lovense, Kiiroo, We-Vibe, Fleshlight Launch, Kiiroo Keon). Hold the power button down for 3–5 seconds until the LED light flashes rapidly.
                                    <span className="block text-[10px] text-amber-300/80 mt-0.5">
                                        *For Lovense devices: disconnect from the Lovense Remote app on your phone so its Bluetooth radio is discoverable.
                                    </span>
                                </div>
                            </div>
                            <div className="flex gap-2.5 items-start p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">2</span>
                                <div>
                                    <strong className="text-white block font-semibold text-xs">Tap &quot;Scan for Hardware&quot;</strong>
                                    Click &quot;Scan for Hardware&quot; or tap your toy&apos;s brand card below. Your browser will prompt you with a native Bluetooth device radar.
                                </div>
                            </div>
                            <div className="flex gap-2.5 items-start p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">3</span>
                                <div>
                                    <strong className="text-white block font-semibold text-xs">Select &amp; Pair Your Device</strong>
                                    Select your toy from the browser popup and tap &quot;Pair&quot;. Once connected, only your available device will appear in the Found list with an active green link!
                                </div>
                            </div>
                        </div>
                    )}

                    {activeGuideTab === 'browsers' && (
                        <div className="space-y-2 text-[11px] text-text-muted leading-relaxed">
                            <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                                <div className="flex items-center gap-1.5 text-white font-semibold text-xs">
                                    <Laptop size={14} className="text-emerald-400" /> Mac, Windows, Chromebook &amp; Android
                                </div>
                                <p>
                                    Use <strong>Google Chrome</strong>, <strong>Microsoft Edge</strong>, <strong>Brave</strong>, or <strong>Opera</strong>. Ensure your operating system Bluetooth is turned ON in system settings.
                                </p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                                <div className="flex items-center gap-1.5 text-white font-semibold text-xs">
                                    <Smartphone size={14} className="text-emerald-400" /> iPhone &amp; iPad (iOS)
                                </div>
                                <p>
                                    Apple Safari blocks Web Bluetooth. To connect smart toys on iOS, download the free <strong>Bluefy – Web BLE Browser</strong> or <strong>WebBLE</strong> app from the App Store and open Zanmi inside it.
                                </p>
                            </div>
                        </div>
                    )}

                    {activeGuideTab === 'companion' && (
                        <div className="space-y-2 text-[11px] text-text-muted leading-relaxed">
                            <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                                <div className="flex items-center gap-1.5 text-white font-semibold text-xs">
                                    <Zap size={14} className="text-emerald-400" /> Real-Time Chat &amp; Intimacy Haptics
                                </div>
                                <p>
                                    When chatting with your companion, romantic and intimate moments automatically trigger coordinated vibration patterns matching dialogue intensity and touch gestures.
                                </p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                                <div className="flex items-center gap-1.5 text-white font-semibold text-xs">
                                    <Activity size={14} className="text-emerald-400" /> Live Heartbeat Resonance
                                </div>
                                <p>
                                    During close intimacy or cuddles, your companion&apos;s heartbeat rhythm pulses gently through your toy in real time. Tap &quot;Test Connection&quot; anytime to verify vibration strength.
                                </p>
                            </div>
                        </div>
                    )}
                </motion.div>
            )}
        </div>
    );

    useEffect(() => {
        if (isConnected) {
            const name = bleManager.getDeviceName();
            const brand = bleManager.getBrand();
            setConnectedName(name);
            setConnectedBrand(brand);
            if (name && nearbyDevices.length === 0) {
                const matchedHw = SUPPORTED_HARDWARE.find(hw =>
                    hw.brand.toLowerCase() === (brand || '').toLowerCase() ||
                    name.toLowerCase().includes(hw.brand.toLowerCase())
                );
                setNearbyDevices([{
                    id: `DEV-${brand || 'BLE'}`,
                    name: name,
                    brand: matchedHw?.brand || brand || 'Bluetooth Device',
                    desc: matchedHw?.desc || 'Connected Smart Toy',
                    type: 'Bluetooth Low Energy',
                    image: matchedHw?.image || '/images/toys/lovense.jpg',
                    isAvailable: true,
                    isConnected: true
                }]);
            }
        } else {
            setConnectedName(null);
            setConnectedBrand(null);
            setNearbyDevices([]);
        }
    }, [isConnected]);

    const handleScan = async (brandFilter?: string) => {
        if (!hasHapticSync) return;

        // 1. Check Web Bluetooth support
        if (typeof navigator === 'undefined' || !('bluetooth' in navigator)) {
            setScanStatus('unsupported');
            setStatusMessage('Web Bluetooth is not supported in this browser. To scan and pair your toy, please open Zanmi in Google Chrome, Microsoft Edge, Brave, or the Bluefy browser app on iOS.');
            setNearbyDevices([]);
            return;
        }

        setScanStatus('scanning');
        setStatusMessage('Opening browser Bluetooth scan... Select your device to pair.');
        setNearbyDevices([]);

        try {
            const deviceName = await bleManager.requestDevice(brandFilter);

            if (deviceName) {
                const detectedBrand = bleManager.getBrand();
                const matchedHw = SUPPORTED_HARDWARE.find(hw =>
                    hw.brand.toLowerCase() === detectedBrand.toLowerCase() ||
                    deviceName.toLowerCase().includes(hw.brand.toLowerCase())
                );

                const activeDevice = {
                    id: `DEV-${detectedBrand}-${Date.now()}`,
                    name: deviceName,
                    brand: matchedHw?.brand || detectedBrand,
                    desc: matchedHw?.desc || 'Connected Bluetooth Toy',
                    type: 'Bluetooth Low Energy',
                    image: matchedHw?.image || '/images/toys/lovense.jpg',
                    isAvailable: true,
                    isConnected: true
                };

                // ONLY the actually available and paired device appears on the found list!
                setNearbyDevices([activeDevice]);
                setScanStatus('connected');
                setStatusMessage(`Successfully linked with ${deviceName}!`);

                useHardwareStore.setState({
                    isConnected: true,
                    batteryLevel: 100,
                    signalStrength: 100,
                    lastPulseTimestamp: new Date().toISOString(),
                    isScanning: false
                });

                const { triggerLocalHaptic } = await import('@/utils/haptics');
                triggerLocalHaptic('MEDIUM_RESONANCE');
            } else {
                // User cancelled or no device was selected
                setNearbyDevices([]);
                setScanStatus('none_found');
                setStatusMessage('No device was selected or found nearby. Ensure your toy is powered on, in Bluetooth discovery mode (flashing LED), and not connected to another app.');
            }
        } catch (e: any) {
            console.warn('[Hardware Bridge] Scan error:', e);
            setNearbyDevices([]);
            if (e?.name === 'NotFoundError') {
                setScanStatus('none_found');
                setStatusMessage('No available device was selected in the Bluetooth scan prompt.');
            } else if (e?.name === 'SecurityError') {
                setScanStatus('unsupported');
                setStatusMessage('Bluetooth permission was blocked by browser security. Please allow Bluetooth access.');
            } else {
                setScanStatus('none_found');
                setStatusMessage(e?.message || 'Bluetooth scan completed without finding a device.');
            }
        }
    };

    const handleConnect = async (brand?: string) => {
        if (!hasHapticSync) return;
        await handleScan(brand);
    };

    const handleDisconnect = () => {
        disconnectDevice();
        setNearbyDevices([]);
        setScanStatus('idle');
        setStatusMessage('');
    };

    const handleClose = (e?: React.MouseEvent | React.TouchEvent) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        if (typeof window !== 'undefined') {
            if (window.scrollX !== 0) window.scrollTo({ left: 0 });
            if (document.documentElement.scrollLeft !== 0) document.documentElement.scrollLeft = 0;
            if (document.body.scrollLeft !== 0) document.body.scrollLeft = 0;
        }
        onClose();
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={handleClose}
                        onTouchEnd={handleClose}
                        className="fixed inset-0 bg-black/60 backdrop-blur-md z-50"
                    />

                    {/* Drawer Clipping Container */}
                    <div className="fixed inset-0 z-50 pointer-events-none overflow-hidden flex justify-end">
                        <motion.div
                            initial={{ x: '100%', opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: '100%', opacity: 0 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                            onClick={(e) => e.stopPropagation()}
                            onTouchEnd={(e) => e.stopPropagation()}
                            className="pointer-events-auto h-full w-full sm:w-[560px] md:w-[680px] bg-[#120d10] border-l border-white/10 flex flex-col shadow-2xl p-5 md:p-8 overflow-hidden relative"
                        >
                        {/* Ambient Glow */}
                        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

                        {/* Header */}
                        <div className="flex items-center justify-between pb-6 border-b border-white/10 shrink-0 relative z-10">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                                    <Zap size={18} />
                                </div>
                                <div>
                                    <h3 className="font-display italic text-xl text-white">Smart Hardware & Toy Bridge</h3>
                                    <p className="text-[10px] text-text-muted uppercase tracking-wider">Tactile Haptic Sync & Bluetooth Control</p>
                                </div>
                            </div>
                            <button
                                onClick={handleClose}
                                className="p-2 rounded-full hover:bg-white/10 text-text-muted hover:text-white transition-colors cursor-pointer"
                                aria-label="Close Device Drawer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Scrollable Content Body */}
                        <div className="flex-1 overflow-y-auto py-6 space-y-6 text-xs text-text-secondary leading-relaxed pr-1 relative z-10 scrollbar-none">
                            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
                                <p className="font-bold text-white text-xs">Bi-Directional Intimacy & Tactile Control</p>
                                <p className="text-text-muted text-[11px] leading-relaxed">
                                    Synchronize tactile hardware sensations directly with your companion for interactive, bi-directional intimacy and responsive vibrations.
                                </p>
                            </div>

                            {/* Connection Status */}
                            <div className="space-y-6">
                                {!hasHapticSync ? (
                                    <div className="p-6 rounded-[2rem] bg-accent-primary/5 border border-accent-primary/20 flex flex-col items-center text-center space-y-5">
                                        <div className="w-12 h-12 rounded-full bg-accent-primary/10 flex items-center justify-center text-accent-primary animate-pulse">
                                            <Zap size={20} />
                                        </div>
                                        <div className="space-y-1">
                                            <p className="font-display font-bold text-lg text-text-primary">Unlock Toy Integration</p>
                                            <p className="text-xs text-text-muted leading-relaxed max-w-md">
                                                Sync tactile sensations directly with LELO, Lovense, Kiiroo, We-Vibe, Fleshlight Launch, and Kiiroo Keon smart toys. Toy integration is enabled exclusively for Zanmi+ subscribers.
                                            </p>
                                        </div>

                                        {/* Visual preview of 6 supported toys from landing page */}
                                        <div className="w-full grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
                                            {SUPPORTED_HARDWARE.map(hw => (
                                                <div key={hw.brand} className="flex flex-col items-center gap-1.5 p-2 rounded-xl bg-white/5 border border-white/5">
                                                    <div className="w-12 h-12 rounded-lg overflow-hidden relative bg-black/40">
                                                        <Image src={hw.image} alt={hw.brand} fill className="object-cover" />
                                                    </div>
                                                    <span className="text-[10px] font-bold text-text-primary text-center truncate w-full">{hw.brand}</span>
                                                    <span className="text-[8px] text-emerald-400 font-bold uppercase tracking-wider">Supported</span>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Instructions Guide (available for preview) */}
                                        <div className="w-full">
                                            {renderInstructionsSection()}
                                        </div>

                                        {/* Suggest a toy right at the bottom of the preview list */}
                                        <div className="w-full">
                                            {renderSuggestToySection()}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={handlePurchaseAddon}
                                            disabled={purchasing}
                                            className="w-full py-3 rounded-xl bg-accent-primary text-white text-[10px] font-black uppercase tracking-widest hover:bg-accent-secondary transition-all cursor-pointer shadow-lg shadow-accent-primary/20"
                                        >
                                            {purchasing ? 'Redirecting...' : 'Unlock with Zanmi+ — $99/yr (~$8.25/mo)'}
                                        </button>
                                    </div>
                            ) : isConnected ? (
                                <div className="space-y-6">
                                    <div className="p-8 rounded-[2rem] bg-emerald-500/5 border border-emerald-500/20 flex flex-col items-center text-center space-y-4">
                                        <div className="flex gap-8">
                                            <div className="flex flex-col items-center gap-1">
                                                <Battery size={20} className="text-emerald-400" />
                                                <span className="text-[10px] font-black uppercase opacity-60">{batteryLevel}%</span>
                                            </div>
                                            <div className="flex flex-col items-center gap-1">
                                                <Activity size={20} className="text-emerald-400" />
                                                <span className="text-[10px] font-black uppercase opacity-60">{signalStrength}%</span>
                                            </div>
                                            <div className="flex flex-col items-center gap-1">
                                                <Cpu size={20} className="text-emerald-400" />
                                                <span className="text-[10px] font-black uppercase opacity-60">{connectedBrand || 'BLE'}</span>
                                            </div>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="font-display text-lg tracking-tight flex items-center gap-2 justify-center text-emerald-400">
                                                <span className="flex h-2 w-2">
                                                    <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-emerald-400 opacity-75" />
                                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                                                </span>
                                                Hardware Link Active
                                            </p>
                                            <p className="text-micro text-text-muted italic">
                                                {connectedName ? `${connectedName} connected` : 'Device connected'}
                                            </p>
                                        </div>

                                        <div className="flex gap-3 w-full">
                                            <button
                                                onClick={() => (useHardwareStore.getState() as any).triggerPulse(90, 1000)}
                                                className="flex-1 py-3 rounded-xl bg-accent-primary text-white text-[10px] font-black uppercase tracking-widest hover:bg-accent-secondary transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-accent-primary/20"
                                            >
                                                <Zap size={14} /> Test Connection
                                            </button>
                                            <button
                                                onClick={handleDisconnect}
                                                className="px-6 py-2 rounded-xl border border-danger/20 text-danger text-[10px] font-black uppercase tracking-widest hover:bg-danger hover:text-white transition-all cursor-pointer"
                                            >
                                                Disconnect
                                            </button>
                                        </div>
                                    </div>

                                    {/* Instructions Guide */}
                                    {renderInstructionsSection()}

                                    <div className="flex flex-col items-center gap-2 text-micro text-text-muted opacity-40 uppercase tracking-[0.3em]">
                                        <span>Monitoring Connection Data...</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    {/* Step-by-Step Connection Instructions */}
                                    {renderInstructionsSection()}

                                    {/* Supported Hardware Grid */}
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-text-muted">Compatible Hardware (6 Models)</p>
                                            <span className="text-[9px] text-text-muted">Tap brand to scan &amp; pair</span>
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                            {SUPPORTED_HARDWARE.map(hw => (
                                                <div
                                                    key={hw.brand}
                                                    onClick={() => handleScan(hw.brand)}
                                                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/5 border border-white/5 hover:border-emerald-500/40 hover:bg-emerald-500/[0.04] transition-all cursor-pointer group"
                                                >
                                                    <div className="w-12 h-12 rounded-xl overflow-hidden relative bg-black/40 shrink-0 border border-white/5">
                                                        <Image src={hw.image} alt={hw.brand} fill className="object-cover group-hover:scale-110 transition-transform duration-300" />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="font-bold text-xs text-text-primary truncate group-hover:text-emerald-300 transition-colors">{hw.brand}</p>
                                                        <p className="text-[10px] text-text-muted truncate">{hw.desc}</p>
                                                        <span className="text-[8px] font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1 mt-0.5">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Scan &amp; Pair
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        {/* Suggest a toy right at the bottom of the toy list */}
                                        {renderSuggestToySection()}
                                    </div>

                                    {/* Scanner / Available Devices Area */}
                                    <div className="p-6 sm:p-8 rounded-[2rem] bg-bg-primary/40 border border-dashed border-border/20 flex flex-col items-center justify-center text-center space-y-6 opacity-90 min-h-[220px] relative overflow-hidden">
                                        {isScanning && (
                                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                                <motion.div
                                                    animate={{ scale: [1, 5], opacity: [0.5, 0] }}
                                                    transition={{ repeat: Infinity, duration: 2 }}
                                                    className="w-20 h-20 rounded-full border border-emerald-400"
                                                />
                                                <motion.div
                                                    animate={{ scale: [1, 5], opacity: [0.3, 0] }}
                                                    transition={{ repeat: Infinity, duration: 2, delay: 1 }}
                                                    className="w-20 h-20 rounded-full border border-emerald-400"
                                                />
                                            </div>
                                        )}

                                        {nearbyDevices.length > 0 ? (
                                            <div className="w-full space-y-3 z-10">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5 justify-center">
                                                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                                    Found Available Device ({nearbyDevices.length})
                                                </p>
                                                {nearbyDevices.map(device => (
                                                    <div
                                                        key={device.id}
                                                        className="w-full p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between group transition-all text-left"
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            {device.image ? (
                                                                <div className="w-11 h-11 rounded-xl overflow-hidden relative bg-black/40 shrink-0 border border-emerald-500/20">
                                                                    <Image src={device.image} alt={device.name} fill className="object-cover" />
                                                                </div>
                                                            ) : (
                                                                <div className="w-11 h-11 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                                                                    <Disc size={18} className="animate-[spin_4s_linear_infinite]" />
                                                                </div>
                                                            )}
                                                            <div>
                                                                <p className="font-bold text-xs text-text-primary flex items-center gap-1.5">
                                                                    {device.name}
                                                                    <span className="px-1.5 py-0.5 rounded-full text-[8px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                                                        Ready
                                                                    </span>
                                                                </p>
                                                                <p className="text-[10px] text-text-muted uppercase tracking-widest">{device.brand} • {device.type}</p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => (useHardwareStore.getState() as any).triggerPulse(80, 800)}
                                                                className="p-2 rounded-xl bg-accent-primary/20 text-accent-primary hover:bg-accent-primary/30 text-xs font-bold transition-all cursor-pointer"
                                                                title="Test Vibration Pulse"
                                                            >
                                                                <Zap size={14} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={handleDisconnect}
                                                                className="p-2 rounded-xl border border-white/10 hover:border-red-500/40 text-text-muted hover:text-red-400 text-xs transition-all cursor-pointer"
                                                                title="Disconnect Device"
                                                            >
                                                                <X size={14} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                                <button
                                                    onClick={() => handleScan()}
                                                    className="text-micro text-text-muted hover:text-accent-primary transition-all font-black uppercase tracking-widest flex items-center gap-2 mx-auto justify-center pt-2 cursor-pointer"
                                                >
                                                    <RefreshCw size={12} /> Scan Again
                                                </button>
                                            </div>
                                        ) : scanStatus === 'unsupported' ? (
                                            <div className="w-full p-5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-left space-y-3 z-10">
                                                <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                                                    <AlertCircle size={16} className="shrink-0" />
                                                    <span>Web Bluetooth Not Supported in This Browser</span>
                                                </div>
                                                <p className="text-[11px] text-text-muted leading-relaxed">
                                                    {statusMessage || 'Web Bluetooth is not supported in this browser. To scan and pair your toy, please open Zanmi in Google Chrome, Microsoft Edge, Brave, or the Bluefy browser app on iOS.'}
                                                </p>
                                                <div className="flex flex-wrap gap-2 pt-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowInstructions(true)}
                                                        className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
                                                    >
                                                        View Browser Setup Guide
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            triggerLocalHaptic('TEST_PULSE');
                                                            (useHardwareStore.getState() as any).triggerPulse(80, 800);
                                                        }}
                                                        className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5"
                                                    >
                                                        <Activity size={12} /> Test Phone Vibration Instead
                                                    </button>
                                                </div>
                                            </div>
                                        ) : scanStatus === 'none_found' ? (
                                            <div className="w-full p-5 rounded-2xl bg-white/[0.03] border border-white/10 text-center space-y-4 z-10">
                                                <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-text-muted mx-auto border border-white/10">
                                                    <Bluetooth size={22} className="opacity-60" />
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="text-xs font-bold text-white">No Available Devices Detected</p>
                                                    <p className="text-[11px] text-text-muted max-w-sm mx-auto leading-relaxed">
                                                        Ensure your smart toy is powered on, in Bluetooth pairing mode (LED blinking rapidly), and not connected to another device or app.
                                                    </p>
                                                </div>
                                                <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
                                                    <button
                                                        onClick={() => handleScan()}
                                                        className="px-6 py-2.5 rounded-full bg-accent-primary text-white text-[10px] font-black uppercase tracking-widest hover:bg-accent-secondary transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-accent-primary/20"
                                                    >
                                                        <RefreshCw size={12} /> Try Scanning Again
                                                    </button>
                                                    <button
                                                        onClick={() => setShowInstructions(true)}
                                                        className="px-5 py-2.5 rounded-full border border-white/10 hover:bg-white/5 text-text-muted hover:text-white text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5"
                                                    >
                                                        <HelpCircle size={12} /> View Pairing Guide
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="w-16 h-16 rounded-full bg-surface flex items-center justify-center text-text-muted border border-border/20">
                                                    <Disc size={28} strokeWidth={1.5} />
                                                </div>
                                                <div className="space-y-3 z-10">
                                                    <p className="text-micro font-black uppercase tracking-widest text-text-primary">No Active Bridge Detected</p>
                                                    <p className="text-xs leading-relaxed text-text-muted px-4">
                                                        Ensure your smart device is powered on and in Bluetooth pairing mode.
                                                    </p>
                                                    <div className="flex flex-col gap-2.5">
                                                        <button
                                                            onClick={() => handleScan()}
                                                            disabled={isScanning}
                                                            className="px-8 py-3 bg-text-primary text-bg-primary rounded-full text-micro font-black uppercase tracking-widest hover:scale-105 transition-all flex items-center justify-center gap-2 mx-auto w-60 cursor-pointer shadow-xl"
                                                        >
                                                            {isScanning ? <RefreshCw className="animate-spin" size={14} /> : <Zap size={14} />}
                                                            {isScanning ? 'Scanning...' : 'Scan for Hardware'}
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                triggerLocalHaptic('TEST_PULSE');
                                                                (useHardwareStore.getState() as any).triggerPulse(80, 800);
                                                            }}
                                                            className="text-micro text-accent-primary hover:text-white transition-all font-black uppercase tracking-widest flex items-center gap-2 mx-auto justify-center py-2 px-6 rounded-full bg-accent-primary/5 border border-accent-primary/20 cursor-pointer"
                                                        >
                                                            <Activity size={12} /> Test Phone Vibration (Mobile)
                                                        </button>
                                                    </div>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Footer Help */}
                    <div className="pt-4 border-t border-white/10 flex justify-center shrink-0 relative z-10">
                        <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider flex items-center gap-1.5 text-center">
                            <Check size={12} className="text-emerald-400 shrink-0" />
                            Compatible with LELO, Lovense, Kiiroo, We-Vibe, Fleshlight Launch, Kiiroo Keon &amp; BLE Hardware
                        </span>
                    </div>
                </motion.div>
            </div>
            </>
        )}
    </AnimatePresence>
    );
}

/** Haptics / smart-toy sync is website-only; the store app never shows it. */
export function PhysicalBridgeModal(props: PhysicalBridgeModalProps) {
    const storeApp = useIsStoreApp();
    if (storeApp) return null;
    return <PhysicalBridgeModalWeb {...props} />;
}
