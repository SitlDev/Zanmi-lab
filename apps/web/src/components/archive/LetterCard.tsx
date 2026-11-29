"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { Letter } from '@zanmi/core/types/letter';
import { cn } from '@/lib/utils';
import { Mail, Calendar } from 'lucide-react';

interface LetterCardProps {
    letter: Letter;
    onClick: () => void;
}

export const LetterCard: React.FC<LetterCardProps> = ({ letter, onClick }) => {
    const isPartner = letter.sender === 'partner';
    const dateStr = new Date(letter.date).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });

    return (
        <motion.button
            whileHover={{ y: -4, scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onClick}
            className={cn(
                "w-full text-left p-6 rounded-3xl transition-all relative group overflow-hidden",
                "glass-button border border-border/30 bg-bg-secondary/40",
                !letter.isRead && "ring-2 ring-accent-primary/40 shadow-[0_0_20px_rgba(196,98,106,0.1)]"
            )}
        >
            {/* Unread Indicator */}
            {!letter.isRead && (
                <div className="absolute top-4 right-4 animate-pulse">
                    <div className="w-2.5 h-2.5 rounded-full bg-accent-primary shadow-[0_0_8px_var(--color-accent-primary)]" />
                </div>
            )}

            <div className="flex items-start gap-4 mb-4">
                <div className={cn(
                    "p-3 rounded-2xl",
                    isPartner ? "bg-accent-primary/10 text-accent-primary" : "bg-bg-elevated/40 text-text-muted"
                )}>
                    <Mail size={20} strokeWidth={1.5} />
                </div>
                <div>
                    <h3 className="text-body font-bold text-text-primary line-clamp-1 mb-1">
                        {letter.subject || "Untitled Correspondence"}
                    </h3>
                    <div className="flex items-center gap-1.5 text-micro text-text-muted">
                        <Calendar size={12} />
                        <span className="uppercase tracking-[0.05em]">{dateStr}</span>
                    </div>
                </div>
            </div>

            <div className="relative">
                <p className="text-small text-text-muted line-clamp-2 leading-relaxed opacity-60 italic mb-4">
                    "{letter.content}"
                </p>

                <div className="flex justify-between items-center text-micro font-black tracking-widest text-accent-primary opacity-40 group-hover:opacity-100 transition-opacity">
                    READ LETTER
                </div>
            </div>

            {/* Silk Glow Effect */}
            <div className="absolute inset-0 bg-gradient-to-tr from-accent-primary/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
        </motion.button>
    );
};
