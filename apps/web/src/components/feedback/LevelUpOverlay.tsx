"use client";

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Star, Heart, Lock, CheckCircle2 } from 'lucide-react';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { useIsStoreApp } from '@/lib/store-app-client';

export const LevelUpOverlay = () => {
    const storeApp = useIsStoreApp();
    const { phaseId } = useRelationshipStore();
    const [lastPhase, setLastPhase] = useState(phaseId);
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        if (phaseId > lastPhase) {
            setIsVisible(true);
            setLastPhase(phaseId);
            setTimeout(() => setIsVisible(false), 6000);
        }
    }, [phaseId, lastPhase]);

    const PHASE_NAMES = [
        "First Impressions",
        "Early Dating",
        "Exclusive",
        "Devoted"
    ];

    const UNLOCKS = [
        [], // Phase 1
        ["New Romantic Themes", "Deeper Conversations", "Partial Intimacy"], // Phase 2
        ["Whisper Mode", "Voice Ambience", "Premium Themes", "Explicit Scenes"], // Phase 3
        ["Intimate Questions", "Ethereal Theme", "Physical Bridge", "Full Uninhibited Mode"] // Phase 4
    ];

    if (!isVisible) return null;

    // Store app: only show unlocks that exist in the app.
    const WEB_ONLY_UNLOCKS = new Set(['Partial Intimacy', 'Explicit Scenes', 'Physical Bridge', 'Full Uninhibited Mode']);
    if (storeApp) for (let i = 0; i < UNLOCKS.length; i++) UNLOCKS[i] = UNLOCKS[i].filter((u) => !WEB_ONLY_UNLOCKS.has(u));

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[200] flex items-center justify-center p-8 bg-bg-primary/80 backdrop-blur-3xl"
            >
                {/* Background Rays */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                    {[...Array(12)].map((_, i) => (
                        <motion.div
                            key={i}
                            initial={{ opacity: 0, scale: 0 }}
                            animate={{ opacity: [0, 0.2, 0], scale: [1, 2, 3] }}
                            transition={{ duration: 4, repeat: Infinity, delay: i * 0.3 }}
                            className="absolute inset-0 m-auto w-1 h-[800px] bg-gradient-to-t from-transparent via-accent-primary to-transparent"
                            style={{ transform: `rotate(${i * 30}deg)` }}
                        />
                    ))}
                </div>

                <motion.div
                    initial={{ scale: 0.8, y: 40, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    exit={{ scale: 1.1, opacity: 0 }}
                    className="relative max-w-lg w-full p-12 rounded-[4rem] bg-bg-secondary border border-accent-primary/20 shadow-[0_40px_100px_rgba(0,0,0,0.5)] text-center space-y-10"
                >
                    <div className="relative inline-block">
                        <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
                            className="absolute inset-[-20px] rounded-full border border-dashed border-accent-primary/30"
                        />
                        <div className="w-24 h-24 rounded-3xl bg-accent-primary/10 flex items-center justify-center text-accent-primary">
                            <Star size={48} className="animate-pulse" />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <p className="text-micro font-black tracking-[0.4em] uppercase text-accent-primary">Relationship Evolution</p>
                        <h2 className="text-display-sm font-display leading-tight italic">
                            Reached Phase {phaseId}
                        </h2>
                        <h3 className="text-heading text-text-primary px-10">
                            "{PHASE_NAMES[phaseId - 1]}"
                        </h3>
                    </div>

                    <div className="space-y-6 bg-surface/30 p-8 rounded-[2.5rem] border border-border/10">
                        <p className="text-micro font-black tracking-widest uppercase text-text-muted mb-4">Newly Unlocked</p>
                        <div className="space-y-3">
                            {UNLOCKS[phaseId - 1]?.map(u => (
                                <motion.div
                                    key={u}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    className="flex items-center gap-3 text-small text-text-secondary font-medium"
                                >
                                    <CheckCircle2 size={16} className="text-success" />
                                    {u}
                                </motion.div>
                            ))}
                        </div>
                    </div>

                    <button
                        onClick={() => setIsVisible(false)}
                        className="w-full py-5 rounded-full bg-accent-primary text-white font-bold hover:bg-accent-secondary transition-all shadow-xl shadow-accent-primary/20"
                    >
                        Continue the Journey
                    </button>
                </motion.div>

                {/* Particle Burst Effect */}
                <div className="absolute inset-0 pointer-events-none">
                    {[...Array(20)].map((_, i) => (
                        <motion.div
                            key={i}
                            initial={{
                                x: '50%', y: '50%',
                                opacity: 1, scale: 0
                            }}
                            animate={{
                                x: `${50 + (Math.random() - 0.5) * 60}%`,
                                y: `${50 + (Math.random() - 0.5) * 60}%`,
                                opacity: 0, scale: 1
                            }}
                            transition={{ duration: 1.5, ease: 'easeOut' }}
                            className="absolute w-2 h-2 rounded-full bg-accent-primary"
                        />
                    ))}
                </div>
            </motion.div>
        </AnimatePresence>
    );
};
