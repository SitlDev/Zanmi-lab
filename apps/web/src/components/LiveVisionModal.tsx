"use client";

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, X, RefreshCw, Eye, Sparkles, Shirt, Tv, Utensils, Volume2, ShieldCheck, Monitor, Zap, Brain, BookmarkCheck, Check, Send } from 'lucide-react';
import { cn } from '@/lib/utils';
import { analyzeVisionFrame, saveVisionMemory, VisualMemoryData } from '@/actions/chat';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';

interface LiveVisionModalProps {
    isOpen: boolean;
    onClose: () => void;
    partnerName?: string;
    userName?: string;
    temperament?: string;
    onSendVisionToChat?: (opinion: string, frameBase64: string, visualMemory?: VisualMemoryData) => void;
    onSpeakOpinion?: (text: string) => void;
}

type VisionMode = 'opinion' | 'outfit' | 'cowatch' | 'cooking';

export default function LiveVisionModal({
    isOpen,
    onClose,
    partnerName = 'Zanmi',
    userName = 'you',
    temperament = 'Warm and affectionate',
    onSendVisionToChat,
    onSpeakOpinion,
}: LiveVisionModalProps) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const [sourceType, setSourceType] = useState<'camera' | 'screen'>('camera');
    const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
    const [mode, setMode] = useState<VisionMode>('opinion');
    const [autoAnalyze, setAutoAnalyze] = useState(false);
    const [autoSaveMemory, setAutoSaveMemory] = useState(true);
    const [customQuestion, setCustomQuestion] = useState('');

    const [analyzing, setAnalyzing] = useState(false);
    const [savingMemory, setSavingMemory] = useState(false);
    const [isMemorySaved, setIsMemorySaved] = useState(false);
    const [isChatSent, setIsChatSent] = useState(false);
    const [lastOpinion, setLastOpinion] = useState<string | null>(null);
    const [lastVisualMemory, setLastVisualMemory] = useState<VisualMemoryData | null>(null);
    const [lastFrame, setLastFrame] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Initialize media stream when opened or when camera toggles
    useEffect(() => {
        if (!isOpen) {
            stopMediaStream();
            return;
        }

        startMediaStream();

        return () => {
            stopMediaStream();
        };
    }, [isOpen, sourceType, facingMode]);

    // Automatic Frame Sampling Timer
    useEffect(() => {
        if (!isOpen || !autoAnalyze) return;

        const interval = setInterval(() => {
            captureAndAnalyze();
        }, 6000);

        return () => clearInterval(interval);
    }, [isOpen, autoAnalyze, mode, sourceType]);

    const stopMediaStream = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(t => t.stop());
            streamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
    };

    const startMediaStream = async () => {
        try {
            setErrorMsg(null);
            stopMediaStream();

            let stream: MediaStream;
            if (sourceType === 'screen') {
                stream = await navigator.mediaDevices.getDisplayMedia({
                    video: true,
                    audio: false,
                });
            } else {
                stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
                    audio: false,
                });
            }

            streamRef.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                await videoRef.current.play();
            }
        } catch (err: any) {
            console.error('[LiveVision] Camera stream error:', err);
            setErrorMsg(err.message || 'Unable to access camera or screen stream.');
        }
    };

    const captureFrameBase64 = (): string | null => {
        if (!videoRef.current || !canvasRef.current) return null;
        const video = videoRef.current;
        const canvas = canvasRef.current;

        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;

        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', 0.85);
    };

    const captureAndAnalyze = async () => {
        if (analyzing) return;
        const frameData = captureFrameBase64();
        if (!frameData) {
            setErrorMsg("Camera frame unavailable. Please check camera permission.");
            return;
        }

        setAnalyzing(true);
        setErrorMsg(null);
        setLastFrame(frameData);
        setIsMemorySaved(false);
        setIsChatSent(false);

        try {
            const prompt = customQuestion.trim() || undefined;
            const res = await analyzeVisionFrame(frameData, prompt, mode, {
                partnerName,
                userName,
                temperament,
                autoSaveMemory
            });

            if (res.success && res.opinion) {
                setLastOpinion(res.opinion);
                setLastVisualMemory(res.visualMemory || null);
                setErrorMsg(null);

                // If auto-saved or memory created, update relationship store so Mind Map & chronicle immediately sync
                if (res.visualMemory) {
                    if (autoSaveMemory || res.savedMemory) {
                        try {
                            useRelationshipStore.getState().addMemory(
                                res.visualMemory.topic,
                                res.visualMemory.detail,
                                res.visualMemory.isHighIntimacy
                            );
                            setIsMemorySaved(true);
                        } catch (storeErr) {
                            console.warn("[LiveVision] Store memory sync error:", storeErr);
                        }
                    }
                }

                // Auto-speak companion reaction voice out loud if callback passed
                if (onSpeakOpinion) {
                    try {
                        onSpeakOpinion(res.opinion);
                    } catch (speakErr) {
                        console.warn("[LiveVision] Voice playback callback error:", speakErr);
                    }
                }
            } else {
                setErrorMsg(res.error || "Failed to analyze camera frame.");
            }
        } catch (err: any) {
            console.error("[LiveVision] Analysis error:", err);
            setErrorMsg("Vision analysis error. Please try again.");
        } finally {
            setAnalyzing(false);
        }
    };

    const handleManualSaveMemory = async () => {
        if (!lastOpinion || savingMemory || isMemorySaved) return;
        setSavingMemory(true);
        try {
            const topic = lastVisualMemory?.topic || (
                mode === 'outfit' ? `Live Vision: Outfit Check` :
                mode === 'cowatch' ? `Live Vision: Co-Watching` :
                mode === 'cooking' ? `Live Vision: Cooking & Food` :
                `Live Vision: Shared Moment`
            );
            const detail = lastVisualMemory?.detail || `Showed me ${mode} through live camera. ${lastOpinion}`;
            const isHighIntimacy = Boolean(lastVisualMemory?.isHighIntimacy || mode === 'outfit');

            await saveVisionMemory({
                topic,
                detail,
                isHighIntimacy,
                mode,
                frameBase64: lastFrame || undefined
            });

            useRelationshipStore.getState().addMemory(
                topic,
                detail,
                isHighIntimacy
            );

            setIsMemorySaved(true);
        } catch (err: any) {
            console.error("[LiveVision] Manual memory save failed:", err);
        } finally {
            setSavingMemory(false);
        }
    };

    const handleSendToChat = () => {
        if (!lastOpinion || !lastFrame || isChatSent) return;
        if (onSendVisionToChat) {
            onSendVisionToChat(lastOpinion, lastFrame, lastVisualMemory || undefined);
            setIsChatSent(true);
        }
    };

    const handleClose = () => {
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
                        className="fixed inset-0 bg-black/60 backdrop-blur-md z-[200]"
                    />

                    {/* Drawer Clipping Container */}
                    <div className="fixed inset-0 z-[200] pointer-events-none overflow-hidden flex justify-end">
                        <motion.div
                            initial={{ x: '100%', opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: '100%', opacity: 0 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                            onClick={(e) => e.stopPropagation()}
                            onTouchEnd={(e) => e.stopPropagation()}
                            className="pointer-events-auto h-full w-full sm:w-[560px] md:w-[680px] bg-bg-primary/95 border-l border-white/15 flex flex-col shadow-2xl overflow-y-auto relative"
                        >
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-surface/40">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-accent-primary/20 border border-accent-primary/40 flex items-center justify-center text-accent-primary">
                                <Eye size={20} className="animate-pulse" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                    <span>Zanmi Live Vision</span>
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" /> Live Camera
                                    </span>
                                </h3>
                                <p className="text-[10px] text-text-muted">
                                    {partnerName} is describing what you're showing in real time
                                </p>
                            </div>
                        </div>

                        <button
                            onClick={handleClose}
                            className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-text-muted hover:text-white transition-colors cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    {/* Mode Selectors */}
                    <div className="px-6 py-3 border-b border-white/5 bg-bg-secondary/30 flex items-center justify-between gap-2 overflow-x-auto scrollbar-none">
                        <div className="flex items-center gap-1.5">
                            <button
                                onClick={() => setMode('opinion')}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl text-[10px] font-bold tracking-wider transition-all flex items-center gap-1.5 cursor-pointer",
                                    mode === 'opinion' ? "bg-accent-primary text-white shadow-lg shadow-accent-primary/20" : "bg-white/5 text-text-muted hover:text-white"
                                )}
                            >
                                <Sparkles size={12} /> Opinion & Chat
                            </button>
                            <button
                                onClick={() => setMode('outfit')}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl text-[10px] font-bold tracking-wider transition-all flex items-center gap-1.5 cursor-pointer",
                                    mode === 'outfit' ? "bg-rose-500 text-white shadow-lg shadow-rose-500/20" : "bg-white/5 text-text-muted hover:text-white"
                                )}
                            >
                                <Shirt size={12} /> Outfit Check
                            </button>
                            <button
                                onClick={() => setMode('cowatch')}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl text-[10px] font-bold tracking-wider transition-all flex items-center gap-1.5 cursor-pointer",
                                    mode === 'cowatch' ? "bg-purple-500 text-white shadow-lg shadow-purple-500/20" : "bg-white/5 text-text-muted hover:text-white"
                                )}
                            >
                                <Tv size={12} /> Co-Watching
                            </button>
                            <button
                                onClick={() => setMode('cooking')}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl text-[10px] font-bold tracking-wider transition-all flex items-center gap-1.5 cursor-pointer",
                                    mode === 'cooking' ? "bg-amber-500 text-white shadow-lg shadow-amber-500/20" : "bg-white/5 text-text-muted hover:text-white"
                                )}
                            >
                                <Utensils size={12} /> Food & Cooking
                            </button>
                        </div>

                        {/* Stream Toggle Source */}
                        <div className="flex items-center gap-1 bg-white/5 rounded-xl p-1">
                            <button
                                onClick={() => setSourceType('camera')}
                                className={cn("p-1.5 rounded-lg transition-all text-xs cursor-pointer", sourceType === 'camera' ? "bg-accent-primary text-white" : "text-text-muted hover:text-white")}
                                title="Camera Viewfinder"
                            >
                                <Camera size={14} />
                            </button>
                            <button
                                onClick={() => setSourceType('screen')}
                                className={cn("p-1.5 rounded-lg transition-all text-xs cursor-pointer", sourceType === 'screen' ? "bg-accent-primary text-white" : "text-text-muted hover:text-white")}
                                title="Screen Share Feed"
                            >
                                <Monitor size={14} />
                            </button>
                            {sourceType === 'camera' && (
                                <button
                                    onClick={() => setFacingMode(prev => prev === 'user' ? 'environment' : 'user')}
                                    className="p-1.5 rounded-lg text-text-muted hover:text-white transition-all cursor-pointer"
                                    title="Flip Camera"
                                >
                                    <RefreshCw size={12} />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Main Camera Viewfinder View */}
                    <div className="relative bg-black h-72 sm:h-80 flex items-center justify-center overflow-hidden">
                        <video
                            ref={videoRef}
                            playsInline
                            muted
                            className="w-full h-full object-cover"
                        />
                        <canvas ref={canvasRef} className="hidden" />

                        {/* Camera Scanning Grid Overlay */}
                        <div className="absolute inset-0 pointer-events-none border-2 border-accent-primary/20 rounded-2xl m-4 flex flex-col justify-between p-4">
                            <div className="flex justify-between items-center text-[9px] font-mono text-accent-primary/80 uppercase">
                                <span>Zanmi Vision AI</span>
                                <span>{sourceType.toUpperCase()} FEED</span>
                            </div>
                            <div className="flex justify-between items-center text-[9px] font-mono text-white/50">
                                <span>SAMPLING: {autoAnalyze ? 'AUTO 5S' : 'MANUAL'}</span>
                                <span>{partnerName.toUpperCase()} ONLINE</span>
                            </div>
                        </div>

                        {/* Error Overlay */}
                        {errorMsg && (
                            <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center p-6 text-center space-y-3">
                                <p className="text-xs text-rose-400 font-bold">{errorMsg}</p>
                                <button
                                    onClick={startMediaStream}
                                    className="px-4 py-2 rounded-xl bg-accent-primary text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                                >
                                    Retry Camera Access
                                </button>
                            </div>
                        )}

                        {/* Analyzing Overlay Loader */}
                        {analyzing && (
                            <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center space-y-3 z-10">
                                <div className="w-12 h-12 rounded-full border-2 border-accent-primary border-t-transparent animate-spin" />
                                <p className="text-xs font-bold text-white animate-pulse">
                                    {partnerName} is looking & forming an opinion...
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Companion Live Reaction Card */}
                    <div className="p-6 bg-surface/30 space-y-4">
                        {lastOpinion ? (
                            <div className="p-4 rounded-2xl bg-accent-primary/10 border border-accent-primary/30 space-y-3 relative overflow-hidden">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-black uppercase tracking-widest text-accent-primary flex items-center gap-1.5">
                                            <Sparkles size={12} /> {partnerName}'s Perception
                                        </span>
                                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                            Vision Synchronized
                                        </span>
                                    </div>
                                    {onSpeakOpinion && (
                                        <button
                                            onClick={() => onSpeakOpinion(lastOpinion)}
                                            className="text-xs text-accent-primary hover:text-white flex items-center gap-1 font-bold cursor-pointer transition-colors"
                                        >
                                            <Volume2 size={12} /> Speak
                                        </button>
                                    )}
                                </div>
                                <p className="text-xs sm:text-sm italic font-display text-white/90 leading-relaxed">
                                    "{lastOpinion}"
                                </p>

                                {/* Structured Visual Memory Pill */}
                                {lastVisualMemory && (
                                    <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/25 flex items-start gap-2.5 text-[11px] text-purple-200 animate-in fade-in">
                                        <Brain size={15} className="text-purple-400 shrink-0 mt-0.5" />
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-1">
                                                <span className="font-bold text-purple-300 truncate">{lastVisualMemory.topic}</span>
                                                {isMemorySaved && (
                                                    <span className="text-[9px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-0.5 shrink-0 bg-emerald-500/20 px-1.5 py-0.5 rounded border border-emerald-500/30">
                                                        <Check size={10} /> Saved to Memory
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[10px] text-purple-200/80 line-clamp-2 leading-relaxed mt-0.5">
                                                {lastVisualMemory.detail}
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {/* Action Toolbar for this Moment */}
                                <div className="flex items-center justify-end gap-2 pt-1 border-t border-white/10">
                                    {!isMemorySaved ? (
                                        <button
                                            onClick={handleManualSaveMemory}
                                            disabled={savingMemory}
                                            className="px-3 py-1.5 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 text-purple-200 hover:text-white text-[11px] font-bold tracking-wide flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
                                        >
                                            <BookmarkCheck size={13} />
                                            <span>{savingMemory ? "Saving..." : "Remember This"}</span>
                                        </button>
                                    ) : (
                                        <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1 bg-emerald-500/10 px-2.5 py-1 rounded-xl border border-emerald-500/20">
                                            <Check size={12} /> In {partnerName}'s Memory
                                        </span>
                                    )}

                                    {onSendVisionToChat && (
                                        !isChatSent ? (
                                            <button
                                                onClick={handleSendToChat}
                                                className="px-3 py-1.5 rounded-xl bg-accent-primary/30 hover:bg-accent-primary/60 border border-accent-primary/40 text-white text-[11px] font-bold tracking-wide flex items-center gap-1.5 cursor-pointer transition-all"
                                            >
                                                <Send size={12} />
                                                <span>Send to Chat</span>
                                            </button>
                                        ) : (
                                            <span className="text-[11px] font-bold text-accent-primary flex items-center gap-1 bg-accent-primary/10 px-2.5 py-1 rounded-xl border border-accent-primary/20">
                                                <Check size={12} /> Shared in Chat
                                            </span>
                                        )
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="p-4 rounded-2xl bg-white/5 border border-white/5 text-center text-xs text-text-muted italic">
                                Point camera at your outfit, food, screen, or surroundings and tap "Ask {partnerName} to Look" below!
                            </div>
                        )}

                        {/* Optional Custom Question Input */}
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                value={customQuestion}
                                onChange={(e) => setCustomQuestion(e.target.value)}
                                placeholder={`Ask ${partnerName} about what you're showing...`}
                                className="flex-1 px-4 py-2.5 rounded-xl bg-bg-primary border border-white/10 text-xs text-white placeholder:text-text-muted focus:outline-none focus:border-accent-primary/50"
                            />
                            <button
                                onClick={() => setAutoSaveMemory(prev => !prev)}
                                className={cn(
                                    "px-3 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all border cursor-pointer flex items-center gap-1",
                                    autoSaveMemory ? "bg-purple-500/20 text-purple-300 border-purple-500/40" : "bg-white/5 text-text-muted border-white/10"
                                )}
                                title="Auto-anchor visual memories into companion reference storage"
                            >
                                <Brain size={12} className={autoSaveMemory ? "text-purple-400" : ""} />
                                <span className="hidden sm:inline">Auto-Memory</span>
                            </button>
                            <button
                                onClick={() => setAutoAnalyze(prev => !prev)}
                                className={cn(
                                    "px-3 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all border cursor-pointer flex items-center gap-1",
                                    autoAnalyze ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" : "bg-white/5 text-text-muted border-white/10"
                                )}
                                title="Auto-sample every 6 seconds"
                            >
                                <Zap size={12} className={autoAnalyze ? "animate-pulse text-emerald-400" : ""} /> Auto
                            </button>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center justify-between gap-3 pt-1">
                            <span className="text-[9px] text-text-muted flex items-center gap-1">
                                <ShieldCheck size={12} className="text-emerald-400" /> Private in-memory frame processing
                            </span>

                            <button
                                onClick={captureAndAnalyze}
                                disabled={analyzing}
                                className="px-6 py-3 rounded-2xl bg-accent-primary hover:bg-accent-secondary text-white text-xs font-bold uppercase tracking-widest transition-all shadow-lg shadow-accent-primary/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                            >
                                <Eye size={16} /> Ask {partnerName} to Look
                            </button>
                        </div>
                    </div>
                </motion.div>
            </div>
            </>
        )}
        </AnimatePresence>
    );
}
