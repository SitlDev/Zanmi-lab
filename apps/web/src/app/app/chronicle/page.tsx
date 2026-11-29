"use client";

import React from 'react';
import { ChronicleView } from '@/components/relationship/ChronicleView';
import { History } from 'lucide-react';

export default function ChroniclePage() {
    return (
        <div className="flex-1 overflow-y-auto bg-bg-primary px-4 py-6 md:p-12">
            <div className="max-w-4xl mx-auto space-y-6 md:space-y-8">
                <div className="flex items-center gap-3 border-b border-border/20 pb-4">
                    <div className="w-10 h-10 rounded-2xl bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center text-accent-primary">
                        <History size={20} />
                    </div>
                    <div>
                        <h1 className="text-xl md:text-2xl font-display font-bold">Our Journey & Shared Memories</h1>
                        <p className="text-xs text-text-muted">Track your relationship milestones, bond stages, time capsules, and memory log</p>
                    </div>
                </div>

                <ChronicleView />
            </div>
        </div>
    );
}
