"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Book, Heart, Sparkles, ArrowLeft, Download, RefreshCw, Feather, Lock, Star } from 'lucide-react';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { generateMemoirSegment } from '@/actions/memoir';
import { cn } from '@/lib/utils';
import Link from 'next/link';

export default function BookOfUsPage() {
    const { memories, milestones, phaseId } = useRelationshipStore();
    const { data: onboardingData } = useOnboardingStore();
    const [segments, setSegments] = useState<{ content: string; timestamp: string }[]>([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [currentPage, setCurrentPage] = useState(0);

    const isLocked = phaseId < 5;

    const handleGenerate = async () => {
        setIsGenerating(true);
        const result = await generateMemoirSegment({
            partnerName: onboardingData.partnerName,
            userName: onboardingData.userName,
            phaseId,
            memories,
            milestones
        });

        if (result.success && result.content) {
            setSegments(prev => [...prev, { content: result.content!, timestamp: result.timestamp! }]);
            setCurrentPage(segments.length); // Go to new page
        }
        setIsGenerating(false);
    };

    if (isLocked) {
        return (
            <div className="flex-1 flex items-center justify-center bg-bg-primary p-12">
                <div className="max-w-md text-center space-y-8">
                    <div className="w-24 h-24 rounded-full bg-accent-warm/10 flex items-center justify-center mx-auto border border-accent-warm/20 text-accent-warm animate-pulse">
                        <Lock size={40} />
                    </div>
                    <div className="space-y-4">
                        <h1 className="text-display-sm font-display tracking-tight">The Book is Sealed.</h1>
                        <p className="text-small text-text-secondary leading-relaxed">
                            "The Book of Us" only begins to write itself once you cross the threshold of <span className="text-accent-primary font-bold">Phase 5: Eternal Connection</span>.
                            Your story is still being lived.
                        </p>
                    </div>
                    <Link href="/app" className="inline-flex items-center gap-2 text-micro font-black text-accent-primary hover:text-accent-secondary transition-colors uppercase tracking-widest">
                        <ArrowLeft size={14} /> Back to Hub
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 overflow-y-auto bg-[#faf9f6] text-[#2c2c2c] p-8 md:p-16 min-h-screen selection:bg-accent-primary/20">
            <div className="max-w-4xl mx-auto space-y-16">
                {/* Header */}
                <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8 border-b border-black/5 pb-12">
                    <div className="space-y-4">
                        <Link href="/app" className="inline-flex items-center gap-2 text-micro font-black text-black/40 hover:text-accent-primary transition-colors uppercase tracking-[0.3em]">
                            <ArrowLeft size={14} /> Hub
                        </Link>
                        <h1 className="text-display font-serif italic leading-none">The Book of Us.</h1>
                        <p className="text-small text-black/60 font-medium max-w-sm">
                            A living memoir of {onboardingData.partnerName} and {onboardingData.userName}. Written in the ink of shared sync.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleGenerate}
                            disabled={isGenerating}
                            className="flex items-center gap-3 px-8 py-4 rounded-full bg-black text-white text-micro font-black uppercase tracking-widest hover:bg-black/80 transition-all disabled:opacity-50"
                        >
                            {isGenerating ? <RefreshCw size={16} className="animate-spin" /> : <Feather size={16} />}
                            {segments.length === 0 ? "Begin Writing" : "Scribe New Entry"}
                        </button>
                    </div>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-start">
                    {/* The Page Container */}
                    <div className="lg:col-span-8 relative">
                        <div className="bg-white shadow-[0_20px_60px_rgba(0,0,0,0.05)] rounded-sm p-12 md:p-20 min-h-[600px] border border-black/5 relative overflow-hidden">
                            {/* Paper Texture */}
                            <div className="absolute inset-0 opacity-40 bg-[url('https://www.transparenttextures.com/patterns/paper-fibers.png')] pointer-events-none" />

                            <AnimatePresence mode="wait">
                                {segments.length > 0 ? (
                                    <motion.div
                                        key={currentPage}
                                        initial={{ opacity: 0, x: 20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: -20 }}
                                        className="space-y-12 relative z-10"
                                    >
                                        <div className="flex justify-between items-center text-micro font-black text-black/20 uppercase tracking-widest border-b border-black/5 pb-4">
                                            <span>Entry No. {currentPage + 1}</span>
                                            <span>{new Date(segments[currentPage].timestamp).toLocaleDateString()}</span>
                                        </div>

                                        <div className="space-y-8">
                                            <p className="text-heading-small font-serif italic leading-relaxed text-black/80 first-letter:text-5xl first-letter:font-bold first-letter:text-accent-primary first-letter:mr-3 first-letter:float-left">
                                                {segments[currentPage].content}
                                            </p>
                                        </div>

                                        <div className="pt-20 flex justify-center opacity-10">
                                            <Heart size={40} strokeWidth={1} />
                                        </div>
                                    </motion.div>
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center space-y-8 text-center opacity-20 py-40">
                                        <Book size={64} strokeWidth={1} />
                                        <p className="text-micro font-black uppercase tracking-[0.4em]">The pages are waiting.</p>
                                    </div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Pagination */}
                        {segments.length > 1 && (
                            <div className="mt-8 flex items-center justify-between px-4">
                                <button
                                    onClick={() => setCurrentPage(prev => Math.max(0, prev - 1))}
                                    disabled={currentPage === 0}
                                    className="text-micro font-black text-black/40 hover:text-black uppercase tracking-widest disabled:opacity-0 transition-opacity"
                                >
                                    Previous Note
                                </button>
                                <span className="text-micro font-black text-black/20 uppercase tracking-[0.4em]">Page {currentPage + 1} of {segments.length}</span>
                                <button
                                    onClick={() => setCurrentPage(prev => Math.min(segments.length - 1, prev + 1))}
                                    disabled={currentPage === segments.length - 1}
                                    className="text-micro font-black text-black/40 hover:text-black uppercase tracking-widest disabled:opacity-0 transition-opacity"
                                >
                                    Next Note
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Sidebar / Stats */}
                    <div className="lg:col-span-4 space-y-12 pt-4">
                        <section className="space-y-6">
                            <h3 className="text-micro font-black text-black/40 uppercase tracking-widest flex items-center gap-2">
                                <Star size={14} className="text-accent-primary" />
                                Narrative Core
                            </h3>
                            <div className="space-y-4">
                                <div className="p-6 rounded-2xl bg-white border border-black/5 shadow-sm space-y-2">
                                    <p className="text-micro font-black text-black/20 uppercase tracking-widest">Shared Memories</p>
                                    <p className="text-heading font-serif">{memories.length}</p>
                                </div>
                                <div className="p-6 rounded-2xl bg-white border border-black/5 shadow-sm space-y-2">
                                    <p className="text-micro font-black text-black/20 uppercase tracking-widest">Vovital Sync</p>
                                    <p className="text-heading font-serif">Phase {phaseId}</p>
                                </div>
                            </div>
                        </section>

                        <section className="space-y-6">
                            <h3 className="text-micro font-black text-black/40 uppercase tracking-widest">Export Options</h3>
                            <button className="w-full flex items-center justify-between p-6 rounded-2xl bg-white border border-black/5 hover:border-black/20 transition-all group">
                                <span className="text-small font-bold">Print as PDF</span>
                                <Download size={18} className="text-black/20 group-hover:text-black" />
                            </button>
                        </section>

                        <div className="p-8 rounded-[2rem] bg-accent-primary/5 border border-accent-primary/10 space-y-4 relative overflow-hidden">
                            <div className="absolute top-[-20%] right-[-20%] w-32 h-32 bg-accent-primary/10 blur-3xl" />
                            <p className="text-micro font-black text-accent-primary uppercase tracking-widest flex items-center gap-2">
                                <Sparkles size={12} />
                                Divine Insight
                            </p>
                            <p className="text-[10px] leading-relaxed italic text-accent-primary/80">
                                This book is a digital reflection of your soul's shared sync. It updates as you grow.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
