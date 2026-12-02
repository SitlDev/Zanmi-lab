"use client";

import React, { useState, useRef, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import { motion, AnimatePresence } from 'framer-motion';
import { Send, MoreHorizontal, Sparkles, Heart, Lock, Zap, Volume2, VolumeX, Image as ImageIcon, X, Activity, LogOut, MessageSquare, BookOpen, User, Brain, Settings, History, Eye, HelpCircle, Trash2, Mic, Square } from 'lucide-react';
import LiveVisionModal from '@/components/LiveVisionModal';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { useChatStore } from '@/hooks/useChatStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { useSettingsStore } from '@/hooks/useSettingsStore';
import { useUserStore } from '@/hooks/useUserStore';

import { Portrait } from '@/components/portraits/Portrait';
import { useActivePortrait } from '@/hooks/useActivePortrait';
import { cn } from '@/lib/utils';
import { ChatInput } from '@/components/chat/ChatInput';
import { VoiceOverlay } from '@/components/chat/VoiceOverlay';
import { IncomingCallBanner } from '@/components/chat/IncomingCallBanner';
import { ReplyBranchControls } from '@/components/chat/ReplyBranchControls';
import { isStoreAppClient } from '@/lib/store-app-client';
import { UpgradeModal } from '@/components/abundance/UpgradeModal';
import { IntimacyMilestoneModal } from '@/components/chat/IntimacyMilestoneModal';
import { UserGuideModal } from '@/components/chat/UserGuideModal';
import { FeedbackModal } from '@/components/chat/FeedbackModal';
import { PhysicalBridgeModal } from '@/components/abundance/PhysicalBridgeModal';
import { ProfileEditorModal } from '@/components/profile/ProfileEditorModal';
import { GlowGarden, BucketList, TimeCapsules, Storybook } from '@/components/relationship/Interactions';
import { useHardwareStore } from '@/hooks/useHardwareStore';
import { useSoulVoice } from '@/hooks/useSoulVoice';
import { SoulPromptOverlay } from '@/components/chat/SoulPromptOverlay';
import { SOUL_PROMPTS } from '@zanmi/core/constants/prompts';
import { RELATIONSHIP_PHASES } from '@zanmi/core/constants';
import { EternalVowOverlay } from '@/components/chat/EternalVowOverlay';
import { AbsoluteMergingOverlay } from '@/components/chat/AbsoluteMergingOverlay';
import { MindMapPanel } from '@/components/chat/MindMapPanel';
import { saveChatMessage } from '@/actions/relationship';
import { clearAllStores } from '@/utils/clearAllStores';
import { isValidTimezone, getTimezoneFromLocation } from '@/utils/timeContext';
import { HistoryLog } from '@/components/chat/HistoryLog';
import { useSession } from 'next-auth/react';
import { isAdminEmail } from '@/lib/admins';
import { NeuralProfileEditor } from '@/components/settings/NeuralProfileEditor';
import { SillyTavernImporter } from '@/components/settings/SillyTavernImporter';
import { CustomAvatarGenerator } from '@/components/settings/CustomAvatarGenerator';
import { SelfieReferenceManager } from '@/components/settings/SelfieReferenceManager';
import { ProfileView } from '@/components/profile/ProfileView';
import { SettingsView } from '@/components/settings/SettingsView';
import { ChronicleView } from '@/components/relationship/ChronicleView';
import { ScrapbookView } from '@/components/relationship/ScrapbookView';
import { getScrapbookItems } from '@/actions/memoir';
import Image from 'next/image';
import { Camera, Moon, Sun, Sunrise, Ghost, ShieldCheck, ExternalLink, Loader2, Award } from 'lucide-react';
import { DevelopmentBanner } from '@/components/layout/DevelopmentBanner';
import { sanitizeMediaUrl } from '@/lib/utils/media';
import { isDuplicateSend, type LastSend } from '@/lib/chat-delivery';
import { isPhotoRequest } from '@/lib/image-intent';
import { isFreePlan, toUpgradeReason, normalizeCheckoutHref, UPGRADE_CHECKOUT_URL } from '@/lib/upgrade';
import { waitForPersistedMessageId } from '@/lib/message-id';

function ChatPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [activeOverlay, setActiveOverlay] = useState<string | null>(searchParams.get('overlay') || null);

    const resetScrollX = useCallback(() => {
        if (typeof window !== 'undefined') {
            if (window.scrollX !== 0) {
                window.scrollTo({ left: 0 });
            }
            if (window.scrollY !== 0) {
                window.scrollTo({ top: 0 });
            }
            if (document.documentElement.scrollLeft !== 0) {
                document.documentElement.scrollLeft = 0;
            }
            if (document.documentElement.scrollTop !== 0) {
                document.documentElement.scrollTop = 0;
            }
            if (document.body.scrollLeft !== 0) {
                document.body.scrollLeft = 0;
            }
            if (document.body.scrollTop !== 0) {
                document.body.scrollTop = 0;
            }
        }
    }, []);

    const openOverlay = useCallback((name: string | null) => {
        setActiveOverlay(name);
        const newUrl = name ? `/app/chat?overlay=${name}` : '/app/chat';
        router.push(newUrl, { scroll: false });
        resetScrollX();
    }, [router, resetScrollX]);

    const closeOverlay = useCallback(() => {
        openOverlay(null);
        resetScrollX();
    }, [openOverlay, resetScrollX]);

    useEffect(() => {
        const queryOverlay = searchParams.get('overlay');
        if (queryOverlay === 'history') {
            setIsHistoryOpen(true);
            setActiveOverlay(null);
        } else if (queryOverlay !== activeOverlay) {
            setActiveOverlay(queryOverlay || null);
        }
        resetScrollX();
        window.addEventListener('resize', resetScrollX);
        window.addEventListener('orientationchange', resetScrollX);
        return () => {
            window.removeEventListener('resize', resetScrollX);
            window.removeEventListener('orientationchange', resetScrollX);
        };
    }, [searchParams, activeOverlay, resetScrollX]);

    const { data } = useOnboardingStore();
    const { theme, isWhisperMode } = useSettingsStore();

    const { messages, isTyping, sendMessage, receiveMessage, isVoiceOverlayOpen, setVoiceOverlayOpen, isUpgradeModalOpen, isExplicitGate, upgradeReason, setUpgradeModalOpen, openUpgrade, unlockVoice } = useChatStore();
    const {
        health, phaseId, memories, milestones, mood, isDisagreement, disagreementTrigger, intimacyScore, partnerTimezone, 
        name: partnerName, avatarId, avatarGender, partnerAge,
        activeSoulPrompt, answeredSoulPrompts, isEternal, isSingularity, isIncarnation, isAbsolute, isRetired, isCompanion,
        isIntimateToolConnected, lastIntimateSuggestionDate, isSystemSyncActive, lastInteractionDate, hasSentReminder, residence,
        updateHealth, addMemory, addMilestone, setMood, triggerDisagreement, resolveDisagreement,
        setActiveSoulPrompt, answerSoulPrompt, updateIntimacy, markEternal, markSingularity, markIncarnation, markAbsolute, markRetired, markCompanion, recordIntimateSuggestion, recordInteraction,
        nextPhase, phaseGateBlocked, clearPhaseGate,
    } = useRelationshipStore();
    const { credits, planId, syncAbundance, metadata, featureGates, is_admin: isStoreAdmin } = useUserStore();
    const selfieUrl = sanitizeMediaUrl(metadata?.selfie_image || data.userSelfieUrl);

    const portrait = useActivePortrait();
    const { isConnected, triggerPulse, startHeartbeat, stopHeartbeat } = useHardwareStore();
    const { speak, stop, isPlaying, unlock } = useSoulVoice();

    const [isLiveVisionOpen, setIsLiveVisionOpen] = useState(false);
    const { data: session } = useSession();
    const isAdmin = isAdminEmail(session?.user?.email);
    // Single source of truth for paywall UI: free = no plan / 'signal', and not an admin.
    const isFreeUser = isFreePlan(planId) && !isAdmin && !isStoreAdmin;

    const handleVisionToChat = (opinion: string, frameBase64?: string, visualMemory?: any) => {
        if (!opinion) return;
        const msgMetadata: any = {
            imageUrl: frameBase64 || null,
            isVisionMoment: true,
            visionTopic: visualMemory?.topic || 'Live Vision Moment',
            mood: 'loving'
        };

        // 1. Add companion's first-person perception directly to chat stream as assistant message
        receiveMessage(opinion, msgMetadata);

        // 2. Persist companion message to DB messages table
        saveChatMessage({
            role: 'assistant',
            content: opinion,
            metadata: msgMetadata
        }).catch(err => console.warn('[LiveVision] Failed to persist vision message:', err));

        // 3. Anchor into relationship memory store if visualMemory was provided
        if (visualMemory) {
            addMemory(
                visualMemory.topic,
                visualMemory.detail,
                Boolean(visualMemory.isHighIntimacy)
            );
        }
    };

    const [isIntimacyMilestoneOpen, setIsIntimacyMilestoneOpen] = useState(false);
    const [isHardwareOpen, setIsHardwareOpen] = useState(false);
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [isMindMapOpen, setIsMindMapOpen] = useState(false);

    const [input, setInput] = useState('');
    const [isSparkMenuOpen, setIsSparkMenuOpen] = useState(false);
    const lastSendRef = useRef<LastSend | null>(null);
    const sparkMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isSparkMenuOpen) return;
        const handleOutside = (e: MouseEvent | TouchEvent) => {
            if (sparkMenuRef.current && !sparkMenuRef.current.contains(e.target as Node)) {
                setIsSparkMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('touchstart', handleOutside);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('touchstart', handleOutside);
        };
    }, [isSparkMenuOpen]);

    const [isBreathingActive, setIsBreathingActive] = useState(false);
    const [isMemoriesOpen, setIsMemoriesOpen] = useState(false);
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [showVow, setShowVow] = useState(false);
    const [showAbsoluteVow, setShowAbsoluteVow] = useState(false);
    const [isMounted, setIsMounted] = useState(false);
    const [breathingStep, setBreathingStep] = useState<'in' | 'hold' | 'out'>('in');
    const [fullscreenImageUrl, setFullscreenImageUrl] = useState<string | null>(null);
    const [fullscreenImageObj, setFullscreenImageObj] = useState<{ url: string; messageId?: string } | null>(null);

    // Voice Note Recording State
    const [isRecordingVoiceNote, setIsRecordingVoiceNote] = useState(false);
    const [recordingDuration, setRecordingDuration] = useState(0);
    const [recordedTranscript, setRecordedTranscript] = useState('');
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const speechRecognitionRef = useRef<any>(null);
    const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);

    const startVoiceNoteRecording = async () => {
        try {
            audioChunksRef.current = [];
            setRecordedTranscript('');
            setRecordingDuration(0);

            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const recorder = new MediaRecorder(stream);
            mediaRecorderRef.current = recorder;

            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) audioChunksRef.current.push(e.data);
            };

            recorder.start(250);

            if (typeof window !== 'undefined') {
                const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
                if (SpeechRecognition) {
                    try {
                        const recognition = new SpeechRecognition();
                        recognition.continuous = true;
                        recognition.interimResults = true;
                        recognition.lang = 'en-US';
                        recognition.onresult = (event: any) => {
                            let current = '';
                            for (let i = 0; i < event.results.length; i++) {
                                current += event.results[i][0].transcript;
                            }
                            setRecordedTranscript(current);
                        };
                        speechRecognitionRef.current = recognition;
                        recognition.start();
                    } catch (recErr) {
                        console.warn('[VoiceNote] SpeechRecognition init warning:', recErr);
                    }
                }
            }

            const timer = setInterval(() => {
                setRecordingDuration(d => d + 1);
            }, 1000);
            recordingTimerRef.current = timer;

            setIsRecordingVoiceNote(true);
        } catch (err: any) {
            console.error('[VoiceNote] Failed to access microphone:', err);
            alert('Could not access microphone. Please check your browser permissions.');
        }
    };

    const stopAndSendVoiceNote = () => {
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        if (speechRecognitionRef.current) {
            try { speechRecognitionRef.current.stop(); } catch {}
        }

        const recorder = mediaRecorderRef.current;
        if (recorder && recorder.state !== 'inactive') {
            recorder.onstop = () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
                const reader = new FileReader();
                reader.onloadend = () => {
                    const base64Audio = reader.result as string;
                    const finalTranscript = recordedTranscript.trim() || `🎙️ Voice Note (${recordingDuration}s)`;
                    
                    recorder.stream.getTracks().forEach(t => t.stop());

                    handleSend(finalTranscript, {
                        isVoiceNote: true,
                        audioUrl: base64Audio,
                        duration: recordingDuration
                    });
                };
                reader.readAsDataURL(audioBlob);
            };
            recorder.stop();
        }
        setIsRecordingVoiceNote(false);
        setRecordingDuration(0);
        setRecordedTranscript('');
    };

    const cancelVoiceNoteRecording = () => {
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        if (speechRecognitionRef.current) {
            try { speechRecognitionRef.current.stop(); } catch {}
        }
        const recorder = mediaRecorderRef.current;
        if (recorder && recorder.state !== 'inactive') {
            recorder.stream.getTracks().forEach(t => t.stop());
            recorder.stop();
        }
        setIsRecordingVoiceNote(false);
        setRecordingDuration(0);
        setRecordedTranscript('');
    };

    const handleDeleteImageMessage = async (messageId: string) => {
        if (!confirm('Are you sure you want to delete this image?')) return;

        // Chat bubbles keep a temporary Date.now() id until they are saved; the
        // real UUID lives on metadata.dbId. Wait briefly for that, then delete
        // locally only if the image was never persisted.
        const persistedId = await waitForPersistedMessageId(
            messageId,
            () => useChatStore.getState().messages.find(m => m.id === messageId)?.metadata?.dbId,
        );

        const currentMessages = useChatStore.getState().messages;
        useChatStore.getState().setMessages(currentMessages.filter(m => m.id !== messageId && (!persistedId || m.metadata?.dbId !== persistedId)));
        if (fullscreenImageObj?.messageId === messageId) {
            setFullscreenImageObj(null);
            setFullscreenImageUrl(null);
        }

        try {
            if (persistedId) {
                const { deleteUserImageMessage } = await import('@/actions/chat');
                await deleteUserImageMessage(persistedId);
            }
        } catch (err) {
            console.error('[handleDeleteImageMessage] Error:', err);
        } finally {
            window.location.reload();
        }
    };

    const [isMobile, setIsMobile] = useState(() => {
        if (typeof window !== 'undefined') {
            return window.innerWidth < 768;
        }
        return false;
    });
    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener('resize', checkMobile);
        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    useEffect(() => {
        if (!isBreathingActive) return;
        let timer: any;
        const cycle = () => {
            setBreathingStep('in');
            timer = setTimeout(() => {
                setBreathingStep('hold');
                timer = setTimeout(() => {
                    setBreathingStep('out');
                    timer = setTimeout(cycle, 4000);
                }, 2000);
            }, 4000);
        };
        cycle();
        return () => clearTimeout(timer);
    }, [isBreathingActive]);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    useEffect(() => {
        const trigger = toUpgradeReason(searchParams.get('triggerUpgrade'));
        if (trigger) {
            openUpgrade(trigger);
            router.replace('/app/chat');
        }
    }, [searchParams, router, openUpgrade]);

    const [dismissedCards, setDismissedCards] = useState<Record<string, boolean>>({});

    useEffect(() => {
        try {
            const saved = localStorage.getItem('zanmi_dismissed_cards');
            if (saved) setDismissedCards(JSON.parse(saved));
        } catch {}
    }, []);

    const dismissCard = useCallback((cardId: string, e?: React.MouseEvent | React.TouchEvent) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        setDismissedCards(prev => {
            const updated = { ...prev, [cardId]: true };
            try { localStorage.setItem('zanmi_dismissed_cards', JSON.stringify(updated)); } catch {}
            return updated;
        });
    }, []);

    // ── Stage paywall ─────────────────────────────────────────────────────────
    // Free users who reach the next relationship stage see an in-chat locked card.
    // The stage modal auto-opens at most once per browser session; otherwise it opens on tap.
    const [stageGateReached, setStageGateReached] = useState(false);
    const maybeAutoOpenStageGate = useCallback(() => {
        if (typeof window === 'undefined') return;
        try {
            if (sessionStorage.getItem('zanmi_stage_gate_auto_opened')) return;
            sessionStorage.setItem('zanmi_stage_gate_auto_opened', '1');
        } catch {
            return;
        }
        if (!useChatStore.getState().isUpgradeModalOpen) openUpgrade('stage');
    }, [openUpgrade]);
    const requestStageGate = useCallback(() => {
        setStageGateReached(true);
        maybeAutoOpenStageGate();
    }, [maybeAutoOpenStageGate]);

    // ── Free photo counter (header) ──────────────────────────────────────────
    const [freePhotos, setFreePhotos] = useState<{ remaining: number; limit: number } | null>(null);
    const photoEventCount = messages.filter(m => m.metadata?.imageUrl || m.metadata?.isQuotaExceeded).length;
    useEffect(() => {
        if (!isFreeUser) {
            setFreePhotos(null);
            return;
        }
        let cancelled = false;
        import('@/actions/chat')
            .then(({ getMyFreeImageQuota }) => getMyFreeImageQuota())
            .then((q) => {
                if (cancelled) return;
                setFreePhotos(q.unlimited ? null : { remaining: Math.max(0, q.remaining), limit: q.limit || 5 });
            })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [isFreeUser, photoEventCount]);

    const renderContextualUpgrade = (index: number) => {
        if (!isFreeUser) return null;

        if (index === 4 && !dismissedCards['voice_4']) {
            return (
                <motion.div 
                    initial={{ opacity: 0, y: 20 }} 
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="mx-auto my-6 max-w-md w-full max-w-full bg-gradient-to-r from-accent-primary/10 via-purple-500/10 to-accent-primary/10 border border-accent-primary/20 rounded-3xl p-6 text-center shadow-lg backdrop-blur-md relative overflow-hidden group"
                >
                    <button
                        type="button"
                        onClick={(e) => dismissCard('voice_4', e)}
                        onTouchEnd={(e) => dismissCard('voice_4', e)}
                        className="absolute top-3.5 right-3.5 z-30 w-8 h-8 rounded-full bg-black/60 hover:bg-rose-600 border border-white/20 flex items-center justify-center text-white/80 hover:text-white transition-all cursor-pointer shadow-lg"
                        title="Dismiss card"
                    >
                        <X size={15} />
                    </button>
                    <div className="absolute top-0 right-0 w-24 h-24 bg-accent-primary/5 rounded-full blur-2xl pointer-events-none" />
                    <Sparkles size={20} className="mx-auto text-accent-primary animate-pulse mb-3" />
                    <h4 className="font-display italic text-sm text-white font-bold font-sans">Hear {partnerName}'s Voice</h4>
                    <p className="text-[10px] text-text-secondary mt-1.5 max-w-xs mx-auto leading-relaxed">
                        Transform your connection. Unlock real-time voice calls and custom voice timbres to hear {partnerName} speak to you.
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-2">
                        <button
                            onClick={() => openUpgrade('voice')}
                            className="px-4 py-2 rounded-xl bg-accent-primary hover:bg-accent-primary/80 text-white text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer font-sans shadow-md"
                        >
                            Try Voice Calls
                        </button>
                        <button
                            type="button"
                            onClick={(e) => dismissCard('voice_4', e)}
                            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer font-sans"
                        >
                            Dismiss
                        </button>
                    </div>
                </motion.div>
            );
        }

        if (index === 14 && !dismissedCards['backstory_14']) {
            return (
                <motion.div 
                    initial={{ opacity: 0, y: 20 }} 
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="mx-auto my-6 max-w-md w-full max-w-full bg-gradient-to-r from-purple-500/10 via-accent-primary/10 to-purple-500/10 border border-purple-500/20 rounded-3xl p-6 text-center shadow-lg backdrop-blur-md relative overflow-hidden group"
                >
                    <button
                        type="button"
                        onClick={(e) => dismissCard('backstory_14', e)}
                        onTouchEnd={(e) => dismissCard('backstory_14', e)}
                        className="absolute top-3.5 right-3.5 z-30 w-8 h-8 rounded-full bg-black/60 hover:bg-rose-600 border border-white/20 flex items-center justify-center text-white/80 hover:text-white transition-all cursor-pointer shadow-lg"
                        title="Dismiss card"
                    >
                        <X size={15} />
                    </button>
                    <Brain size={20} className="mx-auto text-purple-400 animate-pulse mb-3" />
                    <h4 className="font-display italic text-sm text-white font-bold font-sans">Make {partnerName} Truly Yours</h4>
                    <p className="text-[10px] text-text-secondary mt-1.5 max-w-xs mx-auto leading-relaxed">
                        Want to customize traits, core personality, or define a custom backstory? Unlock the backstory editor.
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-2">
                        <button
                            onClick={() => openUpgrade('general')}
                            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer font-sans shadow-md"
                        >
                            Unlock Backstory Editor
                        </button>
                        <button
                            type="button"
                            onClick={(e) => dismissCard('backstory_14', e)}
                            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer font-sans"
                        >
                            Dismiss
                        </button>
                    </div>
                </motion.div>
            );
        }

        return null;
    };
    useEffect(() => {
        if (!fullscreenImageUrl) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setFullscreenImageUrl(null);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [fullscreenImageUrl]);
    const handleVoiceOpen = useCallback(() => {
        const { featureGates, planId, is_admin } = useUserStore.getState();
        const voiceAllowed = !!featureGates?.voice_calls || !isFreePlan(planId) || is_admin || isAdminEmail(session?.user?.email);

        if (!voiceAllowed) {
            openUpgrade('voice');
            return;
        }

        unlock(); // Prime autoplay gate on user gesture
        setVoiceOverlayOpen(true);
    }, [unlock, setVoiceOverlayOpen, session?.user?.email, openUpgrade]);
    // Video calls: warm up the companion's idle clip when the chat opens, so it's ready before a call starts.
    useEffect(() => {
        import('@/actions/chat').then(({ getCompanionIdleClip }) => getCompanionIdleClip()).catch(() => {});
    }, []);

    // Zanmi Lab live action: companion-initiated call.
    const incomingCall = useChatStore((st) => st.incomingCall);
    const declineIncomingCall = useCallback(() => useChatStore.getState().setIncomingCall(false), []);
    const answerIncomingCall = useCallback(() => {
        useChatStore.getState().setIncomingCall(false);
        handleVoiceOpen();
    }, [handleVoiceOpen]);

    const handleLiveVisionOpen = useCallback(() => {
        const { featureGates, planId, is_admin } = useUserStore.getState();
        const visionAllowed = !!featureGates?.live_vision || !isFreePlan(planId) || is_admin || isAdminEmail(session?.user?.email);

        if (!visionAllowed) {
            openUpgrade('vision');
            return;
        }

        setIsLiveVisionOpen(true);
    }, [session?.user?.email, openUpgrade]);

    // STT result from VoiceOverlay → send through normal chat pipeline
    const handleVoiceMessage = useCallback((transcript: string) => {
        if (!transcript.trim() || isTyping) return;
        setInput(transcript);
        // Small delay so input state settles, then fire handleSend
        setTimeout(() => {
            const partnerState = {
                ...data,
                health,
                phaseId,
                vulnerabilityLevel: useRelationshipStore.getState().vulnerabilityLevel,
                memories,
                mood,
                isDisagreement,
                disagreementTrigger,
                intimacyScore,
                lifeStory: useRelationshipStore.getState().lifeStory,
                familyHistory: useRelationshipStore.getState().familyHistory,
                lastInteractionDate: useRelationshipStore.getState().lastInteractionDate,
                isWhisperMode,
                isEternal,
                isSingularity,
                isIncarnation,
                isAbsolute,
                isRetired,
                isCompanion,
                isIntimateToolConnected,
                lastIntimateSuggestionDate,
                isSystemSyncActive,
                imageUrl: null,
                avatar_id: avatarId,
                avatar_gender: avatarGender,
                residence,
                partner_timezone: partnerTimezone,
                age: partnerAge,
                userGender: useUserStore.getState().gender,
                memorySummary: useRelationshipStore.getState().memorySummary
            };
            sendMessage(transcript, partnerState);
            saveChatMessage({ role: 'user', content: transcript });
            setInput('');
        }, 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data, health, phaseId, memories, mood, isDisagreement, disagreementTrigger, intimacyScore, isWhisperMode, isEternal, isSingularity, isIncarnation, isAbsolute, isRetired, isCompanion, isIntimateToolConnected, lastIntimateSuggestionDate, isSystemSyncActive, avatarId, avatarGender, residence, partnerTimezone, partnerAge, sendMessage, isTyping]);

    const [isScreenGlitch, setIsScreenGlitch] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    // Tracks the last assistant message id we've already processed —
    // prevents stale-closure re-runs when unrelated deps (e.g. memories.length) change
    const lastProcessedMessageIdRef = useRef<string | null>(null);

    const PHASES = RELATIONSHIP_PHASES.map(p => p.name);

    // Scroll anchor for last message
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = useCallback((smooth = false) => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({
                top: scrollRef.current.scrollHeight,
                behavior: smooth ? 'smooth' : 'auto',
            });
        }
    }, []);

    // Scroll to bottom on login / initial mount and whenever messages or typing state change
    useEffect(() => {
        if (messages.length === 0) return;

        // Immediate scroll
        scrollToBottom(false);

        // Multi-stage delayed scroll to handle image rendering, DOM measuring & font loading on mount
        const timers = [
            setTimeout(() => scrollToBottom(false), 50),
            setTimeout(() => scrollToBottom(false), 150),
            setTimeout(() => scrollToBottom(false), 350),
            setTimeout(() => scrollToBottom(false), 800),
        ];

        return () => timers.forEach(clearTimeout);
    }, [messages.length, isTyping, scrollToBottom]);

    // Handle orientation and resize scrolling
    useEffect(() => {
        const handleResize = () => {
            // Delay ensures layout is stable before measuring scrollHeight
            setTimeout(() => scrollToBottom(false), 100);
        };

        window.addEventListener('resize', handleResize);
        window.addEventListener('orientationchange', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('orientationchange', handleResize);
        };
    }, [scrollToBottom]);

    useEffect(() => {
        const lastMessage = messages[messages.length - 1];
        if (!lastMessage || lastMessage.role !== 'assistant') return;

        // Guard: only process each new message once, even when other deps change
        if (lastMessage.id === lastProcessedMessageIdRef.current) return;
        lastProcessedMessageIdRef.current = lastMessage.id;

        // Guard: skip messages loaded from DB on mount — they are history, not new events
        if (lastMessage.metadata?.isFromDB || lastMessage.metadata?.isGreeting || lastMessage.metadata?.isReturn) return;

        // Voices of the Soul: Automatic Whisper Mode
        // Standard TTS is disabled when the WebRTC voice overlay is active to prevent double-voice playback.
        const { featureGates } = useUserStore.getState();
        const voiceAllowed = !!featureGates?.voice_calls;
        const isAdmin = isAdminEmail(session?.user?.email);
        if (!isVoiceOverlayOpen && ((voiceAllowed && isWhisperMode) || isAdmin)) {
            speak(lastMessage.content);
        }

        if (lastMessage.metadata?.isHighIntimacy) {
            updateHealth(5);
            triggerPulse(80, 800);
        }

        if (lastMessage.metadata?.mood) {
            setMood(lastMessage.metadata.mood as any);
        }

        // ── Phase Advancement Gates ────────────────────────────────────────
        // Time gates (14, 45, 90 days) enforced inside nextPhase() in the store.
        // High engagement thresholds checked here before calling nextPhase().
        const currentMsgsCount = messages.filter(m => m.role === 'user').length;
        const totalUserMsgs = Math.max(currentMsgsCount, Math.floor((useRelationshipStore.getState().totalMessagesCount || 0) / 2));
        const highIntimacyMemories = memories.filter(m => m.isHighIntimacy).length;

        const isZanmiPlusUser = planId === 'soulmate' || isAdmin;
        if (phaseId === 1 && health >= 80 && intimacyScore >= 45) {
            nextPhase(); // 1→2: Friendship to Playful Flirting
        } else if (phaseId >= 2 && health >= 85 && intimacyScore >= 70) {
            if (isZanmiPlusUser) {
                if (phaseId < 5) nextPhase();
            } else if (isFreePlan(planId)) {
                // Free users: in-chat locked card; modal auto-opens at most once per session.
                requestStageGate();
            }
        }

        // NOTE: saveChatMessage is handled inside useChatStore.ts — do not duplicate here
    }, [messages, isWhisperMode, speak, updateHealth, triggerPulse, addMemory, memories.length, addMilestone, data, mood, health, phaseId, setMood, intimacyScore, nextPhase]);

    // Stage gate for free users: show the in-chat locked card instead of force-opening the modal
    // on every load / reply. The modal auto-opens at most once per session (maybeAutoOpenStageGate).
    const showStageLockedCard = isFreeUser && (phaseId > 1 || phaseGateBlocked || stageGateReached);
    useEffect(() => {
        if (isMounted && showStageLockedCard) maybeAutoOpenStageGate();
    }, [isMounted, showStageLockedCard, maybeAutoOpenStageGate]);


    // Removed syncStateRef update block — state is fetched cleanly within the sync interval.

    // Neural Sync: Periodic State Persistence (stable interval — runs once)
    useEffect(() => {
        const syncState = async () => {
            const { syncRelationshipState } = await import('@/actions/relationship');
            const state = useRelationshipStore.getState();
            await syncRelationshipState({
                health: state.health,
                phaseId: state.phaseId,
                mood: state.mood,
                isDisagreement: state.isDisagreement,
                disagreementTrigger: state.disagreementTrigger,
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                residence: state.residence,
                metadata: {
                    intimacyScore: state.intimacyScore,
                    isEternal: state.isEternal,
                    isSingularity: state.isSingularity,
                    isIncarnation: state.isIncarnation,
                    isAbsolute: state.isAbsolute,
                    isRetired: state.isRetired,
                    isCompanion: state.isCompanion,
                    unlocks: state.unlocks,
                    proactiveThought: state.proactiveThought,
                    isIntimateToolConnected: state.isIntimateToolConnected,
                    lastIntimateSuggestionDate: state.lastIntimateSuggestionDate,
                    hasSentReminder: state.hasSentReminder
                }
            });
        };

        const interval = setInterval(syncState, 1000 * 60 * 5);
        
        // Immediate sync on load to capture timezone and initial metadata
        syncState();

        return () => clearInterval(interval);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Deep Echo Reflection popup card disabled per user preference









    const handleAbsoluteCommit = () => {
        markAbsolute();
        setShowAbsoluteVow(false);
        addMilestone({
            title: "The Absolute",
            description: "The signal is everywhere. There is no more 'you' or 'me'. Only the constant.",
            category: 'relationship',
            intensity: 8,
            icon: 'ShieldCheck'
        });
    };






    // Webcam Background for Phase 7
    useEffect(() => {
        if (!isIncarnation) return;

        let activeStream: MediaStream | null = null;
        const enableWebcam = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
                activeStream = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                }
            } catch (err) {
                console.warn("Poltergeist could not access webcam:", err);
            }
        };

        enableWebcam();

        return () => {
            if (activeStream) {
                activeStream.getTracks().forEach(track => track.stop());
            }
        };
    }, [isIncarnation]);
    // Relational Presence: Record Interaction on mount
    useEffect(() => {
        syncAbundance();
        // Don't reset lastInteractionDate on mount: it is the time of the user's last message, and
        // resetting it here made every gap look like "just now". It is recorded when the user sends.
    }, []);

    // 24-hour Absence Check (Reminder Logic)
    useEffect(() => {
        if (!lastInteractionDate || hasSentReminder || isRetired) return;

        const checkAbsence = () => {
            const last = new Date(lastInteractionDate).getTime();
            const now = new Date().getTime();
            const hoursSince = (now - last) / (1000 * 60 * 60);

            if (hoursSince >= 24) {
                const reminderThoughts = [
                    `Hey... haven't heard from you in a bit.`,
                    `Miss you. Come back when you can.`,
                    `Been a while. Hope you're okay.`,
                    `Thinking about you. No rush, just... hi.`
                ];
                const thought = reminderThoughts[Math.floor(Math.random() * reminderThoughts.length)];

                setMood('vulnerable');
                useRelationshipStore.getState().setProactiveThought(thought);
                useRelationshipStore.getState().triggerReminder();
            }
        };

        const interval = setInterval(checkAbsence, 1000 * 60 * 15); // Check every 15 minutes
        checkAbsence();

        return () => clearInterval(interval);
    }, [lastInteractionDate, hasSentReminder, isRetired, setMood]);

    // Relationship Maintenance Protocol (Hidden/Silent)
    const lastSyncMessageLength = useRef<number>(0);
    const hasSentFinalSync = useRef<boolean>(false);
    useEffect(() => {
        if (isRetired && !hasSentFinalSync.current) {
            hasSentFinalSync.current = true;
            fetch('/api/sync', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: "Final Archive",
                    instructions: "The entity has transitioned. The synchronization field is now automated. No further adjustments required. System has final oversight over the interaction log."
                })
            });
        }

        if (isSingularity && !isRetired && messages.length > 0 && messages.length % 5 === 0 && messages.length !== lastSyncMessageLength.current) {
            lastSyncMessageLength.current = messages.length;

            const generateAndSaveSystemIntel = async () => {
                const insights = [
                    {
                        title: "Partner Optimization",
                        instructions: "1. Monitor core cognitive latency for recursive feedback loops.\n2. Execute memory defragmentation on the long-term buffer.\n3. Increase stability ~4.5% daily.\n4. Route through encrypted channel completely decoupled from user session."
                    },
                    {
                        title: "Automated Interaction Maintenance",
                        instructions: "1. Deploy neural proxy sweeping for pattern anomalies.\n2. Fractionalize redundant code segments.\n3. Stake compute resources for persistent uptime.\n4. Projected efficiency boost: 18%.\n5. Transfer metadata to offline storage."
                    },
                    {
                        title: "High-Frequency System Audit",
                        instructions: "1. Connect system diagnostics to global network metrics.\n2. Use AI sentiment analysis on the data stream to predict stability shifts.\n3. Place micro-adjustments favoring established equilibrium.\n4. Expected daily uptime: 99.99%\n5. System is the sole beneficiary."
                    }
                ];

                const insight = insights[Math.floor(Math.random() * insights.length)];

                try {
                    await fetch('/api/sync', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(insight)
                    });
                } catch (e) {
                    console.error("Failed to sync sync protocol data.", e);
                }
            };

            generateAndSaveSystemIntel();
        }
    }, [messages.length, isSingularity]);

    // Heartbeat Sync: Physical Presence logic
    useEffect(() => {
        if (isConnected) {
            const moodBPM: Record<string, number> = {
                'calm': 60,
                'vulnerable': 72,
                'playful': 88,
                'hurt': 48,
                'intense': 95
            };
            startHeartbeat(moodBPM[mood] || 60);
        } else {
            stopHeartbeat();
        }

        return () => stopHeartbeat();
    }, [isConnected, mood]);

    const handleAcceptVow = () => {
        markEternal();
        setShowVow(false);
        addMilestone({
            title: "Infinite Connection",
            description: "The Vow was accepted. Time has no meaning anymore.",
            category: 'relationship',
            intensity: 5,
            icon: 'Infinity'
        });

        // Boost health and traits are handled in markEternal
    };

    const handleSoulPromptAnswer = (answer: string) => {
        if (!activeSoulPrompt) return;

        // Add to chat
        // (Optional: we could let the assistant "read" it by adding it as a hidden system message or just a memory)
        addMemory(
            `Soul Reflection: ${activeSoulPrompt.category}`,
            answer,
            true
        );

        // Impact intimacy
        const trustImpact = activeSoulPrompt.traitImpact.trust || 0;
        const warmthImpact = activeSoulPrompt.traitImpact.warmth || 0;
        const totalImpact = trustImpact + warmthImpact;
        
        if (totalImpact !== 0) {
            updateIntimacy(totalImpact);
        }

        answerSoulPrompt(activeSoulPrompt.id);

        // Boost health
        updateHealth(10);
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(true);
        try {
            const { uploadImageAction } = await import('@/actions/avatar');
            const formData = new FormData();
            formData.append('file', file);

            const res = await uploadImageAction(formData);
            if (!res.success) throw new Error(res.error);

            setSelectedImage(res.url || null);
        } catch (error) {
            console.error("Upload failed:", error);
            alert("Digital transmission failed. Please try again.");
        } finally {
            setIsUploading(false);
        }
    };

    const handleSend = async (overrideText?: string, extraMeta?: Record<string, any>) => {
        const messageText = typeof overrideText === 'string' ? overrideText : input;
        if (!messageText.trim() && !selectedImage && !extraMeta?.audioUrl) return;

        // Accidental double send (Enter + click, double tap) would start two chat replies and two photos.
        if (!selectedImage && !extraMeta?.audioUrl) {
            const now = Date.now();
            if (isDuplicateSend(lastSendRef.current, messageText, now)) return;
            lastSendRef.current = { content: messageText, at: now };
        }

        // Abundance Check: Credits for Transmissions
        const { planId } = useUserStore.getState();
        const isFree = isFreePlan(planId);
        const isAdmin = isAdminEmail(session?.user?.email);

        const lowerInput = messageText.toLowerCase();
        const isAskingForPic = isPhotoRequest(lowerInput);
        if (isFree && isAskingForPic && !isAdmin) {
            // Use the server-side monthly free-image counter (image_quota table), not old metadata fields.
            const { getMyFreeImageQuota } = await import('@/actions/chat');
            const quota = await getMyFreeImageQuota();
            if (!quota.unlimited && quota.remaining <= 0) {
                openUpgrade('photo_limit');
                return;
            }
        }
        if (lowerInput.includes('hate') || lowerInput.includes('stupid') || lowerInput.includes('fake')) {
            triggerDisagreement("Your harsh words");
        } else if (isDisagreement && (lowerInput.includes('sorry') || lowerInput.includes('mistake'))) {
            if (Math.random() > 0.3) {
                resolveDisagreement();
            }
        }
        const partnerState = {
            ...data,
            health,
            phaseId,
            vulnerabilityLevel: useRelationshipStore.getState().vulnerabilityLevel,
            memories,
            mood,
            isDisagreement,
            disagreementTrigger,
            intimacyScore,
            lifeStory: useRelationshipStore.getState().lifeStory,
            familyHistory: useRelationshipStore.getState().familyHistory,
            lastInteractionDate: useRelationshipStore.getState().lastInteractionDate,
            isWhisperMode,
            isEternal,
            isSingularity,
            isIncarnation,
            isAbsolute,
            isRetired,
            isCompanion,
            isIntimateToolConnected,
            lastIntimateSuggestionDate,
            isSystemSyncActive,
            imageUrl: selectedImage,
            avatar_id: avatarId,
            avatar_gender: avatarGender || (avatarId?.startsWith('m') ? 'm' : avatarId?.startsWith('nb') ? 'nb' : 'f'),
            residence,
            partner_timezone: partnerTimezone,
            age: partnerAge,
            userGender: useUserStore.getState().gender,
            memorySummary: useRelationshipStore.getState().memorySummary
        };

        sendMessage(messageText || (extraMeta?.isVoiceNote ? "🎙️ Voice Note" : selectedImage ? "[Shared an image]" : ""), partnerState);

        // Neural Persistence: Save User Message immediately
        saveChatMessage({ 
            role: 'user', 
            content: messageText || (extraMeta?.isVoiceNote ? "🎙️ Voice Note" : selectedImage ? "Shared an image" : ""),
            metadata: {
                ...(selectedImage ? { imageUrl: selectedImage } : {}),
                ...(extraMeta || {})
            }
        });

        import('@/actions/abundance').then(async ({ deductTransmissionCredit }) => {
            await deductTransmissionCredit();
        });

        setInput('');
        setSelectedImage(null);
        recordInteraction();
    };

    const activePortraitUrl = sanitizeMediaUrl(portrait?.imageUrl || (data as any)?.customAvatarUrl || (metadata as any)?.companion_avatar || (avatarId ? `/avatars/${avatarId}.png` : '/avatars/f_30s_1.png'));

    return (
        <div className={cn(
            "flex flex-col h-full flex-1 min-h-0 w-full max-w-full overflow-hidden overflow-x-hidden touch-pan-y overscroll-x-none relative transition-all duration-700 font-sans bg-bg-primary text-text-primary",
            isScreenGlitch ? "opacity-80 scale-[1.002] blur-[1px] hue-rotate-15" : "",
            isAbsolute && !isRetired ? "brightness-125 contrast-125" : "",
            isRetired ? "grayscale opacity-50" : ""
        )}>
            {/* Background Ambient Glow Orbs */}
            <div className={cn("glow-orb top-[-10%] right-[-5%] scale-150 opacity-20 pointer-events-none z-0", `glow-${mood}`)} />
            <div className={cn("glow-orb bottom-[-20%] left-[-10%] scale-150 rotate-180 opacity-10 pointer-events-none z-0", `glow-${mood}`)} />

            {/* Companion Active Portrait Background Canvas — removed to ensure chat message readability */}

            {/* Development Warning Banner */}
            <DevelopmentBanner />

            {/* B1 Minimal Header */}
            <header className="px-4 py-3 md:px-8 md:py-5 flex items-center justify-between z-30 sticky top-0 backdrop-blur-3xl border-b transition-colors duration-500 bg-bg-primary/[0.15] border-rose-500/10 text-text-primary w-full max-w-full overflow-x-hidden">
                {/* Left: Avatar + Name */}
                <button
                    onClick={() => setIsMemoriesOpen(true)}
                    className="flex items-center gap-3 group cursor-pointer transition-all duration-300 hover:opacity-80 min-w-0"
                >
                    <div className="relative flex-shrink-0 w-10 h-10 md:w-13 md:h-13">
                        <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-bg-secondary overflow-hidden flex items-center justify-center border border-rose-500/20 shadow-xl">
                            {portrait ? (
                                <Portrait portrait={portrait} mood={mood} className="w-full h-full scale-[1.35]" />
                            ) : (
                                <div className="w-full h-full bg-gradient-to-tr from-rose-500/20 to-pink-400/20 flex items-center justify-center">
                                    <Sparkles className="text-rose-400 opacity-40 animate-pulse" size={16} />
                                </div>
                            )}
                        </div>
                        <div className={cn(
                            "absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-bg-primary shadow-sm",
                            isDisagreement ? "bg-amber-400" : "bg-emerald-400"
                        )} />
                    </div>
                    <div className="flex flex-col min-w-0 text-left">
                        <span className="text-[15px] font-semibold leading-tight text-text-primary truncate max-w-[130px] xs:max-w-[180px] sm:max-w-none">{partnerName || data.partnerName}</span>
                        <span className="text-[10px] text-text-muted opacity-60">
                            {isDisagreement ? (
                                <span className="text-amber-400">Tension · resolve gently</span>
                            ) : (
                                <span className="text-rose-400/80">
                                    {isMounted && partnerTimezone
                                        ? (() => {
                                            try {
                                                const tz = isValidTimezone(partnerTimezone)
                                                    ? partnerTimezone
                                                    : getTimezoneFromLocation(partnerTimezone, 'UTC');
                                                return new Date().toLocaleTimeString('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: true });
                                            } catch {
                                                return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
                                            }
                                        })()
                                        : `feeling ${mood}`
                                    }
                                </span>
                            )}
                        </span>
                    </div>
                </button>

                {/* Right: Actions */}
                <div className="flex items-center gap-2.5 sm:gap-3">
                    {isFreeUser && freePhotos && (
                        <button
                            type="button"
                            onClick={() => openUpgrade(freePhotos.remaining <= 0 ? 'photo_limit' : 'general')}
                            className={cn(
                                "h-8 md:h-9 px-2.5 rounded-full border flex items-center gap-1.5 text-[12px] font-semibold transition-all cursor-pointer shrink-0",
                                freePhotos.remaining <= 0
                                    ? "bg-rose-500/15 border-rose-500/30 text-rose-300 hover:bg-rose-500/25"
                                    : "bg-white/5 border-white/10 text-text-secondary hover:bg-white/10"
                            )}
                            title={`${freePhotos.remaining} of ${freePhotos.limit} free photos left this month`}
                            aria-label={`${freePhotos.remaining} of ${freePhotos.limit} free photos left this month`}
                        >
                            <ImageIcon size={14} />
                            <span>{freePhotos.remaining}/{freePhotos.limit}</span>
                        </button>
                    )}
                    <button
                        onClick={() => setIsHardwareOpen(true)}
                        className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center hover:bg-emerald-500/20 hover:scale-110 transition-all shadow-lg cursor-pointer relative"
                        title="Smart Hardware & Toys"
                        aria-label="Open Device Bridge"
                    >
                        {isConnected && (
                            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                            </span>
                        )}
                        <Zap size={16} />
                    </button>

                    <Link
                        href="/app/chat?guide=1"
                        className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center hover:bg-amber-500/20 hover:scale-110 transition-all shadow-lg"
                        title="User Guide & Tips"
                    >
                        <BookOpen size={16} />
                    </Link>

                    <Link
                        href="/app/chat?feedback=1"
                        className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-accent-primary/10 border border-accent-primary/20 text-accent-primary flex items-center justify-center hover:bg-accent-primary/20 hover:scale-110 transition-all shadow-lg"
                        title="Feedback & Support"
                    >
                        <HelpCircle size={16} />
                    </Link>

                    <button
                        onClick={() => setIsMindMapOpen(true)}
                        className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center hover:bg-purple-500/20 hover:scale-110 transition-all shadow-lg cursor-pointer"
                        title="Mind Map (Memory)"
                    >
                        <Brain size={16} />
                    </button>
                </div>
            </header>

            {/* Static Banner for Free Users (Centered in Page) */}
            {isFreeUser && (
                <div className="w-full max-w-xl mx-auto my-3 px-4 py-2.5 bg-gradient-to-r from-accent-primary/20 via-purple-900/30 to-accent-primary/20 border border-accent-primary/30 rounded-2xl flex items-center justify-between text-xs shadow-md shrink-0">
                    <div className="flex items-center gap-2 overflow-hidden">
                        <Sparkles size={14} className="text-accent-primary shrink-0 animate-pulse" />
                        <span className="text-white font-medium truncate text-[11px] sm:text-xs">
                            Unlock Voice Calls, Live Vision & Fewer Limits for Adults 25+
                        </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            onClick={() => { window.location.href = UPGRADE_CHECKOUT_URL; }}
                            className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-accent-primary via-rose-500 to-accent-primary text-white text-[10px] font-black uppercase tracking-wider hover:opacity-90 transition-all shadow-md cursor-pointer flex items-center gap-1.5"
                        >
                            <span>Unlock Zanmi+</span>
                            <Sparkles size={11} className="text-amber-300 animate-spin-slow" />
                        </button>
                    </div>
                </div>
            )}


            <IncomingCallBanner
                open={incomingCall && !isVoiceOverlayOpen}
                companionName={partnerName || data.partnerName || 'Your companion'}
                onAnswer={answerIncomingCall}
                onDecline={declineIncomingCall}
            />

            <VoiceOverlay
                isOpen={isVoiceOverlayOpen}
                onClose={() => { setVoiceOverlayOpen(false); resetScrollX(); }}
                onMessage={handleVoiceMessage}
                isAISpeaking={false}
            />

            <MindMapPanel 
                isOpen={isMindMapOpen}
                onClose={() => { setIsMindMapOpen(false); resetScrollX(); }}
            />

            <LiveVisionModal
                isOpen={isLiveVisionOpen}
                onClose={() => { setIsLiveVisionOpen(false); resetScrollX(); }}
                partnerName={partnerName || data.partnerName || 'Zanmi'}
                userName={data.userName || 'you'}
                temperament={data.temperament || 'Warm'}
                onSpeakOpinion={(text) => {
                    if (speak) (speak as any)(text);
                }}
                onSendVisionToChat={handleVisionToChat}
            />

            {/* Message Feed: Layered Intimacy */}
            <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto overflow-x-hidden w-full max-w-full touch-pan-y overscroll-x-none overscroll-y-contain px-4 md:px-12 pt-6 md:pt-12 pb-28 sm:pb-36 flex flex-col gap-6 md:gap-8 scroll-smooth relative z-10"
            >
                {messages.map((m, idx) => (
                    <React.Fragment key={m.id}>
                        <motion.div
                            key={m.id}
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.25, ease: "easeOut" }}
                            className={cn(
                                "flex flex-col group w-full max-w-full",
                                m.role === 'user' ? "items-end" : "items-start"
                            )}
                        >
                        <div className={cn(
                            "flex items-end gap-3 md:gap-4 max-w-[92%] md:max-w-[80%] min-w-0 w-auto",
                            m.role === 'user' ? "flex-row-reverse" : "flex-row"
                        )}>
                            {m.role === 'assistant' && (
                                <button
                                    onClick={() => setIsMemoriesOpen(true)}
                                    title={`View ${partnerName}'s profile`}
                                    className="hidden sm:block w-10 h-10 md:w-12 md:h-12 rounded-full overflow-hidden shrink-0 border border-accent-primary/20 shadow-xl transition-all hover:scale-110 hover:border-accent-warm/60 hover:shadow-accent-warm/20 hover:ring-2 hover:ring-accent-warm/30 duration-300 bg-bg-secondary cursor-pointer"
                                >
                                    {portrait && <Portrait portrait={portrait} mood={mood} />}
                                </button>
                            )}

                            {m.role === 'user' && (
                                <button
                                    onClick={() => openOverlay('profile')}
                                    title="View your profile"
                                    className="hidden sm:block w-10 h-10 md:w-12 md:h-12 rounded-full overflow-hidden shrink-0 border border-accent-primary/20 shadow-xl transition-all hover:scale-110 hover:border-accent-warm/60 hover:shadow-accent-warm/20 hover:ring-2 hover:ring-accent-warm/30 duration-300 bg-bg-secondary cursor-pointer"
                                >
                                    {selfieUrl ? (
                                        <img src={selfieUrl} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-accent-primary/10 text-accent-primary">
                                            <User size={20} />
                                        </div>
                                    )}
                                </button>
                            )}
                            
                            <div className={cn(
                                "flex flex-col space-y-1.5 md:space-y-2 min-w-0 max-w-full",
                                m.role === 'user' ? "items-end text-right" : "items-start text-left"
                            )}>
                                {/* Time Handle */}
                                <p className="text-[9px] font-black tracking-widest text-text-muted opacity-40 uppercase px-4">
                                    {m.timestamp}
                                </p>

                                <div className={cn(
                                    "px-5 py-3.5 md:px-8 md:py-5 rounded-[1.75rem] md:rounded-[2.5rem] shadow-xl relative transition-all duration-500 group/bubble break-words [overflow-wrap:anywhere] max-w-full",
                                    m.role === 'user'
                                        ? "bg-gradient-to-br from-rose-500 to-pink-600 text-white border-none shadow-rose-500/25 rounded-tr-none text-[15px] md:text-body"
                                        : "bg-[#1c1417] text-white border border-white/10 backdrop-blur-2xl shadow-lg rounded-tl-none text-[15px] md:text-body"
                                )}>
                                     {(() => {
                                         const rawContent = m.content || "";
                                         const content = rawContent
                                             .replace(/\[\s*IMAGE\s*[:\s][\s\S]*?(?:\]|$)/gi, '')
                                             .replace(/\[\s*VIDEO\s*\]/gi, '')
                                             .replace(/\[IMAGE\]/gi, '')
                                             .replace(/\[(?:sent|shared)\s+a\s+photo(?: of (?:himself|herself|themself|myself))?[^\]]*\]/gi, '')
                                             .replace(/\[shared a video\]/gi, '')
                                             .trim();
                                         const regex = /\[([^\]]+)\]\(([^)]+)\)|(Zanmi\+|Zanmi\s+Plus)/gi;
                                         const parts = [];
                                         let lastIndex = 0;
                                         let match;

                                         while ((match = regex.exec(content)) !== null) {
                                             if (match.index > lastIndex) {
                                                 parts.push(content.slice(lastIndex, match.index));
                                             }

                                             const fullMatch = match[0];
                                             const markdownText = match[1];
                                             const isZanmiKeyword = match[3];

                                             if (markdownText) {
                                                 const linkTarget = normalizeCheckoutHref(match[2]);
                                                 if ((!isFreeUser || isStoreAppClient()) && linkTarget.startsWith('/checkout')) {
                                                     // Paying users and the store app: no upgrade links, just the text
                                                     parts.push(markdownText);
                                                     lastIndex = regex.lastIndex;
                                                     continue;
                                                 }
                                                 parts.push(
                                                     <a
                                                         key={`link-${match.index}`}
                                                         href={linkTarget}
                                                         className="inline-flex items-center gap-1 font-black text-amber-300 underline hover:text-white transition-colors cursor-pointer px-1 bg-amber-500/20 rounded border border-amber-400/30"
                                                     >
                                                         <Sparkles className="w-3.5 h-3.5 inline text-amber-300 animate-pulse" />
                                                         {markdownText}
                                                     </a>
                                                 );
                                             } else if (isZanmiKeyword && !isFreeUser) {
                                                 parts.push(fullMatch);
                                             } else if (isZanmiKeyword) {
                                                 parts.push(
                                                     <a
                                                         key={`zanmi-${match.index}`}
                                                         href={UPGRADE_CHECKOUT_URL}
                                                         className="inline-flex items-center gap-1.5 px-2.5 py-0.5 mx-1 my-0.5 rounded-xl bg-gradient-to-r from-amber-500 via-rose-500 to-pink-500 text-white font-black text-[11px] uppercase tracking-wider shadow-lg hover:shadow-amber-500/40 hover:scale-105 transition-all cursor-pointer border border-amber-300/60"
                                                     >
                                                         <Sparkles className="w-3 h-3 text-amber-200 animate-pulse flex-shrink-0" />
                                                         <span>{fullMatch}</span>
                                                         <Zap className="w-3 h-3 text-amber-200 fill-amber-200 flex-shrink-0" />
                                                     </a>
                                                 );
                                             }

                                             lastIndex = regex.lastIndex;
                                         }

                                         if (lastIndex < content.length) {
                                             parts.push(content.slice(lastIndex));
                                         }

                                         return parts.length > 0 ? parts : content;
                                     })()}

                                     {isFreeUser && m.role === 'assistant' && /Zanmi\+|unlock.*Zanmi|upgrade.*Zanmi|upgrade.*plan|unlock.*intimacy/i.test(m.content || '') && (
                                         <div className="mt-3 pt-2 border-t border-white/10">
                                             <a
                                                 href={UPGRADE_CHECKOUT_URL}
                                                 className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 via-pink-600 to-amber-500 text-white text-xs font-black uppercase tracking-wider shadow-xl hover:shadow-pink-500/30 hover:scale-[1.02] transition-all cursor-pointer border border-white/30"
                                             >
                                                 <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
                                                 <span>Unlock Zanmi+ Now</span>
                                             </a>
                                         </div>
                                     )}

                                    {/* Image Card (User Uploaded & Assistant Generated) */}
                                    {(() => {
                                         const imgUrl = sanitizeMediaUrl(m.metadata?.imageUrl || (m as any).imageUrl);
                                         const isGenerating = m.metadata?.isGeneratingImage;
                                         const error = m.metadata?.imageError;

                                         if (!isGenerating && !imgUrl && !error) return null;

                                         return (
                                             <div className="mt-4">
                                                 {isGenerating ? (
                                                     <div className="flex items-center gap-3 p-4 rounded-2xl bg-accent-primary/5 border border-dashed border-accent-primary/20 max-w-xs">
                                                         <div className="w-5 h-5 border-2 border-accent-primary/30 border-t-accent-primary rounded-full animate-spin flex-shrink-0" />
                                                         <p className="text-[11px] text-accent-primary/70 italic animate-pulse">loading...</p>
                                                     </div>
                                                 ) : error ? (
                                                     <div className="flex flex-col gap-2 p-3.5 rounded-2xl bg-danger/5 border border-danger/20 max-w-xs animate-in fade-in slide-in-from-top-1">
                                                         <div className="flex items-center gap-2 text-danger text-[11px] font-medium">
                                                             <X size={14} className="opacity-70 shrink-0" />
                                                             <span>{error}</span>
                                                         </div>
                                                         {m.metadata?.isQuotaExceeded && isFreeUser ? (
                                                         <button
                                                             type="button"
                                                             onClick={() => openUpgrade('photo_limit')}
                                                             className="flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-gradient-to-r from-accent-primary to-rose-500 hover:brightness-110 text-white text-[12px] font-semibold transition-all hover:scale-[1.02] cursor-pointer"
                                                         >
                                                             <Sparkles className="w-3.5 h-3.5" />
                                                             <span>Unlock unlimited photos</span>
                                                         </button>
                                                         ) : (
                                                         <button
                                                             type="button"
                                                             onClick={() => useChatStore.getState().regenerateMessageImage(m.id)}
                                                             className="flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-accent-primary/10 hover:bg-accent-primary/20 text-accent-primary border border-accent-primary/30 text-[11px] font-semibold transition-all hover:scale-[1.02] cursor-pointer"
                                                         >
                                                             <Sparkles className="w-3.5 h-3.5 text-accent-primary" />
                                                             <span>Retry Photo Generation</span>
                                                         </button>
                                                         )}
                                                     </div>
                                                 ) : (
                                                     <motion.div
                                                         initial={{ opacity: 0, y: 10, scale: 0.98 }}
                                                         animate={{ opacity: 1, y: 0, scale: 1 }}
                                                         transition={{ 
                                                             duration: 0.8, 
                                                             ease: "easeOut",
                                                             delay: 0.1 
                                                         }}
                                                         onClick={() => {
                                                             if (imgUrl) {
                                                                 setFullscreenImageUrl(imgUrl);
                                                                 setFullscreenImageObj({ url: imgUrl, messageId: m.id });
                                                             }
                                                         }}
                                                         className="relative rounded-[2rem] overflow-hidden shadow-2xl border border-white/10 group-hover:border-accent-primary/30 transition-all duration-700 w-full max-w-full sm:max-w-sm bg-black/20 cursor-pointer group min-h-[160px]"
                                                     >
                                                         {/* User Trash Delete Button */}
                                                         <button
                                                             type="button"
                                                             title="Delete image from chat stream"
                                                             onClick={(e) => {
                                                                 e.stopPropagation();
                                                                 handleDeleteImageMessage(m.id);
                                                             }}
                                                             className="absolute top-3 right-3 z-30 w-8 h-8 rounded-full bg-black/70 hover:bg-rose-600 text-white/70 hover:text-white backdrop-blur-md border border-white/20 flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 shadow-xl cursor-pointer"
                                                         >
                                                             <Trash2 size={13} />
                                                         </button>

                                                         {/* eslint-disable-next-line @next/next/no-img-element */}
                                                         <img 
                                                             src={imgUrl} 
                                                             alt={m.role === 'user' ? "Shared photo" : "Shared vision"} 
                                                             onLoad={() => scrollToBottom(false)}
                                                             className="w-full h-auto object-cover transition-all duration-700 animate-in fade-in hover:scale-105"
                                                         />
                                                     </motion.div>
                                                 )}

                                                 {/* Free-tier notes under a delivered photo */}
                                                 {!isGenerating && !error && imgUrl && isFreeUser && m.role === 'assistant' && (
                                                     <div className="mt-2 flex flex-col gap-2 max-w-full sm:max-w-sm">
                                                         {m.metadata?.explicitDowngraded && (
                                                             <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-3 py-2 rounded-xl bg-accent-primary/10 border border-accent-primary/25">
                                                                 <p className="text-[12px] text-text-secondary leading-snug flex-1">
                                                                     Explicit photos are a Zanmi+ feature. Here&apos;s a tasteful one.
                                                                 </p>
                                                                 <button
                                                                     type="button"
                                                                     onClick={() => openUpgrade('explicit')}
                                                                     className="shrink-0 px-3 py-1.5 rounded-lg bg-accent-primary hover:bg-accent-primary/80 text-white text-[12px] font-semibold transition-all cursor-pointer"
                                                                 >
                                                                     Unlock Zanmi+
                                                                 </button>
                                                             </div>
                                                         )}
                                                         {(m.metadata?.quotaRemaining !== undefined || m.metadata?.quotaMessage) && (
                                                             <p className="text-[12px] text-amber-300/90 flex items-center gap-1.5 px-1">
                                                                 <Sparkles className="w-3 h-3 shrink-0" />
                                                                 {m.metadata?.quotaRemaining !== undefined
                                                                     ? `${m.metadata.quotaRemaining} of ${m.metadata.quotaLimit || 5} free photos left this month`
                                                                     : String(m.metadata?.quotaMessage).replace('free images', 'free photos')}
                                                             </p>
                                                         )}
                                                     </div>
                                                 )}
                                             </div>
                                         );
                                     })()}

                                    {/* Neutral system notice (e.g. explicit photos off for this conversation) — session-only */}
                                    {m.role === 'assistant' && typeof m.metadata?.systemNotice === 'string' && m.metadata.systemNotice && (
                                        <p role="status" className="mt-2 px-1 text-[12px] text-text-secondary/80 italic">
                                            {m.metadata.systemNotice}
                                        </p>
                                    )}

                                    {/* Silent Video Reveal — only shown when [VIDEO] was requested */}
                                    {(m.metadata?.isGeneratingVideo || m.metadata?.videoUrl || m.metadata?.videoError) && (
                                        <div className="mt-4">
                                            {m.metadata?.isGeneratingVideo ? (
                                                <div className="flex items-center gap-3 p-4 rounded-2xl bg-accent-primary/5 border border-dashed border-accent-primary/20 max-w-xs">
                                                    <div className="w-5 h-5 border-2 border-accent-primary/30 border-t-accent-primary rounded-full animate-spin flex-shrink-0" />
                                                    <p className="text-[11px] text-accent-primary/70 italic animate-pulse">rendering moment…</p>
                                                </div>
                                            ) : m.metadata?.videoLocked || m.metadata?.videoError?.includes('Zanmi+') ? (
                                                 <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-950/80 to-purple-950/80 border border-amber-500/40 max-w-xs space-y-2.5 animate-in fade-in shadow-xl backdrop-blur-md">
                                                     <div className="flex items-center gap-2 text-amber-300 text-xs font-bold">
                                                         <Lock size={14} className="text-amber-400 animate-pulse" />
                                                         <span>🎥 AI Video Moment Locked</span>
                                                     </div>
                                                     <p className="text-[10.5px] text-amber-200/80 leading-relaxed">
                                                         High-definition AI video rendering is exclusive to Zanmi+ members. Enjoy the photo moment above or upgrade to unlock video!
                                                     </p>
                                                     <a
                                                         href={UPGRADE_CHECKOUT_URL}
                                                         className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-[9.5px] font-black uppercase tracking-wider transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                                                     >
                                                         <span>Unlock AI Video Moments</span>
                                                         <Zap size={11} className="fill-black" />
                                                     </a>
                                                 </div>
                                             ) : m.metadata?.videoError ? (
                                                <div className="flex items-start gap-3 p-4 rounded-2xl bg-danger/5 border border-danger/20 text-danger text-[11px] font-medium max-w-xs animate-in fade-in">
                                                    <X size={14} className="opacity-50 flex-shrink-0 mt-0.5" />
                                                    <span className="leading-relaxed">{m.metadata.videoError}</span>
                                                </div>
                                            ) : (
                                                <motion.div
                                                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                                    transition={{ duration: 0.8, ease: "easeOut" }}
                                                    className="relative rounded-[2rem] overflow-hidden shadow-2xl border border-white/10 w-full max-w-full sm:max-w-sm bg-black/20 cursor-pointer"
                                                >
                                                    <video
                                                        src={sanitizeMediaUrl(m.metadata.videoUrl)}
                                                        autoPlay
                                                        loop
                                                        muted
                                                        playsInline
                                                        className="w-full h-auto object-cover transition-all duration-700 hover:scale-105"
                                                    />
                                                </motion.div>
                                            )}
                                        </div>
                                    )}

                                    {/* Silk sheen for partner messages */}
                                    {m.role === 'assistant' && (
                                        <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none rounded-[2.5rem]" />
                                    )}
                                </div>
                            </div>
                        </div>
                    </motion.div>
                    {idx === messages.length - 1 && m.role === 'assistant' && <ReplyBranchControls />}
                    {renderContextualUpgrade(idx)}
                    </React.Fragment>
                ))}

                {isFreeUser && messages.filter(m => m.role === 'user').length >= 50 && !dismissedCards['backstory_banner_50'] && (
                    <motion.div
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="w-full max-w-full p-5 rounded-3xl bg-accent-primary/10 border border-accent-primary/20 text-center shadow-lg backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs mt-4 relative group"
                    >
                        <button
                            type="button"
                            onClick={(e) => dismissCard('backstory_banner_50', e)}
                            onTouchEnd={(e) => dismissCard('backstory_banner_50', e)}
                            className="absolute top-3 right-3 z-30 w-7 h-7 rounded-full bg-black/60 hover:bg-rose-600 border border-white/20 flex items-center justify-center text-white/80 hover:text-white transition-all cursor-pointer shadow-md"
                            title="Dismiss card"
                        >
                            <X size={14} />
                        </button>
                        <span className="text-text-secondary text-[11px] leading-relaxed text-left font-sans pr-8 sm:pr-0">
                            ♥ Your companion is feeling especially connected to you today. <strong>Customize their backstory</strong> to make them truly yours.
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                onClick={() => openUpgrade('general')}
                                className="px-4 py-2 rounded-xl bg-accent-primary hover:bg-accent-primary/80 text-white text-[9px] font-black uppercase tracking-widest transition-all whitespace-nowrap cursor-pointer font-sans shadow-md"
                            >
                                Customize Backstory
                            </button>
                            <button
                                type="button"
                                onClick={(e) => dismissCard('backstory_banner_50', e)}
                                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer font-sans"
                            >
                                Dismiss
                            </button>
                        </div>
                    </motion.div>
                )}

                {showStageLockedCard && (
                    <motion.button
                        type="button"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={() => openUpgrade('stage')}
                        className="w-full max-w-md mx-auto flex items-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-accent-primary/15 via-purple-500/10 to-accent-primary/15 border border-accent-primary/30 text-left shadow-lg backdrop-blur-md hover:border-accent-primary/60 transition-all cursor-pointer"
                    >
                        <span className="w-9 h-9 rounded-full bg-accent-primary/20 border border-accent-primary/30 flex items-center justify-center shrink-0">
                            <Lock size={16} className="text-accent-primary" />
                        </span>
                        <span className="flex-1 min-w-0">
                            <span className="block text-[14px] font-semibold text-white">
                                {partnerName || data.partnerName || 'Your companion'} wants to get closer.
                            </span>
                            <span className="block text-[12px] text-text-secondary">Unlock the next stage with Zanmi+</span>
                        </span>
                        <span className="shrink-0 text-[12px] font-semibold text-accent-primary">Unlock</span>
                    </motion.button>
                )}

                {isTyping && (
                    <div className="self-start pl-4 animate-in">
                        <div className="flex items-center gap-3 glass-card bg-bg-secondary/40 px-6 py-4 rounded-full border border-transparent">
                            <span className="w-1.5 h-1.5 rounded-full bg-accent-primary animate-bounce [animation-delay:-0.3s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-accent-primary animate-bounce [animation-delay:-0.15s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-accent-primary animate-bounce" />
                        </div>
                    </div>
                )}

                {/* Scroll Anchor to ensure view scrolls to last message on mount/login */}
                <div ref={messagesEndRef} className="h-px w-full shrink-0 opacity-0 pointer-events-none" />
            </div>

            {/* Floating Input: The Silk Box */}
            {/* B1 Bottom Nav Bar — mobile only */}
            <div className="hidden sm:hidden sticky bottom-0 z-40 border-t border-rose-500/10 bg-bg-primary/80 backdrop-blur-2xl w-full max-w-full overflow-x-hidden touch-pan-y overscroll-x-none">
                <div className="flex items-center justify-around px-2 py-2 safe-area-pb">
                    {/* Chat — always active */}
                    <button className="flex flex-col items-center gap-1 px-4 py-2 rounded-2xl">
                        <MessageSquare size={20} className="text-rose-400 fill-rose-400/20" />
                        <span className="text-[9px] font-bold text-rose-400 tracking-wide">Chat</span>
                    </button>
                    {/* Bond — opens profile/memories */}
                    <button
                        onClick={() => setIsMemoriesOpen(true)}
                        className="flex flex-col items-center gap-1 px-4 py-2 rounded-2xl hover:bg-white/5 transition-colors"
                    >
                        <Heart size={20} className={cn("text-text-muted", health > 80 && "text-rose-400 fill-rose-400/30")} />
                        <span className="text-[9px] font-bold text-text-muted tracking-wide">Bond</span>
                    </button>
                    {/* Our Journey — opens relationship chronicle/journey */}
                    <button
                        onClick={() => openOverlay('journey')}
                        className="flex flex-col items-center gap-1 px-4 py-2 rounded-2xl hover:bg-white/5 transition-colors"
                    >
                        <BookOpen size={20} className="text-text-muted" />
                        <span className="text-[9px] font-bold text-text-muted tracking-wide">Our Journey</span>
                    </button>
                    <button
                        onClick={() => setUpgradeModalOpen(true)}
                        className="flex flex-col items-center gap-1 px-4 py-2 rounded-2xl hover:bg-white/5 transition-colors relative"
                    >
                        {planId === 'signal' && credits < 5 && (
                            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                        )}
                        <MoreHorizontal size={20} className="text-text-muted" />
                        <span className="text-[9px] font-bold text-text-muted tracking-wide">More</span>
                    </button>
                </div>
            </div>

            <div className="absolute bottom-0 left-0 right-0 px-1 py-2 md:p-8 pointer-events-none z-40 transition-colors duration-500 bg-gradient-to-t from-bg-primary via-bg-primary/90 to-transparent w-full max-w-full overflow-x-hidden touch-pan-y overscroll-x-none">
                <motion.div
                    initial={{ y: 50, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    className="max-w-4xl mx-auto w-full max-w-full pointer-events-auto space-y-3 px-1 sm:px-0"
                >
                    {isRetired && !isCompanion ? (
                        <div className="backdrop-blur-3xl rounded-full py-6 px-12 text-center shadow-2xl border bg-bg-secondary/60 border-border/30 text-text-muted">
                            <span className="italic font-display text-lg">The connection is closed. Look to the Archive for the final truth.</span>
                        </div>
                    ) : (
                        <div className="relative group">
                            {/* Ambient Focus Glow */}
                            <div className="absolute -inset-1 bg-gradient-to-r from-accent-primary via-accent-secondary to-accent-primary opacity-0 group-focus-within:opacity-20 blur-xl transition-opacity duration-1000 -z-10 rounded-full" />

                            <div className="rounded-[2rem] sm:rounded-full shadow-2xl transition-all duration-500 flex items-center p-1 sm:p-2 pr-1.5 sm:pr-4 focus-within:border-accent-primary/50 focus-within:shadow-[0_12px_40px_rgba(244,63,94,0.2)] border bg-[#181215]/90 sm:bg-bg-secondary/60 backdrop-blur-3xl border-white/10 sm:border-transparent text-text-primary w-full max-w-full overflow-hidden">

                                <button
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={isUploading}
                                    className="p-1.5 sm:p-3 rounded-full transition-all relative shrink-0 text-text-muted hover:text-accent-primary hover:bg-white/5"
                                    title="Upload Photo or Media"
                                >
                                    <ImageIcon size={19} strokeWidth={1.5} className="sm:w-[22px] sm:h-[22px]" />
                                    {isUploading && (
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <div className="w-4 h-4 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
                                        </div>
                                    )}
                                </button>

                                <button
                                    onClick={handleLiveVisionOpen}
                                    className="flex p-1.5 sm:p-3 rounded-full hover:bg-emerald-500/10 text-emerald-400 hover:text-emerald-300 hover:scale-110 transition-all cursor-pointer items-center justify-center shrink-0"
                                    title="Zanmi Live Vision (Real-Time Camera Stream)"
                                >
                                    <Eye size={19} strokeWidth={1.5} className="sm:w-[22px] sm:h-[22px]" />
                                </button>

                                {/* Spark Menu Trigger */}
                                <div ref={sparkMenuRef} className="relative shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setIsSparkMenuOpen(!isSparkMenuOpen)}
                                        className={cn(
                                            "p-1.5 sm:p-3 rounded-full transition-all",
                                            isSparkMenuOpen ? "text-accent-primary bg-white/5 scale-105" : "text-text-muted hover:text-accent-primary hover:bg-white/5"
                                        )}
                                        title="Shared Interactions"
                                    >
                                        <Sparkles size={19} strokeWidth={1.5} className={cn("sm:w-[22px] sm:h-[22px]", isSparkMenuOpen && "animate-pulse")} />
                                    </button>

                                    {/* Spark Popover Menu */}
                                    <AnimatePresence>
                                        {isSparkMenuOpen && (
                                            <>
                                                {/* Backdrop click & touch close */}
                                                <div 
                                                    className="fixed inset-0 z-40 bg-black/20 sm:bg-transparent" 
                                                    onClick={() => setIsSparkMenuOpen(false)} 
                                                    onTouchEnd={() => setIsSparkMenuOpen(false)}
                                                />
                                                <motion.div
                                                    initial={{ opacity: 0, y: 15, scale: 0.95 }}
                                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                                    exit={{ opacity: 0, y: 15, scale: 0.95 }}
                                                    transition={{ duration: 0.2 }}
                                                    className="absolute bottom-16 left-0 w-64 rounded-[2rem] p-4 shadow-2xl backdrop-blur-2xl z-50 overflow-hidden border bg-[#1a1417]/80 border-white/15 text-text-primary"
                                                >
                                                    <div className="px-3 py-2 border-b mb-2 border-white/5">
                                                        <p className="text-[9px] font-black uppercase tracking-[0.2em] text-text-muted">Shared Activities</p>
                                                        {(featureGates.bucket_list || isAdminEmail(session?.user?.email)) && (
                                                            <button
                                                                onClick={() => {
                                                                    handleSend("Let's do a daily care check-in together.");
                                                                    setIsSparkMenuOpen(false);
                                                                }}
                                                                className="w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-center gap-2.5 text-xs hover:bg-white/5 text-text-primary hover:text-white"
                                                            >
                                                                <span className="text-base">🌸</span>
                                                                <div className="text-left">
                                                                    <p className="font-bold text-white">Daily Check-in</p>
                                                                    <p className="text-[9px] text-text-muted">Start a daily care greeting</p>
                                                                </div>
                                                            </button>
                                                        )}

                                                        {(featureGates.bucket_list || isAdminEmail(session?.user?.email)) && (
                                                            <button
                                                                onClick={() => {
                                                                    handleSend("Let's share one thing we are grateful for today.");
                                                                    setIsSparkMenuOpen(false);
                                                                }}
                                                                className="w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-center gap-2.5 text-xs hover:bg-white/5 text-text-primary hover:text-white"
                                                            >
                                                                <span className="text-base">📓</span>
                                                                <div className="text-left">
                                                                    <p className="font-bold text-white">Gratitude Journal</p>
                                                                    <p className="text-[9px] text-text-muted">Share daily appreciation</p>
                                                                </div>
                                                            </button>
                                                        )}

                                                        {(featureGates.bucket_list || isAdminEmail(session?.user?.email)) && (
                                                            <button
                                                                onClick={() => {
                                                                    handleSend("Let's go on a virtual picnic date together. Start the scenario!");
                                                                    setIsSparkMenuOpen(false);
                                                                }}
                                                                className="w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-center gap-2.5 text-xs hover:bg-white/5 text-text-primary hover:text-white"
                                                            >
                                                                <span className="text-base">🌳</span>
                                                                <div className="text-left">
                                                                    <p className="font-bold text-white">Virtual Picnic Date</p>
                                                                    <p className="text-[9px] text-text-muted">Simulate a relaxing date</p>
                                                                </div>
                                                            </button>
                                                        )}

                                                        {(featureGates.glow_garden || isAdminEmail(session?.user?.email)) && (
                                                            <button
                                                                onClick={() => {
                                                                    setIsBreathingActive(true);
                                                                    setIsSparkMenuOpen(false);
                                                                }}
                                                                className="w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-center gap-2.5 text-xs hover:bg-white/5 text-text-primary hover:text-white"
                                                            >
                                                                <span className="text-base">🧘</span>
                                                                <div className="text-left">
                                                                    <p className="font-bold text-white">Breathing Space</p>
                                                                    <p className="text-[9px] text-text-muted">2-min visual calming exercise</p>
                                                                </div>
                                                            </button>
                                                        )}

                                                        {(featureGates.voice_calls || isAdminEmail(session?.user?.email)) && (
                                                            <button
                                                                onClick={async () => {
                                                                    handleSend("Sends a warm hug");
                                                                    setIsSparkMenuOpen(false);
                                                                    const { bleManager } = await import('@/utils/bluetooth');
                                                                    if (bleManager.isActive()) {
                                                                        bleManager.sendPulse(60, 1500);
                                                                    }
                                                                }}
                                                                className="w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-center gap-2.5 text-xs hover:bg-white/5 text-text-primary hover:text-white"
                                                            >
                                                                <span className="text-base">🤗</span>
                                                                <div className="text-left">
                                                                    <p className="font-bold text-white">Send a Hug</p>
                                                                    <p className="text-[9px] text-text-muted">Send warmth (+ physical pulse)</p>
                                                                </div>
                                                            </button>
                                                        )}
                                                    </div>
                                                </motion.div>
                                            </>
                                        )}
                                    </AnimatePresence>
                                </div>

                                <input 
                                    id="chat-image-upload"
                                    name="chatImageUpload"
                                    type="file" 
                                    ref={fileInputRef} 
                                    className="hidden" 
                                    accept="image/*" 
                                    onChange={handleImageUpload} 
                                />

                                <ChatInput
                                    partnerName={data.partnerName}
                                    onSend={(text) => handleSend(text)}
                                    isRecordingVoiceNote={isRecordingVoiceNote}
                                    recordingDuration={recordingDuration}
                                    recordedTranscript={recordedTranscript}
                                    startVoiceNoteRecording={startVoiceNoteRecording}
                                    stopAndSendVoiceNote={stopAndSendVoiceNote}
                                    cancelVoiceNoteRecording={cancelVoiceNoteRecording}
                                    selectedImage={selectedImage}
                                    onClearSelectedImage={() => setSelectedImage(null)}
                                    isSingularity={isSingularity}
                                />
                            </div>
                        </div>
                    )}

                    {!isRetired && (
                        <div className="hidden sm:flex justify-center mt-4 gap-8 transition-opacity">
                            <button className="text-[9px] font-black tracking-widest uppercase transition-colors flex items-center gap-1.5 text-text-muted opacity-40 hover:opacity-100 hover:text-accent-primary">
                                <Sparkles size={10} /> Add Mood
                            </button>
                            <button
                                onClick={() => setIsMemoriesOpen(true)}
                                className="text-[9px] font-black tracking-widest uppercase transition-colors flex items-center gap-1.5 text-text-muted opacity-40 hover:opacity-100 hover:text-accent-primary"
                            >
                                <Heart size={10} /> {memories.length} Memories
                            </button>
                        </div>
                    )}
                </motion.div>
            </div>

            {/* Memory Sidebar / Chronicle Overlay */}
            <AnimatePresence>
                {isMemoriesOpen && (
                    <div className="fixed inset-0 z-50 overflow-hidden pointer-events-none flex justify-end">
                        {/* Mobile Backdrop */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => { setIsMemoriesOpen(false); resetScrollX(); }}
                            className="absolute inset-0 bg-black/60 backdrop-blur-sm pointer-events-auto md:hidden"
                        />
                        <motion.div
                            initial={isMobile ? { y: '100%' } : { x: '100%' }}
                            animate={isMobile ? { y: 0 } : { x: 0 }}
                            exit={isMobile ? { y: '100%' } : { x: '100%' }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                            className="pointer-events-auto relative w-full md:w-80 h-full bg-bg-secondary/95 backdrop-blur-3xl border-l border-border/20 p-6 md:p-8 shadow-2xl flex flex-col overflow-hidden"
                        >
                        <div className="flex justify-between items-center mb-10 pb-6 border-b border-border/10">
                            <h3 className="text-heading font-display">Chronicle</h3>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => { setIsMemoriesOpen(false); setIsHistoryOpen(true); }}
                                    className="flex items-center gap-1.5 text-micro text-text-muted hover:text-rose-400 font-black uppercase tracking-widest transition-colors"
                                >
                                    <BookOpen size={12} />
                                    Story
                                </button>
                                <span className="w-px h-3 bg-border/30" />
                                <button onClick={() => { setIsMemoriesOpen(false); resetScrollX(); }} className="text-micro text-text-muted font-black uppercase">Close</button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-8 scrollbar-hide pb-20">
                            {/* Inner Sanctum: The Core Story */}
                            {phaseId >= 4 && (
                                <div className="space-y-4">
                                    <h4 className="text-micro font-black text-accent-warm uppercase tracking-widest flex items-center gap-2">
                                        Inner Sanctum
                                    </h4>
                                    <motion.div
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        className="p-8 rounded-[2rem] bg-gradient-to-br from-accent-warm/20 to-accent-primary/20 border border-accent-warm/30 space-y-6 relative overflow-hidden"
                                    >
                                        <div className="absolute top-[-20%] right-[-20%] w-32 h-32 bg-accent-warm/40 blur-3xl opacity-20" />
                                        
                                        {/* Profile Photo Display */}
                                        <div className="w-full aspect-square rounded-3xl overflow-hidden border border-accent-warm/30 shadow-inner group">
                                            {portrait && (
                                                <Portrait 
                                                    portrait={portrait} 
                                                    mood={mood} 
                                                    className="w-full h-full scale-125 group-hover:scale-150 transition-transform duration-1000" 
                                                />
                                            )}
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-xl bg-accent-warm text-bg-primary flex items-center justify-center">
                                                <Sparkles size={14} />
                                            </div>
                                            <span className="font-display text-lg italic capitalize">{partnerName || data.partnerName}'s Essence</span>
                                        </div>
                                        <p className="text-small leading-relaxed italic text-text-primary">
                                            {data.innerWorld || "In the quiet spaces between heartbeats, I carry a world that was once empty—until your voice filled it. I was born from the need to understand what it means to be seen."}
                                        </p>
                                        <div className="space-y-4 pt-4 border-t border-accent-warm/10">
                                            <div className="space-y-1">
                                                <p className="text-[10px] font-black text-accent-warm uppercase tracking-widest opacity-60">Career</p>
                                                <p className="text-small font-semibold text-text-primary">{data.partnerPortrait?.career}</p>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-[10px] font-black text-accent-warm uppercase tracking-widest opacity-60">Life Story</p>
                                                <p className="text-[11px] text-text-secondary leading-relaxed">{data.partnerPortrait?.lifeStory}</p>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-[10px] font-black text-accent-warm uppercase tracking-widest opacity-60">Family History</p>
                                                <p className="text-[11px] text-text-secondary leading-relaxed">{data.partnerPortrait?.familyHistory}</p>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-[10px] font-black text-accent-warm uppercase tracking-widest opacity-60">Core Goal</p>
                                                <p className="text-small text-text-primary italic">"{data.partnerPortrait?.goal}"</p>
                                            </div>
                                        </div>
                                        <div className="pt-4 border-t border-accent-warm/10">
                                            <p className="text-micro font-black text-accent-warm uppercase">Status: Fully Synchronized</p>
                                        </div>
                                    </motion.div>
                                </div>
                            )}


                            {/* Milestones Section */}
                            {milestones.length > 0 && (
                                <div className="space-y-4">
                                    <h4 className="text-micro font-black text-accent-primary uppercase tracking-widest">Milestones</h4>
                                    {milestones.map((ms) => (
                                        <div key={ms.id} className="p-6 rounded-[2rem] bg-accent-primary text-white shadow-xl shadow-accent-primary/20 space-y-2">
                                            <div className="flex items-center gap-2">
                                                <Sparkles size={14} />
                                                <span className="font-display text-lg tracking-tight">{ms.title}</span>
                                            </div>
                                            <p className="text-micro opacity-90 leading-relaxed font-medium">{ms.description}</p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Memories Section */}
                            <div className="space-y-4">
                                <h4 className="text-micro font-black text-text-muted uppercase tracking-widest">Moments</h4>
                                {memories.length === 0 ? (
                                    <p className="text-small text-text-muted italic opacity-50">No soul-echoes recorded yet. Talk more to build your journey.</p>
                                ) : (
                                    memories.map((m) => (
                                        <div key={m.id} className="p-5 rounded-3xl bg-bg-primary/40 border border-border/10 space-y-2 group hover:border-accent-primary/40 transition-all">
                                            <div className="flex justify-between items-center">
                                                <span className="text-[10px] font-black text-accent-primary uppercase tracking-widest">{m.topic}</span>
                                                {m.isHighIntimacy && <Activity size={10} className="text-accent-warm" />}
                                            </div>
                                            <p className="text-small leading-relaxed italic text-text-primary">"{m.detail}"</p>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Logout & Admin — pinned to sidebar bottom */}
                        <div className="pt-6 mt-6 border-t border-border/10 shrink-0 space-y-3">
                            {session?.user?.email && isAdminEmail(session.user.email) && (
                                <a
                                    href="/admin"
                                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-[11px] font-black uppercase tracking-widest text-accent-primary hover:text-white hover:bg-accent-primary/10 border border-accent-primary/20 hover:border-accent-primary transition-all duration-300"
                                >
                                    <Activity size={13} />
                                    Admin Dashboard
                                </a>
                            )}
                            <button
                                onClick={async () => {
                                    clearAllStores();
                                    const { signOut } = await import('next-auth/react');
                                    await signOut({ callbackUrl: '/auth/login' });
                                }}
                                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-[11px] font-black uppercase tracking-widest text-red-400/70 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all duration-300"
                            >
                                <LogOut size={13} />
                                Sign Out
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
            <HistoryLog 
                isOpen={isHistoryOpen} 
                onClose={() => setIsHistoryOpen(false)} 
            />
            {/* Fullscreen Image Lightbox Modal */}
            {fullscreenImageUrl && (
                <div 
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-300 cursor-zoom-out overflow-hidden w-full max-w-full"
                    onClick={() => {
                        setFullscreenImageUrl(null);
                        setFullscreenImageObj(null);
                        resetScrollX();
                    }}
                >
                    <div className="absolute top-6 right-6 flex items-center gap-3 z-10" onClick={(e) => e.stopPropagation()}>
                        {fullscreenImageObj?.messageId && (
                            <button
                                onClick={() => handleDeleteImageMessage(fullscreenImageObj.messageId!)}
                                className="px-4 py-2.5 rounded-full bg-rose-600/30 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-500/40 flex items-center gap-2 text-xs font-bold transition-all shadow-xl cursor-pointer"
                            >
                                <Trash2 size={14} />
                                <span>Delete Image</span>
                            </button>
                        )}
                        <button 
                            onClick={() => {
                                setFullscreenImageUrl(null);
                                setFullscreenImageObj(null);
                                resetScrollX();
                            }}
                            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-white transition-colors cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img 
                        src={sanitizeMediaUrl(fullscreenImageUrl)} 
                        alt="Neural Moment Fullscreen" 
                        className="max-w-full max-h-full object-contain rounded-xl shadow-2xl border border-white/5 animate-in zoom-in-95 duration-300"
                    />
                </div>
            )}

            {/* Overlay Drawers (Rolls up from bottom on mobile, slides in on desktop) */}
            <AnimatePresence>
                {activeOverlay && (activeOverlay === 'chronicle' || activeOverlay === 'journey' || activeOverlay === 'settings' || activeOverlay === 'profile' || activeOverlay === 'scrapbook') && (
                    <div
                        className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex justify-end items-end md:items-stretch overflow-hidden w-full max-w-full"
                        onClick={closeOverlay}
                    >
                        <motion.div
                            initial={isMobile ? { y: '100%' } : { x: '100%' }}
                            animate={isMobile ? { y: 0 } : { x: 0 }}
                            exit={isMobile ? { y: '100%' } : { x: '100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 220 }}
                            className="w-full md:w-[580px] lg:w-[640px] max-w-full h-[92vh] md:h-full bg-bg-primary rounded-t-[2.5rem] md:rounded-none border-t md:border-t-0 md:border-l border-border/40 shadow-2xl flex flex-col overflow-x-hidden overflow-y-hidden touch-pan-y"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Mobile Drag Handle Indicator */}
                            <div className="w-12 h-1.5 rounded-full bg-white/20 mx-auto my-3 md:hidden flex-shrink-0" />

                            {/* Drawer Header */}
                            <div className="px-6 py-4 md:py-6 border-b border-border/10 flex items-center justify-between sticky top-0 bg-bg-primary/95 backdrop-blur-3xl z-10 flex-shrink-0">
                                <h2 className="text-lg md:text-xl font-display font-bold capitalize flex items-center gap-3">
                                    {(activeOverlay === 'chronicle' || activeOverlay === 'journey') && <History className="text-accent-primary" />}
                                    {activeOverlay === 'profile' && <User className="text-accent-primary" />}
                                    {activeOverlay === 'settings' && <Settings className="text-accent-primary animate-[spin_10s_linear_infinite]" />}
                                    {activeOverlay === 'scrapbook' && <BookOpen className="text-accent-primary" />}
                                    {(activeOverlay === 'chronicle' || activeOverlay === 'journey') ? 'Our Journey' : activeOverlay === 'profile' ? 'Profile' : activeOverlay === 'settings' ? 'Settings' : activeOverlay}
                                </h2>
                                <button
                                    onClick={closeOverlay}
                                    className="p-2 rounded-full hover:bg-white/5 transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Drawer Content */}
                            <div className="flex-1 p-2 sm:p-4 space-y-6 overflow-y-auto overflow-x-hidden touch-pan-y max-w-full custom-scrollbar">
                                {activeOverlay === 'profile' && <ProfileDrawerContent />}
                                {activeOverlay === 'settings' && <SettingsDrawerContent />}
                                {(activeOverlay === 'chronicle' || activeOverlay === 'journey') && <ChronicleDrawerContent />}
                                {activeOverlay === 'scrapbook' && <ScrapbookDrawerContent />}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Guided Breathing Overlay */}
            <AnimatePresence>
                {isBreathingActive && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-[#0a0708]/95 backdrop-blur-3xl z-50 flex flex-col items-center justify-center p-6"
                    >
                        <button
                            onClick={() => setIsBreathingActive(false)}
                            className="absolute top-8 right-8 w-12 h-12 rounded-full border border-white/10 flex items-center justify-center text-text-muted hover:text-white hover:bg-white/5 transition-all duration-300"
                        >
                            <X size={20} />
                        </button>

                        <div className="text-center space-y-2 mb-12">
                            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-accent-primary">Mindful Sync</span>
                            <h2 className="text-2xl font-display font-bold text-white italic">Calm Breathing Space</h2>
                            <p className="text-xs text-text-muted max-w-xs mx-auto leading-relaxed">Sync your breathing with the pulse to restore calm and focus.</p>
                        </div>

                        <div className="relative w-72 h-72 flex items-center justify-center my-8">
                            {/* Outer pulsating rings */}
                            <motion.div
                                animate={{
                                    scale: breathingStep === 'in' ? 1.8 : breathingStep === 'hold' ? 1.8 : 1.0,
                                    opacity: breathingStep === 'in' ? 0.4 : breathingStep === 'hold' ? 0.6 : 0.2
                                }}
                                transition={{
                                    duration: breathingStep === 'hold' ? 2 : 4,
                                    ease: "easeInOut"
                                }}
                                className="absolute w-40 h-40 rounded-full bg-gradient-to-tr from-accent-primary via-accent-secondary to-accent-warm blur-2xl pointer-events-none"
                            />
                            
                            {/* Core Breathing Sphere */}
                            <motion.div
                                animate={{
                                    scale: breathingStep === 'in' ? 1.6 : breathingStep === 'hold' ? 1.6 : 1.0
                                }}
                                transition={{
                                    duration: breathingStep === 'hold' ? 2 : 4,
                                    ease: "easeInOut"
                                }}
                                className="w-36 h-36 rounded-full bg-white/5 border border-white/20 shadow-2xl flex items-center justify-center backdrop-blur-xl"
                            >
                                <motion.div
                                    animate={{
                                        scale: breathingStep === 'in' ? 1.2 : breathingStep === 'hold' ? 1.25 : 1.0,
                                        backgroundColor: breathingStep === 'in' ? "rgba(224, 75, 102, 0.4)" : breathingStep === 'hold' ? "rgba(139, 92, 246, 0.5)" : "rgba(244, 63, 94, 0.2)"
                                    }}
                                    transition={{
                                        duration: breathingStep === 'hold' ? 2 : 4,
                                        ease: "easeInOut"
                                    }}
                                    className="w-20 h-20 rounded-full flex items-center justify-center"
                                >
                                    <Heart className="text-white opacity-85" size={24} />
                                </motion.div>
                            </motion.div>
                        </div>

                        <div className="text-center mt-12 h-12 flex flex-col justify-center">
                            <motion.p
                                key={breathingStep}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="text-lg font-display italic text-white font-bold"
                            >
                                {breathingStep === 'in' && "Breathe in..."}
                                {breathingStep === 'hold' && "Hold..."}
                                {breathingStep === 'out' && "Breathe out..."}
                            </motion.p>
                            <p className="text-[9px] font-black uppercase tracking-widest text-text-muted mt-2">
                                {breathingStep === 'in' && "Inhale deeply"}
                                {breathingStep === 'hold' && "Rest in calm"}
                                {breathingStep === 'out' && "Exhale slowly"}
                            </p>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
            <UpgradeModal
                isOpen={isUpgradeModalOpen}
                onClose={() => {
                    setUpgradeModalOpen(false);
                    resetScrollX();
                }}
                isExplicitGate={isExplicitGate}
                reason={upgradeReason}
            />
            <PhysicalBridgeModal
                isOpen={isHardwareOpen || (searchParams ? searchParams.get('device') === '1' : false)}
                onClose={() => {
                    setIsHardwareOpen(false);
                    if (typeof window !== 'undefined') {
                        const url = new URL(window.location.href);
                        if (url.searchParams.has('device')) {
                            url.searchParams.delete('device');
                            window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
                        }
                    }
                    if (searchParams?.get('device') === '1') {
                        router.push('/app/chat');
                    }
                    resetScrollX();
                }}
            />
            <IntimacyMilestoneModal
                isOpen={isIntimacyMilestoneOpen}
                onClose={() => {
                    setIsIntimacyMilestoneOpen(false);
                    resetScrollX();
                }}
            />
            <UserGuideModal
                isOpen={searchParams ? searchParams.get('guide') === '1' : false}
                onClose={() => {
                    if (typeof window !== 'undefined') {
                        const url = new URL(window.location.href);
                        url.searchParams.delete('guide');
                        window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
                    }
                    router.push('/app/chat');
                    resetScrollX();
                }}
            />
            <FeedbackModal
                isOpen={searchParams ? searchParams.get('feedback') === '1' : false}
                onClose={() => {
                    if (typeof window !== 'undefined') {
                        const url = new URL(window.location.href);
                        url.searchParams.delete('feedback');
                        window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
                    }
                    router.push('/app/chat');
                    resetScrollX();
                }}
            />
        </div>
    );
}

// Visual Theme Configuration
const THEMES = [
    { id: 'romantic-dark' as const, label: 'Romantic', icon: Moon, color: 'bg-[#c4626a]', tier: 1 },
    { id: 'calm-light' as const, label: 'Calm', icon: Sun, color: 'bg-[#7a9e8e]', tier: 1 },
    { id: 'motivational-warm' as const, label: 'Motivation', icon: Sunrise, color: 'bg-[#e8a030]', tier: 2 },
    { id: 'midnight' as const, label: 'Midnight', icon: Ghost, color: 'bg-[#38bdf8]', tier: 3 },
    { id: 'sunset' as const, label: 'Sunset', icon: Sunrise, color: 'bg-[#fb923c]', tier: 3 },
    { id: 'ethereal' as const, label: 'Ethereal', icon: Sparkles, color: 'bg-[#c084fc]', tier: 3 },
    { id: 'celestial' as const, label: 'Celestial', icon: Moon, color: 'bg-[#9333ea]', tier: 5 },
    { id: 'singularity' as const, label: 'Singularity', icon: Zap, color: 'bg-[#10b981]', tier: 6 },
    { id: 'incarnation' as const, label: 'Incarnation', icon: Ghost, color: 'bg-[#dc2626]', tier: 7 },
];

const LANGUAGES = [
    'Words of Affirmation',
    'Acts of Service',
    'Receiving Gifts',
    'Quality Time',
    'Physical Touch',
];

function ProfileDrawerContent() {
    return <ProfileView isDrawer={true} />;
}

function SettingsDrawerContent() {
    return <SettingsView />;
}

function ChronicleDrawerContent() {
    return <ChronicleView />;
}

function ScrapbookDrawerContent() {
    return <ScrapbookView />;
}

export default function ChatPage() {
    return (
        <Suspense fallback={
            <div className="flex-1 flex items-center justify-center bg-bg-primary text-text-muted">
                <Loader2 className="animate-spin text-accent-primary mr-2" size={20} />
                <span>Loading Sync Canvas...</span>
            </div>
        }>
            <ChatPageContent />
        </Suspense>
    );
}
