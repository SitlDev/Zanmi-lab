'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, Image as ImageIcon, Heart, Calendar, ArrowRight, Zap, Activity } from 'lucide-react';
import { useChatStore } from '@/hooks/useChatStore';
import { cn } from '@/lib/utils';
import { sanitizeMediaUrl } from '@/lib/utils/media';

interface NeuralChronicleProps {
    isOpen: boolean;
    onClose: () => void;
}

export function HistoryLog({ isOpen, onClose }: NeuralChronicleProps) {
    const { messages } = useChatStore();
    
    // Filter out only messages that have a valid vision/video (image, video, or generation in progress)
    const visions = messages.filter(m => m.metadata?.imageUrl || m.metadata?.videoUrl || m.metadata?.isGeneratingImage || m.metadata?.isGeneratingVideo || m.metadata?.imageError);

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
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
                    />

                    {/* Drawer Clipping Container */}
                    <div className="fixed inset-0 z-[101] pointer-events-none overflow-hidden flex justify-end">
                        <motion.div
                            initial={{ x: '100%' }}
                            animate={{ x: 0 }}
                            exit={{ x: '100%' }}
                            transition={{ 
                                type: "spring", 
                                damping: 25, 
                                stiffness: 120,
                                mass: 0.8
                            }}
                            className="pointer-events-auto h-full w-full max-w-sm md:max-w-md bg-bg-primary/95 border-l border-white/10 flex flex-col shadow-[-20px_0_50px_rgba(0,0,0,0.5)] overflow-hidden relative"
                        >
                            {/* Header */}
                            <div className="p-8 border-b border-white/5 bg-gradient-to-b from-white/5 to-transparent relative overflow-hidden">
                                {/* Decorative background glow */}
                                <div className="absolute -top-10 -right-10 w-40 h-40 bg-accent-primary/20 blur-[50px] rounded-full" />
                                
                                <div className="flex items-center justify-between relative z-10">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <Activity className="w-4 h-4 text-accent-primary animate-pulse" />
                                            <h2 className="text-xl font-black uppercase tracking-widest text-text-primary">History Log</h2>
                                        </div>
                                        <p className="text-[10px] uppercase font-bold tracking-[0.2em] text-text-muted/60">Archived Images & Interactions</p>
                                    </div>
                                    <button
                                        onClick={handleClose}
                                        className="p-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 transition-all group cursor-pointer"
                                    >
                                        <X className="w-5 h-5 text-text-muted group-hover:text-text-primary group-hover:rotate-90 transition-all duration-300" />
                                    </button>
                                </div>

                            {/* Stats row */}
                            <div className="flex items-center gap-6 mt-6">
                                <div className="flex items-center gap-2">
                                    <ImageIcon size={14} className="text-accent-primary" />
                                    <span className="text-[11px] font-bold text-text-primary tracking-wider">{visions.length} Moments Captured</span>
                                </div>
                                <div className="flex items-center gap-2 opacity-60">
                                    <Heart size={14} className="text-danger" />
                                    <span className="text-[11px] font-bold text-text-primary underline-offset-4 decoration-danger/30 underline tracking-widest uppercase">High Impact</span>
                                </div>
                            </div>
                        </div>

                        {/* Vision Feed */}
                        <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-10 custom-scrollbar pb-20">
                            {visions.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center space-y-4 px-10 text-center">
                                    <div className="w-16 h-16 rounded-3xl bg-surface/50 border border-white/5 flex items-center justify-center mb-4">
                                        <ImageIcon className="w-8 h-8 text-text-muted/20" />
                                    </div>
                                    <h3 className="text-sm font-bold text-text-primary/70 tracking-widest uppercase">Log is Empty</h3>
                                    <p className="text-[11px] leading-relaxed text-text-muted/50 italic">
                                        No relationship images have been captured yet. Ask your companion to share a visual moment to populate this log.
                                    </p>
                                </div>
                            ) : (
                                [...visions].reverse().map((vision, idx) => (
                                    <motion.div
                                        key={vision.id}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: idx * 0.1 }}
                                        className="group"
                                    >
                                        <div className={cn(
                                            "relative rounded-[2rem] overflow-hidden border border-white/10 bg-black/40 shadow-2xl transition-all duration-700",
                                            "group-hover:border-accent-primary/40 group-hover:shadow-[0_0_40px_rgba(var(--accent-primary-rgb),0.1)]"
                                        )}>
                                            {vision.metadata?.videoUrl ? (
                                                <div className="relative aspect-video">
                                                    <video
                                                        src={sanitizeMediaUrl(vision.metadata.videoUrl)}
                                                        poster={sanitizeMediaUrl(vision.metadata.imageUrl)}
                                                        autoPlay
                                                        loop
                                                        muted
                                                        playsInline
                                                        controls
                                                        className="w-full h-full object-cover"
                                                    />
                                                </div>
                                            ) : vision.metadata?.imageUrl ? (
                                                <div className="relative aspect-video">
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img 
                                                        src={sanitizeMediaUrl(vision.metadata.imageUrl)} 
                                                        alt="Neural moment"
                                                        className="w-full h-full object-cover transition-transform duration-[6000ms] group-hover:scale-110"
                                                    />
                                                    
                                                    {/* Interactive overlay (simulated link to chat) */}
                                                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 flex flex-col justify-end p-6">
                                                        <div className="flex items-center gap-3">
                                                            <button className="flex-1 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/10 rounded-full py-2.5 text-[10px] font-black uppercase tracking-widest text-white transition-all">
                                                                View Message
                                                            </button>
                                                            <button className="w-10 h-10 flex items-center justify-center rounded-full bg-accent-primary text-white shadow-xl">
                                                                <ArrowRight size={16} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : vision.metadata?.isGeneratingVideo || vision.metadata?.isGeneratingImage ? (
                                                <div className="aspect-video bg-bg-secondary flex flex-col items-center justify-center gap-4 relative overflow-hidden h-48 md:h-64">
                                                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-[shimmer_3s_infinite]" />
                                                    <Zap className="w-8 h-8 text-accent-primary animate-pulse" />
                                                    <p className="text-[10px] font-black uppercase tracking-[0.3em] text-accent-primary/60">Generating...</p>
                                                </div>
                                            ) : (
                                                <div className="aspect-square bg-danger/5 flex flex-col items-center justify-center gap-2 p-10 text-center">
                                                    <X size={20} className="text-danger opacity-50" />
                                                    <p className="text-[9px] font-black uppercase tracking-widest text-danger/60">Image Failed</p>
                                                </div>
                                            )}
                                        </div>

                                        {/* Vision Metadata (Below the image) */}
                                        <div className="mt-4 space-y-2 px-2">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2 text-[9px] font-black text-text-muted uppercase tracking-widest">
                                                    <Calendar size={10} />
                                                    {vision.timestamp}
                                                </div>
                                                {vision.metadata?.isHighIntimacy && (
                                                    <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-accent-primary/10 border border-accent-primary/20 text-accent-primary text-[8px] font-black uppercase tracking-widest">
                                                        <Activity size={8} /> High Intimacy
                                                    </div>
                                                )}
                                            </div>
                                            <p className="text-[11px] leading-relaxed text-text-primary/70 italic opacity-60 group-hover:opacity-100 transition-opacity font-medium">
                                                "{vision.content}"
                                            </p>
                                        </div>
                                    </motion.div>
                                ))
                            )}
                        </div>

                        {/* Footer (Action Bar) */}
                        <div className="p-8 border-t border-white/5 bg-surface/30 backdrop-blur-xl">
                            <button 
                                onClick={handleClose}
                                className="w-full h-14 rounded-full bg-gradient-to-r from-bg-secondary to-bg-primary border border-white/5 flex items-center justify-center gap-3 group/btn relative overflow-hidden transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                            >
                                <div className="absolute inset-0 bg-accent-primary opacity-0 group-hover/btn:opacity-10 transition-opacity" />
                                <span className="text-[11px] font-black uppercase tracking-[0.3em] text-text-primary/70 group-hover/btn:text-accent-primary transition-colors">Return to Chat</span>
                                <ArrowRight className="w-4 h-4 text-text-muted group-hover/btn:text-accent-primary group-hover/btn:translate-x-1 transition-all" />
                            </button>
                        </div>
                    </motion.div>
                </div>
            </>
            )}
        </AnimatePresence>
    );
}
