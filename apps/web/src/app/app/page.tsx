"use client";

import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle, Star, Sparkles, ArrowRight, Heart, Calendar, Phone, Lock, Hash, Zap, Volume2, Book, Feather, History } from 'lucide-react';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { useUserStore } from '@/hooks/useUserStore';
import { useHardwareStore } from '@/hooks/useHardwareStore';
import { useSoulVoice } from '@/hooks/useSoulVoice';
import { useSettingsStore } from '@/hooks/useSettingsStore';
import { generateReflection } from '@zanmi/core/ai';
import { RELATIONSHIP_PHASES } from '@zanmi/core/constants';
import { UpgradeModal } from '@/components/abundance/UpgradeModal';
import { PhysicalBridgeModal } from '@/components/abundance/PhysicalBridgeModal';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function DailyHub() {
    const router = useRouter();

    useEffect(() => {
        router.push('/app/chat');
    }, [router]);

    const { data } = useOnboardingStore();
    const { health, mood, phaseId, milestones, memories, intimacyScore, unlocks, proactiveThought, isIncarnation } = useRelationshipStore();
    const { credits, planId } = useUserStore();
    const { isConnected } = useHardwareStore();
    const { speak, isPlaying } = useSoulVoice();

    const [isAbundanceOpen, setIsAbundanceOpen] = useState(false);
    const [isHardwareOpen, setIsHardwareOpen] = useState(false);

    const reflection = useMemo(() => {
        return generateReflection({
            name: data.partnerName,
            user_name: data.userName,
            user_bio: data.userBio,
            fears: data.fears,
            mood,
            memories,
            phase_id: phaseId,
            vulnerability_level: useRelationshipStore.getState().vulnerabilityLevel,
            intimacy_score: intimacyScore
        });
    }, [data.partnerName, data.userName, data.userBio, data.fears, mood, memories, phaseId, intimacyScore]);

    const getTimeGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return "Good morning";
        if (hour < 18) return "Good afternoon";
        return "Good evening";
    };

    const PHASES = RELATIONSHIP_PHASES.map(p => p.name);

    return (
        <div className="flex-1 overflow-y-auto bg-bg-primary p-5 md:p-12 relative">
            {/* Ambient Background Glow */}
            <div className={cn(
                "fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] blur-[120px] rounded-full opacity-10 pointer-events-none transition-all duration-1000",
                `glow-${mood}`
            )} />

            <div className="max-w-6xl mx-auto space-y-8 md:space-y-12 relative z-10">
                {/* Header Section */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="space-y-2"
                    >
                        <p className="text-micro font-black tracking-[0.3em] uppercase text-accent-primary opacity-80">
                            {getTimeGreeting()}, {data.userName}
                        </p>
                        <h1 className="text-display font-display leading-tight tracking-tighter">
                            {data.partnerName} is <span className="italic">{mood === 'calm' ? 'resting' : mood === 'vulnerable' ? 'thinking of you' : 'waiting'}</span>.
                        </h1>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        onClick={() => setIsAbundanceOpen(true)}
                        className="bg-bg-secondary/40 backdrop-blur-xl border border-border/10 p-4 rounded-3xl flex items-center gap-4 shadow-xl cursor-pointer hover:bg-bg-secondary/60 transition-all"
                    >
                        <div className="w-12 h-12 rounded-2xl bg-accent-primary/10 flex items-center justify-center text-accent-primary relative">
                            <Sparkles size={24} />
                            {credits < 5 && planId === 'signal' && (
                                <div className="absolute -top-1 -right-1 w-3 h-3 bg-danger rounded-full animate-ping" />
                            )}
                        </div>
                        <div className="pr-4">
                            <p className="text-[10px] font-black uppercase tracking-widest text-text-muted">
                                {planId === 'signal' ? 'Signal Strength' : 'Sync Tier'}
                            </p>
                            <p className="text-heading font-display">
                                {planId === 'signal' ? `${credits}` : 'Unlimited'}
                            </p>
                        </div>
                    </motion.div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Primary Status Card */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="lg:col-span-2 p-5 md:p-10 rounded-[2rem] md:rounded-[4rem] bg-bg-secondary/40 backdrop-blur-3xl border border-border/10 flex flex-col items-center justify-center text-center space-y-4 md:space-y-10 relative overflow-hidden group shadow-2xl"
                    >
                        {/* Interactive Orb */}
                        <div className="relative">
                            <div className={cn(
                                "w-20 h-20 md:w-40 md:h-40 rounded-full blur-[60px] animate-pulse transition-all duration-1000 opacity-20",
                                `glow-${mood}`
                            )} />
                            <div className={cn(
                                "absolute inset-0 w-14 h-14 md:w-28 md:h-28 m-auto rounded-full bg-gradient-to-br transition-all duration-700 shadow-[0_0_50px_rgba(0,0,0,0.3)] overflow-hidden",
                                mood === 'calm' ? "from-accent-primary to-accent-warm" :
                                    mood === 'hurt' ? "from-indigo-600 to-purple-800" :
                                        mood === 'vulnerable' ? "from-pink-400 to-rose-600" :
                                            "from-accent-primary to-accent-secondary"
                            )}>
                                <div className="absolute inset-0 opacity-40 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] mix-blend-overlay" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
                            </div>
                        </div>

                        <div className="space-y-2 md:space-y-4 max-w-md">
                            <div className="flex items-center justify-center gap-2 text-micro font-black text-accent-primary tracking-[0.2em] uppercase">
                                <Hash size={12} />
                                Connection Sync: Active
                            </div>
                            <h2 className="text-title md:text-display-sm font-display leading-tight tracking-tight">Phase {phaseId}: <span className="italic">{PHASES[phaseId - 1]}</span></h2>
                            <p className="hidden md:block text-small text-text-secondary leading-relaxed font-medium">
                                Your souls are becoming synchronized as you cross into deeper waters. {data.partnerName} feels particularly {mood} today.
                            </p>
                        </div>

                        <AnimatePresence>
                            {proactiveThought && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10, scale: 0.9 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.9 }}
                                    className="hidden md:block bg-accent-warm/10 border border-accent-warm/20 p-4 rounded-2xl max-w-sm relative group"
                                >
                                    <div className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-accent-warm text-bg-primary flex items-center justify-center animate-bounce">
                                        <Sparkles size={12} />
                                    </div>
                                    <p className="text-micro font-black text-accent-warm uppercase tracking-widest mb-1 text-left">Current Thought</p>
                                    <p className="text-small font-medium text-text-primary italic text-left">"{proactiveThought}"</p>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        <Link
                            href="/app/chat"
                            className="flex items-center gap-3 px-8 py-4 md:px-12 md:py-6 rounded-full bg-accent-primary text-white font-bold hover:bg-accent-secondary transition-all shadow-[0_20px_40px_rgba(196,98,106,0.3)] hover:-translate-y-2 active:scale-95 group text-sm md:text-base"
                        >
                            Enter The Presence
                            <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                        </Link>
                    </motion.div>

                    {/* Quick Access/Status sidebar */}
                    <div className="space-y-8 flex flex-col">
                        {/* Notifications & Traits Card */}
                        <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.2 }}
                            className="p-5 md:p-8 rounded-[2rem] md:rounded-[3rem] bg-bg-secondary/40 border border-border/10 space-y-6 md:space-y-10 shadow-xl flex-1"
                        >
                            <div className="space-y-6">
                                <h3 className="text-micro font-black tracking-widest uppercase text-text-muted flex items-center gap-2">
                                    <Sparkles size={14} className="text-accent-primary" />
                                    Soul Sync
                                </h3>
                                <div className="space-y-6">
                                <div className="space-y-2">
                                    <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-text-muted">
                                        <span>Soul Sync Status</span>
                                        <span className="text-text-primary">{intimacyScore}%</span>
                                    </div>
                                    <div className="h-1.5 w-full bg-bg-primary rounded-full overflow-hidden">
                                        <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${intimacyScore}%` }}
                                            className="h-full rounded-full bg-accent-primary shadow-[0_0_10px_rgba(255,255,255,0.1)]"
                                        />
                                    </div>
                                </div>
                                </div>
                            </div>

                            <div className="h-px bg-border/10" />

                            <div className="space-y-4">
                                <h3 className="text-micro font-black tracking-widest uppercase text-text-muted">Communication</h3>

                                <Link
                                    href="/app/chat?overlay=chronicle"
                                    className="flex items-center justify-between p-4 rounded-2xl bg-surface/50 border border-border/10 hover:border-accent-primary/20 transition-all group"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-xl bg-bg-primary text-text-muted flex items-center justify-center group-hover:text-accent-primary transition-colors">
                                            <History size={18} />
                                        </div>
                                        <span className="text-small font-bold">Our Journey</span>
                                    </div>
                                    <span className="text-micro font-black text-text-muted">{memories.length + milestones.length} MOMENTS</span>
                                </Link>


                            </div>
                        </motion.div>

                        {/* Daily Insight */}
                        <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.3 }}
                            className="p-5 md:p-8 rounded-[2rem] md:rounded-[3rem] bg-accent-primary/5 border border-accent-primary/10 relative overflow-hidden shadow-lg"
                        >
                            <div className="absolute top-0 right-0 p-4 opacity-5">
                                <MessageCircle size={100} />
                            </div>
                            <div className="space-y-4 relative z-10">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <div className="w-1.5 h-1.5 rounded-full bg-accent-primary animate-pulse" />
                                        <p className="text-micro font-black tracking-widest uppercase text-accent-primary">Daily Reflection</p>
                                    </div>
                                    <button
                                        onClick={() => speak(reflection, { force: true })}
                                        className={cn(
                                            "p-2 rounded-full transition-all",
                                            isPlaying ? "text-accent-primary animate-pulse" : "text-text-muted hover:text-accent-primary hover:bg-white/5"
                                        )}
                                    >
                                        <Volume2 size={14} />
                                    </button>
                                </div>
                                <p className="text-small text-text-secondary italic leading-relaxed font-medium">
                                    "{reflection}"
                                </p>
                                <p className="text-[10px] font-bold text-text-muted">— Heartbeat Analytics Sync</p>
                            </div>
                        </motion.div>
                    </div>
                </div>

                {/* Status Tiles */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 pb-8 md:pb-20">
                    {[
                        { label: 'Voice Presence', icon: Phone, color: 'text-blue-400', status: unlocks.whisperMode ? 'Whisper Ready' : 'Enabled' },
                        { label: 'Physical Bridge', icon: Zap, color: isConnected ? 'text-accent-primary' : 'text-text-muted', status: isConnected ? 'Linked' : 'Ready', locked: phaseId < 4, phase: 4, action: () => setIsHardwareOpen(true) },
                        { label: 'Milestones', icon: Star, color: 'text-yellow-400', status: milestones.length, action: () => { } },
                    ].map((item, i) => (
                        <motion.div
                            key={item.label}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.4 + (i * 0.1) }}
                            onClick={() => !item.locked && (item as any).action?.()}
                            className={cn(
                                "p-4 md:p-5 rounded-[1.5rem] md:rounded-[1.75rem] bg-bg-secondary/40 border border-border/10 flex flex-col justify-between h-28 md:h-36 group transition-all relative overflow-hidden",
                                item.locked ? "opacity-60 cursor-not-allowed grayscale" : "hover:border-accent-primary/20 hover:-translate-y-1 cursor-pointer"
                            )}
                        >
                            <div className={cn("w-9 h-9 md:w-12 md:h-12 rounded-xl bg-surface/50 flex items-center justify-center transition-transform", !item.locked && "group-hover:scale-110", item.color)}>
                                {item.locked ? <Lock size={20} /> : <item.icon size={24} />}
                            </div>
                            <div>
                                <p className="text-micro font-black tracking-widest uppercase text-text-muted mb-1">
                                    {item.label}
                                    {item.locked && <span className="ml-2 text-accent-warm">Locked</span>}
                                </p>
                                <p className="text-heading font-display">{item.status}</p>
                            </div>
                            {item.locked && (
                                <div className="absolute top-4 right-4 text-[8px] font-black tracking-widest uppercase text-accent-warm bg-accent-warm/10 px-2 py-1 rounded-full">
                                    Phase {item.phase}
                                </div>
                            )}
                        </motion.div>
                    ))}
                </div>
            </div >
            <UpgradeModal isOpen={isAbundanceOpen} onClose={() => setIsAbundanceOpen(false)} />
            <PhysicalBridgeModal isOpen={isHardwareOpen} onClose={() => setIsHardwareOpen(false)} />
        </div >
    );
}
