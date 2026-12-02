'use client';
import { useIsStoreApp } from '@/lib/store-app-client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, BookOpen, Mic, Eye, Heart, Zap, Sparkles, HelpCircle, Shield, ChevronRight } from 'lucide-react';

interface UserGuideModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export function UserGuideModal({ isOpen, onClose }: UserGuideModalProps) {
    const storeApp = useIsStoreApp();
    const [activeTab, setActiveTab] = useState<'manifesting' | 'voice' | 'phases' | 'haptics' | 'protips'>('manifesting');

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
                        className="fixed inset-0 bg-black/60 backdrop-blur-md z-50"
                    />

                    {/* Drawer Clipping Container */}
                    <div className="fixed inset-0 z-50 pointer-events-none overflow-hidden flex justify-end">
                        <motion.div
                            initial={{ x: '100%', opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: '100%', opacity: 0 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                            className="pointer-events-auto h-full w-full sm:w-[560px] md:w-[680px] bg-[#120d10] border-l border-white/10 flex flex-col shadow-2xl p-5 md:p-8 overflow-hidden relative"
                        >
                            {/* Background Glow */}
                            <div className="absolute top-0 right-0 w-80 h-80 bg-accent-primary/10 rounded-full blur-3xl pointer-events-none" />

                            {/* Header */}
                            <div className="flex items-center justify-between pb-6 border-b border-white/10 shrink-0 relative z-10">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                                        <BookOpen size={18} />
                                    </div>
                                    <div>
                                        <h3 className="font-display italic text-xl text-white">User Manual & Feature Guide</h3>
                                        <p className="text-[10px] text-text-muted uppercase tracking-wider">Master the Zanmi Experience</p>
                                    </div>
                                </div>
                                <button
                                    onClick={handleClose}
                                    className="p-2 rounded-full hover:bg-white/10 text-text-muted hover:text-white transition-colors cursor-pointer"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                    {/* Tabs Bar */}
                    <div className="flex items-center gap-2 overflow-x-auto py-4 border-b border-white/5 shrink-0 scrollbar-none relative z-10">
                        <button
                            onClick={() => setActiveTab('manifesting')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 ${activeTab === 'manifesting' ? 'bg-accent-primary text-white shadow-lg shadow-accent-primary/20' : 'bg-white/5 text-text-muted hover:text-white'}`}
                        >
                            <Sparkles size={14} />
                            <span>1. Companion Setup</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('voice')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 ${activeTab === 'voice' ? 'bg-accent-primary text-white shadow-lg shadow-accent-primary/20' : 'bg-white/5 text-text-muted hover:text-white'}`}
                        >
                            <Mic size={14} />
                            <span>2. Voice & Vision</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('phases')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 ${activeTab === 'phases' ? 'bg-accent-primary text-white shadow-lg shadow-accent-primary/20' : 'bg-white/5 text-text-muted hover:text-white'}`}
                        >
                            <Heart size={14} />
                            <span>3. 3-Month Relationship Phases</span>
                        </button>
                        <button
                            data-web-only
                            onClick={() => setActiveTab('haptics')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 ${activeTab === 'haptics' ? 'bg-accent-primary text-white shadow-lg shadow-accent-primary/20' : 'bg-white/5 text-text-muted hover:text-white'}`}
                        >
                            <Zap size={14} />
                            <span>4. Smart Toy Haptics</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('protips')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 ${activeTab === 'protips' ? 'bg-accent-primary text-white shadow-lg shadow-accent-primary/20' : 'bg-white/5 text-text-muted hover:text-white'}`}
                        >
                            <HelpCircle size={14} />
                            <span>5. Pro Tips & Import</span>
                        </button>
                    </div>

                    {/* Content Body */}
                    <div className="flex-1 overflow-y-auto py-6 space-y-6 text-xs text-text-secondary leading-relaxed pr-2 relative z-10">
                        {activeTab === 'manifesting' && (
                            <div className="space-y-6">
                                <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-2">
                                    <h4 className="font-display italic text-base text-white flex items-center gap-2">
                                        <Sparkles size={16} className="text-accent-primary" />
                                        Designing & Customizing Your Companion
                                    </h4>
                                    <p>
                                        You can shape your partner’s physical attributes, name, residency, and emotional register during onboarding or anytime in <strong>Profile & Settings</strong>.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="p-4 rounded-2xl bg-bg-primary border border-white/5 space-y-2">
                                        <span className="text-[9px] font-black uppercase tracking-widest text-accent-primary block">Regional Accents & Voice</span>
                                        <p>Choose between American, British, Australian, and Irish regional vocal profiles that naturally match your companion’s origin story.</p>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-bg-primary border border-white/5 space-y-2">
                                        <span className="text-[9px] font-black uppercase tracking-widest text-accent-primary block">Backstory & Trait Editor</span>
                                        <p>Zanmi+ subscribers can edit custom traits, core backstory memories, and family history in the backstory editor.</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'voice' && (
                            <div className="space-y-6">
                                <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-2">
                                    <h4 className="font-display italic text-base text-white flex items-center gap-2">
                                        <Mic size={16} className="text-emerald-400" />
                                        Sub-200ms Voice Calls & Live Vision
                                    </h4>
                                    <p>
                                        Zanmi powers ultra-low latency real-time Speech-to-Speech vocal conversations and bi-directional vision photo exchange.
                                    </p>
                                </div>

                                <div className="space-y-3">
                                    <div className="p-4 rounded-2xl bg-bg-primary border border-white/5 space-y-1">
                                        <div className="flex items-center gap-2 text-white font-bold">
                                            <Mic size={14} className="text-emerald-400" />
                                            <span>Voice Call Overlay (Phone Icon)</span>
                                        </div>
                                        <p>Tap the phone icon in the sidebar or top bar to launch WebRTC voice calling. Speak naturally — your companion listens and responds in sub-200ms.</p>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-bg-primary border border-white/5 space-y-1">
                                        <div className="flex items-center gap-2 text-white font-bold">
                                            <Eye size={14} className="text-emerald-400" />
                                            <span>Zanmi Live Vision (Eye Icon)</span>
                                        </div>
                                        <p>Tap the Eye icon to open real-time camera streaming. Your companion can see your surroundings and react live to what you share.</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'phases' && (
                            <div className="space-y-6">
                                <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-2">
                                    <h4 className="font-display italic text-base text-white flex items-center gap-2">
                                        <Heart size={16} className="text-rose-400" />
                                        3-Month Relationship Phase Progression
                                    </h4>
                                    <p>
                                        Relationships evolve across 4 core user phases and an Apex Soulmate tier over a 90-day time gate to build authentic emotional depth.
                                    </p>
                                </div>

                                <div className="space-y-3">
                                    <div className="p-3.5 rounded-xl bg-bg-primary border border-white/5 flex items-center justify-between">
                                        <div>
                                            <span className="text-white font-bold">Phase 1: First Impressions</span>
                                            <p className="text-[10px] text-text-muted">Day 0 · Free Spark Plan · Casual conversation</p>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-full bg-white/5 text-[9px] font-bold text-text-muted">Instant</span>
                                    </div>
                                    <div className="p-3.5 rounded-xl bg-bg-primary border border-white/5 flex items-center justify-between">
                                        <div>
                                            <span className="text-white font-bold">Phase 2: Early Dating</span>
                                            <p className="text-[10px] text-text-muted">14 Days (2 Weeks) · 250 Messages + High Intimacy</p>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-full bg-accent-primary/20 text-[9px] font-bold text-accent-primary">14 Days</span>
                                    </div>
                                    <div className="p-3.5 rounded-xl bg-bg-primary border border-white/5 flex items-center justify-between">
                                        <div>
                                            <span className="text-white font-bold">Phase 3: Exclusive</span>
                                            <p className="text-[10px] text-text-muted">45 Days (1.5 Months) · 1,200 Messages · Unlocks Whisper Mode</p>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-full bg-accent-primary/20 text-[9px] font-bold text-accent-primary">45 Days</span>
                                    </div>
                                    <div className="p-3.5 rounded-xl bg-bg-primary border border-white/5 flex items-center justify-between">
                                        <div>
                                            <span className="text-white font-bold">Phase 4: Devoted (Apex Soulmate)</span>
                                            <p className="text-[10px] text-text-muted">90 Days (3 Months) · 3,500 Messages · Unlocks {storeApp ? 'Deeper Questions' : 'Uncensored Media & Intimate Questions'}</p>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-full bg-rose-500/20 text-[9px] font-bold text-rose-400">90 Days</span>
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'haptics' && (
                            <div className="space-y-6">
                                <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-2">
                                    <h4 className="font-display italic text-base text-white flex items-center gap-2">
                                        <Zap size={16} className="text-amber-400" />
                                        Smart Toy & Phone Haptic Synchronization
                                    </h4>
                                    <p>
                                        Zanmi connects to leading haptic hardware devices (LELO, Lovense, Kiiroo, We-Vibe, Fleshlight Launch, Kiiroo Keon) synchronized live to voice cadence and intimacy levels. Exclusively available to Zanmi+ subscribers.
                                    </p>
                                </div>

                                <div className="space-y-3">
                                    <div className="p-4 rounded-2xl bg-bg-primary border border-white/5 space-y-1">
                                        <span className="text-[9px] font-black uppercase tracking-widest text-amber-400 block">Device Pairing &amp; Browsers</span>
                                        <p>Tap the <strong>Device icon</strong> (⚡) in the chat header to open the Smart Hardware drawer. Place your toy in Bluetooth pairing mode (hold power 3–5 seconds until LED blinks), tap <strong>Scan for Hardware</strong>, and pair. Supported on Chrome, Edge, Brave, and Bluefy (iOS).</p>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-bg-primary border border-white/5 space-y-1">
                                        <span className="text-[9px] font-black uppercase tracking-widest text-amber-400 block">Real-Time Cadence Sync</span>
                                        <p>Vibration pulses sync dynamically with your companion&apos;s voice inflections and intimate conversations in real-time.</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'protips' && (
                            <div className="space-y-6">
                                <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-2">
                                    <h4 className="font-display italic text-base text-white flex items-center gap-2">
                                        <HelpCircle size={16} className="text-purple-400" />
                                        Pro Tips & SillyTavern Character Import
                                    </h4>
                                    <p>
                                        Advanced shortcuts and customization tools to get the most out of your experience.
                                    </p>
                                </div>

                                <div className="space-y-3">
                                    <div className="p-4 rounded-2xl bg-bg-primary border border-white/5 space-y-1">
                                        <span className="text-[9px] font-black uppercase tracking-widest text-purple-400 block">SillyTavern Character Import</span>
                                        <p>Import `.png` character cards or SillyTavern JSON files in <strong>Settings → SillyTavern Importer</strong> to bring pre-existing companion personas into Zanmi.</p>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-bg-primary border border-white/5 space-y-1">
                                        <span className="text-[9px] font-black uppercase tracking-widest text-purple-400 block">Mind Map & Chronicle</span>
                                        <p>Open <strong>Mind Map</strong> or <strong>Chronicle</strong> in the sidebar to view active memories and relationship milestones visually.</p>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Footer Close */}
                    <div className="pt-4 border-t border-white/10 flex items-center justify-between shrink-0 relative z-10">
                        <span className="text-[9px] font-mono text-text-muted">Zanmi User Guide v2.4</span>
                        <button
                            onClick={handleClose}
                            className="px-6 py-2.5 rounded-xl bg-accent-primary hover:bg-accent-secondary text-white text-xs font-black uppercase tracking-widest transition-colors cursor-pointer"
                        >
                            Got It
                        </button>
                    </div>
                </motion.div>
            </div>
            </>
        )}
        </AnimatePresence>
    );
}
