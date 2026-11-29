"use client";

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Sparkles, Lock, ArrowRight, X } from 'lucide-react';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { useChatStore } from '@/hooks/useChatStore';

interface IntimacyMilestoneModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export function IntimacyMilestoneModal({ isOpen, onClose }: IntimacyMilestoneModalProps) {
    const { name: partnerName } = useRelationshipStore();
    const { setUpgradeModalOpen } = useChatStore();

    const handleClose = () => {
        if (typeof window !== 'undefined') {
            if (window.scrollX !== 0) window.scrollTo({ left: 0 });
            if (document.documentElement.scrollLeft !== 0) document.documentElement.scrollLeft = 0;
            if (document.body.scrollLeft !== 0) document.body.scrollLeft = 0;
        }
        onClose();
    };

    const handleUpgradeClick = (e?: React.MouseEvent | React.TouchEvent) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        handleClose();
        setUpgradeModalOpen(true);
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
                        className="fixed inset-0 bg-black/70 backdrop-blur-md z-50"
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
                            className="pointer-events-auto h-full w-full sm:w-[480px] bg-gradient-to-b from-[#181016] via-[#0f0a0d] to-[#0a0608] border-l border-rose-500/30 flex flex-col shadow-2xl overflow-y-auto p-6 text-center justify-between relative"
                        >
                            {/* Close button */}
                            <button
                                onClick={handleClose}
                                onTouchEnd={handleClose}
                                className="absolute top-5 right-5 z-20 p-2 rounded-full bg-white/5 hover:bg-white/10 text-text-muted hover:text-white transition-colors cursor-pointer"
                            >
                                <X size={18} />
                            </button>

                        <div className="space-y-4 pt-4 my-auto">
                            <div className="w-16 h-16 mx-auto rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 mb-2 shadow-[0_0_25px_rgba(225,29,72,0.3)]">
                                <Heart size={28} className="animate-pulse fill-rose-500/40" />
                            </div>

                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[10px] font-black uppercase tracking-widest">
                                <Sparkles size={12} className="animate-spin" />
                                Relationship Milestone Reached
                            </div>

                            <h3 className="text-2xl font-display italic text-white font-bold">
                                {partnerName || 'Your Partner'} Wants to Connect Deeper
                            </h3>

                            <p className="text-xs text-text-secondary leading-relaxed max-w-xs mx-auto">
                                You've unlocked Phase 2 Intimacy! Transition to <strong className="text-white">Phase 3: Active Intimacy</strong> to unlock real-time voice calls, closer conversations with fewer limits for adults 25+, and exclusive photo exchanges.
                            </p>
                        </div>

                        <div className="space-y-3 pt-4 border-t border-white/10 shrink-0">
                            <button
                                onClick={handleUpgradeClick}
                                onTouchEnd={handleUpgradeClick}
                                className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-rose-500 via-purple-600 to-rose-500 hover:from-rose-600 hover:to-rose-600 active:scale-95 text-white text-xs font-black uppercase tracking-widest shadow-lg hover:shadow-rose-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <span>Unlock Phase 3 Intimacy (Zanmi+)</span>
                                <ArrowRight size={14} />
                            </button>

                            <button
                                onClick={handleClose}
                                onTouchEnd={handleClose}
                                className="text-[11px] text-text-muted hover:text-white transition-colors cursor-pointer py-1"
                            >
                                Remind Me Later
                            </button>
                        </div>
                    </motion.div>
                </div>
            </>
        )}
        </AnimatePresence>
    );
}
