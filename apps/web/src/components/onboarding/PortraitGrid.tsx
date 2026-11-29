"use client";

import React, { useMemo } from 'react';
import { getOnboardingAvatars, Portrait as PortraitType } from '@zanmi/core/types/portrait';
import { Portrait } from '../portraits/Portrait';
import { cn } from '@/lib/utils';

interface PortraitGridProps {
    gender: 'f' | 'm' | 'nb';
    age: number;
    onGenderChange: (g: 'f' | 'm' | 'nb') => void;
    selectedId?: string;
    onSelect: (portrait: PortraitType) => void;
}

export const PortraitGrid: React.FC<PortraitGridProps> = ({ gender, age, onGenderChange, selectedId, onSelect }) => {
    const portraits = useMemo(() => {
        // Onboarding only offers avatars anchored at 25+ (18-19 and 20s groups are hidden).
        return getOnboardingAvatars(gender, age);
    }, [gender, age]);

    return (
        <div className="space-y-6 sm:space-y-10 animate-in">
            {/* Gender toggle — compact on mobile to avoid horizontal overflow */}
            <div className="flex justify-center p-1 sm:p-1.5 rounded-full bg-bg-secondary border border-border/40 w-fit mx-auto shadow-inner backdrop-blur-xl">
                <button
                    onClick={() => onGenderChange('f')}
                    className={cn(
                        "px-4 sm:px-8 py-2 sm:py-3 rounded-full text-xs sm:text-small font-bold transition-all duration-500",
                        gender === 'f' ? "bg-accent-primary text-white shadow-lg" : "text-text-secondary hover:text-text-primary"
                    )}
                >
                    Female
                </button>
                <button
                    onClick={() => onGenderChange('m')}
                    className={cn(
                        "px-4 sm:px-8 py-2 sm:py-3 rounded-full text-xs sm:text-small font-bold transition-all duration-500",
                        gender === 'm' ? "bg-accent-primary text-white shadow-lg" : "text-text-secondary hover:text-text-primary"
                    )}
                >
                    Male
                </button>
                <button
                    onClick={() => onGenderChange('nb')}
                    className={cn(
                        "px-4 sm:px-8 py-2 sm:py-3 rounded-full text-xs sm:text-small font-bold transition-all duration-500",
                        gender === 'nb' ? "bg-accent-primary text-white shadow-lg" : "text-text-secondary hover:text-text-primary"
                    )}
                >
                    Non-Binary
                </button>
            </div>

            {/* 3 cols on mobile keeps portrait height sane; 5 on desktop */}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 sm:gap-6 max-w-4xl mx-auto">
                {portraits.map((p) => (
                    <button
                        key={p.id}
                        onClick={() => onSelect(p)}
                        className={cn(
                            "group relative aspect-square rounded-[2rem] border-2 transition-all duration-500 ease-out overflow-hidden glass-button",
                            selectedId === p.id
                                ? "border-accent-primary bg-accent-primary/10 shadow-[0_15px_30px_rgba(196,98,106,0.2)] scale-[1.05] ring-4 ring-accent-primary/10"
                                : "border-border/30 bg-bg-secondary hover:border-accent-primary/40 hover:scale-[1.02]"
                        )}
                    >
                        <Portrait portrait={p} className="w-full h-full scale-110 group-hover:scale-125 transition-transform duration-700" />

                        {/* Selection Halo */}
                        {selectedId === p.id && (
                            <div className="absolute inset-0 bg-gradient-to-t from-accent-primary/30 to-transparent flex items-end justify-center pb-4">
                                <span className="w-2 h-2 rounded-full bg-white shadow-[0_0_10px_#fff]" />
                            </div>
                        )}
                    </button>
                ))}
            </div>
        </div>
    );
};
