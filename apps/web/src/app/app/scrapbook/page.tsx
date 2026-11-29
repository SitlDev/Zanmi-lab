"use client";

import React from 'react';
import { ScrapbookView } from '@/components/relationship/ScrapbookView';
import { BookOpen } from 'lucide-react';

export default function ScrapbookPage() {
    return (
        <div className="flex-1 overflow-y-auto bg-bg-primary px-4 py-6 md:p-12">
            <div className="max-w-4xl mx-auto space-y-6 md:space-y-8">
                <div className="flex items-center gap-3 border-b border-border/20 pb-4">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                        <BookOpen size={20} />
                    </div>
                    <div>
                        <h1 className="text-xl md:text-2xl font-display font-bold">Scrapbook & Photo Album</h1>
                        <p className="text-xs text-text-muted">Saved photos, generated visual moments, and co-written diary entries</p>
                    </div>
                </div>

                <ScrapbookView />
            </div>
        </div>
    );
}
