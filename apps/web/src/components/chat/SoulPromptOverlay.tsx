"use client";

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Sparkles, X } from 'lucide-react';
import { SoulPrompt } from '@zanmi/core/constants/prompts';

interface SoulPromptOverlayProps {
    prompt: SoulPrompt;
    onAnswer: (answer: string) => void;
    onDismiss: () => void;
}

export const SoulPromptOverlay: React.FC<SoulPromptOverlayProps> = ({ prompt, onAnswer, onDismiss }) => {
    const [input, setInput] = React.useState('');
    const [isExpanded, setIsExpanded] = React.useState(false);

    return (
        <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.95 }}
            className="fixed bottom-24 right-4 sm:right-6 z-40 max-w-sm w-[calc(100%-2rem)] p-4 rounded-2xl bg-bg-secondary/95 border border-accent-primary/30 shadow-2xl backdrop-blur-md space-y-3"
        >
            <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-2.5">
                <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center text-accent-primary">
                        <Heart size={13} className="animate-pulse" />
                    </div>
                    <span className="text-[10px] font-black tracking-widest uppercase text-accent-primary">Deep Echo Reflection</span>
                </div>
                <div className="flex items-center gap-1">
                    <button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="text-[10px] font-bold text-text-muted hover:text-white px-2 py-0.5 rounded-md hover:bg-white/5 transition-colors cursor-pointer"
                    >
                        {isExpanded ? 'Minimize' : 'Expand'}
                    </button>
                    <button
                        onClick={onDismiss}
                        className="p-1 rounded-full text-text-muted hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                        <X size={14} />
                    </button>
                </div>
            </div>

            <div className="space-y-2">
                <p className="text-xs font-medium italic text-text-primary leading-snug">
                    "{prompt.question}"
                </p>

                {isExpanded ? (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="space-y-3 pt-1"
                    >
                        <textarea
                            id="soul-prompt-reflection"
                            name="reflection"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Share your reflection..."
                            className="w-full h-20 p-3 rounded-xl bg-bg-primary border border-white/10 focus:border-accent-primary/40 outline-none resize-none text-xs font-medium placeholder:opacity-40 transition-all text-white"
                        />

                        <div className="flex gap-2">
                            <button
                                onClick={onDismiss}
                                className="py-2 px-3 rounded-xl bg-white/5 text-text-muted hover:text-white text-xs font-bold transition-all cursor-pointer"
                            >
                                Skip
                            </button>
                            <button
                                disabled={!input.trim()}
                                onClick={() => onAnswer(input)}
                                className="flex-1 py-2 px-3 rounded-xl bg-accent-primary text-white text-xs font-bold hover:bg-accent-secondary transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <Sparkles size={14} />
                                Reflect & Sync
                            </button>
                        </div>
                    </motion.div>
                ) : (
                    <button
                        onClick={() => setIsExpanded(true)}
                        className="w-full py-2 px-3 rounded-xl bg-accent-primary/10 hover:bg-accent-primary/20 border border-accent-primary/20 text-accent-primary text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                        <Sparkles size={13} />
                        Tap to Answer (Optional)
                    </button>
                )}
            </div>
        </motion.div>
    );
};
