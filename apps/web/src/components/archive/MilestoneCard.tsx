"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { Milestone } from '@zanmi/core/types/milestone';
import { cn } from '@/lib/utils';
import { Zap, Heart, Star, Sparkles, Calendar } from 'lucide-react';

interface MilestoneCardProps {
    milestone: Milestone;
}

const ICON_MAP: Record<string, any> = {
    Zap,
    Heart,
    Star,
    Sparkles
};

export const MilestoneCard: React.FC<MilestoneCardProps> = ({ milestone }) => {
    const Icon = ICON_MAP[milestone.icon || 'Heart'] || Heart;
    const dateStr = new Date(milestone.date).toLocaleDateString(undefined, {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
    });

    const isHighIntensity = milestone.intensity >= 4;

    return (
        <motion.div
            whileHover={{ y: -8 }}
            className={cn(
                "relative group p-8 rounded-[40px] transition-all duration-700 overflow-hidden",
                "glass-card border border-border/20",
                isHighIntensity ? "bg-accent-primary/10" : "bg-bg-secondary/40"
            )}
        >
            {/* Background Texture/Effect */}
            <div className="absolute top-0 right-0 p-12 opacity-5 scale-150 rotate-12 group-hover:rotate-45 transition-transform duration-1000">
                <Icon size={120} strokeWidth={1} />
            </div>

            <div className="relative z-10">
                <div className="flex items-center gap-3 mb-6">
                    <div className={cn(
                        "p-4 rounded-2xl shadow-xl",
                        isHighIntensity
                            ? "bg-accent-primary text-white shadow-accent-primary/20"
                            : "bg-surface text-accent-primary shadow-black/10"
                    )}>
                        <Icon size={24} strokeWidth={2.5} />
                    </div>
                    <div className="h-[1px] flex-1 bg-border/40" />
                    <div className="flex items-center gap-1.5 text-micro font-black tracking-widest opacity-40">
                        <Calendar size={12} />
                        {dateStr.toUpperCase()}
                    </div>
                </div>

                <h3 className="text-title scale-90 origin-left mb-3 group-hover:text-accent-primary transition-colors">
                    {milestone.title}
                </h3>
                <p className="text-body opacity-70 leading-relaxed mb-6 italic">
                    {milestone.description}
                </p>

                <div className="flex gap-1.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                        <div
                            key={i}
                            className={cn(
                                "h-1 w-6 rounded-full transition-all duration-700",
                                i < milestone.intensity
                                    ? "bg-accent-primary"
                                    : "bg-border/20"
                            )}
                            style={{
                                opacity: i < milestone.intensity ? 1 - (i * 0.1) : 0.3
                            }}
                        />
                    ))}
                </div>
            </div>

            {/* Intensity Glow */}
            {isHighIntensity && (
                <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-accent-primary/10 rounded-full blur-3xl opacity-50 pointer-events-none" />
            )}
        </motion.div>
    );
};
