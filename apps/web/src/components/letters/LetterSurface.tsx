import React from 'react';
import { cn } from '@/lib/utils';

interface LetterSurfaceProps {
    children: React.ReactNode;
    className?: string;
}

export const LetterSurface: React.FC<LetterSurfaceProps> = ({ children, className }) => {
    return (
        <div className={cn(
            "relative p-12 md:p-20 shadow-2xl transition-all",
            // These classes will map to the visual signatures in globals.css
            "bg-bg-elevated border border-border/10",
            "font-display leading-relaxed text-text-primary",
            "letter-texture", // Custom class for the paper texture
            className
        )}>
            {/* Subtle Ruled Lines (for Calm Light) */}
            <div className="absolute inset-0 opacity-[0.03] pointer-events-none overflow-hidden h-full w-full">
                {Array.from({ length: 40 }).map((_, i) => (
                    <div key={i} className="h-8 border-b border-text-primary w-full" />
                ))}
            </div>

            <div className="relative z-10">
                {children}
            </div>
        </div>
    );
};
