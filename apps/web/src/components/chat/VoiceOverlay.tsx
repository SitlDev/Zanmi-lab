"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, PhoneOff, Sparkles, AlertCircle } from 'lucide-react';
import { Portrait } from '../portraits/Portrait';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { useSettingsStore } from '@/hooks/useSettingsStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { cn } from '@/lib/utils';
import { useConversation, ConversationProvider } from '@elevenlabs/react';
import { micErrorMessage, inAppBrowserWarning } from '@/lib/voice-access';
import { useChatStore } from '@/hooks/useChatStore';
import { useActivePortrait } from '@/hooks/useActivePortrait';

interface VoiceOverlayProps {
    isOpen: boolean;
    onClose: () => void;
    onMessage: (text: string) => void;
    isAISpeaking: boolean;
}

const VoiceOverlayInner: React.FC<VoiceOverlayProps> = ({
    isOpen,
    onClose,
}) => {
    const { data } = useOnboardingStore();
    const { isWhisperMode } = useSettingsStore();
    const { mood, avatarId, avatarGender, partnerAge, name: partnerName } = useRelationshipStore();
    const portrait = useActivePortrait();
    const [volumeLevel, setVolumeLevel] = useState(0);
    // Video calls step 1: looping idle clip of the companion (lib/call-idle-clip). Fades in over the portrait.
    const [idleClipUrl, setIdleClipUrl] = useState<string | null>(null);
    const [idleClipPlaying, setIdleClipPlaying] = useState(false);
    const [sttError, setSttError] = useState<string | null>(null);
    const [isFetchingToken, setIsFetchingToken] = useState(false);
    const [isReconnecting, setIsReconnecting] = useState(false);
    const [inAppNotice] = useState<string | null>(() => inAppBrowserWarning());

    // A dropped call reconnects once by itself; the user only sees an error if that fails too.
    const isOpenRef = useRef(isOpen);
    isOpenRef.current = isOpen;
    const reconnectsLeftRef = useRef(1);
    const droppedRef = useRef(false); // last disconnect was an error, not the user or her hanging up
    const connectRef = useRef<() => Promise<void>>(async () => {});

    // ── ElevenLabs WebRTC Conversation ─────────────────────────────────────────
    const conversation = useConversation({
        onConnect: () => {
            console.log('[ElevenLabs] Connected');
            setSttError(null);
            setIsReconnecting(false);
        },
        onDisconnect: (details: any) => {
            console.log('[ElevenLabs] Disconnected:', details);
            droppedRef.current = details?.reason === 'error';
            if (details && details.reason === 'error') {
                if (isOpenRef.current && reconnectsLeftRef.current > 0) {
                    reconnectsLeftRef.current -= 1;
                    setIsReconnecting(true);
                    setSttError(null);
                    setTimeout(() => {
                        if (isOpenRef.current) connectRef.current();
                    }, 1200);
                    return;
                }
                setIsReconnecting(false);
                const errMsg = details.message || details.closeReason || 'Call disconnected unexpectedly.';
                setSttError(errMsg);
            }
        },
        onMessage: async ({ message, source }: { message: string; source: string }) => {
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('zanmi:user-activity'));
            }
            const role = source === 'ai' ? 'assistant' : 'user';
            const localId = `voice-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            const nowIso = new Date().toISOString();
            const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

            const newMsg = {
                id: localId,
                role: role as 'user' | 'assistant',
                content: message,
                timestamp: nowTime,
                createdAt: nowIso,
            };

            // 1. Instantly show in UI with proper sorting keys
            const state = useChatStore.getState();
            state.setMessages([...state.messages, newMsg as any]);

            // 2. Persist to DB asynchronously with REST API fallback
            try {
                const { saveChatMessage } = await import('@/actions/relationship');
                const res = await saveChatMessage({
                    role: role as 'user' | 'assistant',
                    content: message,
                });
                if (res?.success && res?.id) {
                    const currentState = useChatStore.getState();
                    currentState.setMessages(
                        currentState.messages.map(m => m.id === localId ? { ...m, id: res.id } : m)
                    );
                } else {
                    await fetch('/api/messages', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ role, content: message })
                    });
                }
            } catch (err) {
                console.warn('[VoiceOverlay] Server Action error, falling back to REST API:', err);
                try {
                    await fetch('/api/messages', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ role, content: message })
                    });
                } catch (apiErr) {
                    console.error('[VoiceOverlay] REST API fallback failed:', apiErr);
                }
            }
        },
        onError: (error: any) => {
            console.error('[ElevenLabs Error]', error);
            const msg = typeof error === 'string' ? error : (error?.message || 'Connection error');
            setSttError(msg);
        },
    });

    const isConnected  = conversation.status === 'connected';
    const isConnecting = conversation.status === 'connecting';
    const aiSpeaking   = conversation.isSpeaking;

    const isStartingRef = useRef(false);

    // ── Connect / disconnect on open/close ─────────────────────────────────────
    const connectToElevenLabs = useCallback(async () => {
        if (isStartingRef.current || conversation.status === 'connecting' || conversation.status === 'connected') {
            return;
        }
        isStartingRef.current = true;
        setIsFetchingToken(true);
        setSttError(null);
        try {
            const userName    = (data as any).userName || (data as any).name || 'there';
            const pName       = partnerName || (data as any).partnerName || 'your companion';
            const moodStr     = mood || 'warm and loving';

            const params = new URLSearchParams({ userName, partnerName: pName, mood: moodStr });
            const res = await fetch(`/api/elevenlabs/agent?${params}`);
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.error) {
                throw new Error(json.error || `Failed to fetch session token (${res.status})`);
            }

            try {
                await conversation.startSession({
                    signedUrl: json.signedUrl,
                    dynamicVariables: json.dynamicVariables,
                    overrides: {
                        agent: {
                            prompt: {
                                prompt: json.systemPrompt,
                            },
                            ...(json.firstMessage ? { firstMessage: json.firstMessage } : {}),
                        },
                        ...(json.voiceId ? { tts: { voiceId: json.voiceId } } : {}),
                    },
                });
            } catch (sessionErr: any) {
                const errStr = String(sessionErr?.message || sessionErr || '');
                if (errStr.toLowerCase().includes('first_message') || errStr.toLowerCase().includes('override')) {
                    console.warn('[ElevenLabs] first_message override disallowed by agent config. Retrying without firstMessage override payload...');
                    await conversation.startSession({
                        signedUrl: json.signedUrl,
                        dynamicVariables: json.dynamicVariables,
                        overrides: {
                            agent: {
                                prompt: {
                                    prompt: json.systemPrompt,
                                },
                            },
                        },
                    });
                } else {
                    throw sessionErr;
                }
            }
        } catch (e: any) {
            console.error('[ElevenLabs connect error]', e);
            const isMicError = ['NotAllowedError', 'SecurityError', 'NotFoundError', 'NotReadableError', 'OverconstrainedError', 'AbortError'].includes(String(e?.name || ''));
            setSttError(isMicError ? micErrorMessage(e) : (e?.message || 'Failed to connect'));
        } finally {
            isStartingRef.current = false;
            setIsFetchingToken(false);
        }
    }, [conversation.status, data, partnerName, mood]);
    connectRef.current = connectToElevenLabs;

    // ── Idle clip: fetch when the call opens; while it's being made, check again every 20s (up to ~5 min) ──
    useEffect(() => {
        if (!isOpen) { setIdleClipPlaying(false); return; }
        let cancelled = false;
        let tries = 0;
        let timer: ReturnType<typeof setTimeout> | null = null;
        const check = async () => {
            try {
                const { getCompanionIdleClip } = await import('@/actions/chat');
                const r = await getCompanionIdleClip();
                if (cancelled) return;
                if (r.status === 'ready' && r.url) setIdleClipUrl(r.url);
                else if (r.status === 'pending' && ++tries < 15) timer = setTimeout(check, 20_000);
            } catch { /* the still portrait stays */ }
        };
        check();
        return () => { cancelled = true; if (timer) clearTimeout(timer); };
    }, [isOpen]);

    // ── Keep the screen on during a call (phones lock after ~30s and that cuts the mic) ──
    useEffect(() => {
        if (!isOpen || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
        let lock: any = null;
        let cancelled = false;
        const acquire = async () => {
            try {
                if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
                lock = await (navigator as any).wakeLock.request('screen');
                if (cancelled) lock.release().catch(() => {});
            } catch {
                // Low battery mode or an unsupported browser: the call still works, the screen may dim.
            }
        };
        const onVisible = () => {
            if (document.visibilityState === 'visible') {
                acquire();
                // Coming back to the app after a drop while it was hidden: reconnect.
                if (isOpenRef.current && droppedRef.current && !isStartingRef.current) {
                    droppedRef.current = false;
                    connectRef.current();
                }
            }
        };
        acquire();
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            cancelled = true;
            document.removeEventListener('visibilitychange', onVisible);
            if (lock && !lock.released) lock.release().catch(() => {});
        };
    }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (isOpen) {
            if (typeof window !== 'undefined') {
                (window as any).__zanmi_voice_active = true;
                window.dispatchEvent(new CustomEvent('zanmi:voice-active'));
            }
            reconnectsLeftRef.current = 1;
            droppedRef.current = false;
            setIsReconnecting(false);
            connectToElevenLabs();
        } else {
            if (typeof window !== 'undefined') {
                (window as any).__zanmi_voice_active = false;
            }
            isStartingRef.current = false;
            setIsFetchingToken(false);
            conversation.endSession();
        }
    }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

    // ── Waveform visualizer ────────────────────────────────────────────────────
    useEffect(() => {
        if (isOpen && isConnected) {
            const interval = setInterval(() => {
                setVolumeLevel(aiSpeaking ? Math.random() : Math.random() * 0.25);
            }, 120);
            return () => clearInterval(interval);
        }
        setVolumeLevel(0);
    }, [isOpen, isConnected, aiSpeaking]);

    if (!isOpen) return null;

    const isBusyConnecting = isFetchingToken || isConnecting || isReconnecting;

    // Derived display states
    const statusLabel = isReconnecting ? 'Reconnecting...'
        : isBusyConnecting ? 'Connecting...'
        : aiSpeaking    ? 'Speaking...'
        : isConnected   ? 'Listening...'
        : 'Disconnected';

    const statusColor = aiSpeaking   ? 'bg-accent-primary'
        : isConnected  ? 'bg-red-400'
        : isBusyConnecting ? 'bg-yellow-400'
        : 'bg-white/20';

    const glowBg = aiSpeaking  ? 'bg-accent-primary/30'
        : isConnected ? 'bg-red-900/20'
        : 'bg-accent-primary/10';

    const displayName = partnerName || (data as any).partnerName || 'Your Companion';

    return (
        <motion.div
            initial={{ opacity: 0, y: "100%" }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: "100%" }}
            transition={{ type: 'spring', damping: 28, stiffness: 220 }}
            className="fixed inset-0 z-[100] bg-bg-primary/95 backdrop-blur-3xl flex flex-col items-center justify-start md:justify-center p-6 md:p-8 overflow-y-auto"
        >
            {/* Ambient Background Glow */}
            <div className={cn(
                "absolute inset-0 transition-all duration-[2000ms] opacity-30 pointer-events-none",
                glowBg
            )} />

            {/* Top Bar */}
            <header className="absolute top-0 left-0 right-0 p-8 flex justify-between items-center z-10">
                <div className="flex items-center gap-3">
                    <div className={cn("w-2 h-2 rounded-full animate-pulse", statusColor)} />
                    <p className="text-[10px] font-black tracking-[0.3em] uppercase opacity-60">
                        {statusLabel}
                    </p>
                </div>
                <button
                    onClick={onClose}
                    className="p-3 rounded-full hover:bg-white/5 transition-colors"
                >
                    <X size={24} className="text-text-muted" />
                </button>
            </header>

            {/* Portrait + Waveform */}
            <div className="relative z-10 w-full max-w-lg flex flex-col items-center justify-center gap-6 mt-20 md:mt-0">

                <div className="relative w-64 h-64 md:w-80 md:h-80 flex items-center justify-center">
                    {/* Glow backdrop */}
                    <div className={cn(
                        "absolute inset-0 rounded-full blur-3xl animate-pulse transition-colors duration-500",
                        aiSpeaking   ? "bg-accent-primary/30" :
                        isConnected  ? "bg-red-500/20" : "bg-accent-primary/10"
                    )} />

                    {/* Premium Concentric Liquid Wave Rings */}
                    {[...Array(3)].map((_, i) => (
                        <motion.div
                            key={i}
                            className={cn(
                                "absolute rounded-full border border-white/5",
                                aiSpeaking   ? "bg-accent-primary/10 shadow-[0_0_50px_rgba(225,29,72,0.15)]" :
                                isConnected  ? "bg-red-500/5 shadow-[0_0_50px_rgba(239,68,68,0.1)]" : "bg-accent-primary/2"
                            )}
                            style={{
                                width: `calc(100% + ${40 + i * 40}px)`,
                                height: `calc(100% + ${40 + i * 40}px)`,
                                filter: 'blur(4px)',
                            }}
                            animate={{
                                scale: isConnected 
                                    ? [1, 1 + (volumeLevel * (0.08 + i * 0.05)), 1]
                                    : 1,
                                opacity: isConnected ? [0.2 - i * 0.05, 0.45 - i * 0.1, 0.2 - i * 0.05] : 0.05,
                                rotate: [0, 360 * (i % 2 === 0 ? 1 : -1)]
                            }}
                            transition={{
                                duration: 8 + i * 4,
                                repeat: Infinity,
                                ease: "linear"
                            }}
                        />
                    ))}

                    {/* Portrait */}
                    <div className="relative w-full h-full rounded-full p-2 bg-gradient-to-tr from-accent-primary/40 to-accent-secondary/40 shadow-2xl backdrop-blur-md">
                        <div className="w-full h-full rounded-full overflow-hidden bg-bg-secondary relative">
                            {portrait ? (
                                <Portrait portrait={portrait} mood={mood} className="scale-110" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                    <Sparkles size={40} className="text-accent-primary animate-pulse" />
                                </div>
                            )}
                            {/* Looping idle clip: the companion is "on camera" from the first second of the call.
                                Live lip sync (lab plan #13, step 2) will fade in above this layer. */}
                            {idleClipUrl && (
                                <video
                                    key={idleClipUrl}
                                    src={idleClipUrl}
                                    autoPlay
                                    loop
                                    muted
                                    playsInline
                                    preload="auto"
                                    aria-hidden="true"
                                    onPlaying={() => setIdleClipPlaying(true)}
                                    onError={() => setIdleClipPlaying(false)}
                                    className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ${idleClipPlaying ? 'opacity-100' : 'opacity-0'} ${aiSpeaking ? 'scale-[1.04]' : 'scale-100'}`}
                                />
                            )}
                        </div>
                        {isWhisperMode && (
                            <div className="absolute inset-0 rounded-full border-4 border-accent-warm/30 animate-pulse pointer-events-none" />
                        )}
                    </div>
                </div>

                {/* Name + Status */}
                <div className="mt-10 text-center space-y-3">
                    <h2 className="text-2xl font-display font-bold">{displayName}</h2>

                    <AnimatePresence mode="wait">
                        {sttError ? (
                            <motion.p
                                key="error"
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                className="text-xs text-red-400 flex items-center gap-1 justify-center"
                            >
                                <AlertCircle size={12} /> {sttError}
                            </motion.p>
                        ) : (
                            <motion.p
                                key="status"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 0.6 }}
                                exit={{ opacity: 0 }}
                                className="text-sm italic opacity-60"
                            >
                                {isReconnecting
                                    ? '"Lost you for a second, reconnecting..."'
                                    : isBusyConnecting
                                    ? '"Connecting call..."'
                                    : aiSpeaking
                                        ? '"Let me finish my thought..."'
                                        : isConnected
                                            ? '"Just speak — I can hear you..."'
                                            : '"Call ended."'}
                            </motion.p>
                        )}
                    </AnimatePresence>
                    {inAppNotice && !sttError && (
                        <p className="text-xs text-yellow-300/90 max-w-xs mx-auto">{inAppNotice}</p>
                    )}
                </div>
            </div>

            {/* Bottom Controls */}
            <div className="mt-auto w-full max-w-2xl px-8 pb-12 z-10">
                <div className="flex items-center justify-center">
                    <button
                        onClick={onClose}
                        className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-red-500 flex items-center justify-center text-white shadow-[0_15px_40px_rgba(239,68,68,0.4)] hover:scale-110 active:scale-95 transition-all duration-300"
                        aria-label="End call"
                    >
                        <PhoneOff size={32} />
                    </button>
                </div>
            </div>
        </motion.div>
    );
};

export const VoiceOverlay: React.FC<VoiceOverlayProps> = (props) => {
    return (
        <ConversationProvider>
            <VoiceOverlayInner {...props} />
        </ConversationProvider>
    );
};
