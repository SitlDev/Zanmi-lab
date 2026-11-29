"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Heart, BookOpen, Star, Search, ArrowLeft, MoreHorizontal, Clock } from 'lucide-react';
import { useRelationshipStore, Memory } from '@/hooks/useRelationshipStore';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { Milestone } from '@zanmi/core/types';
import { cn } from '@/lib/utils';
import Link from 'next/link';

export default function ArchivePage() {
    const { memories, milestones, phaseId } = useRelationshipStore();
    const { data: onboardingData } = useOnboardingStore();
    const [filter, setFilter] = useState<'all' | 'memory' | 'milestone'>('all');
    const [searchQuery, setSearchQuery] = useState('');

    const allEvents = [
        ...memories.map(m => ({ ...m, type: 'memory' as const })),
        ...milestones.map(ms => ({ ...ms, type: 'milestone' as const })),
    ].sort((a, b) => {
        const dateA = new Date((a as any).timestamp || (a as any).date).getTime();
        const dateB = new Date((b as any).timestamp || (b as any).date).getTime();
        return dateB - dateA;
    });

    const filteredEvents = allEvents.filter(event => {
        const matchesFilter = filter === 'all' || event.type === filter;
        const matchesSearch = (event as any).topic?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (event as any).detail?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (event as any).title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (event as any).subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (event as any).content?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (event as any).body?.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesFilter && (searchQuery === '' || matchesSearch);
    });

    return (
        <div className="flex-1 overflow-y-auto bg-bg-primary p-8 md:p-12">
            <div className="max-w-5xl mx-auto space-y-16">
                {/* Header */}
                <header className="space-y-8">
                    <Link href="/app" className="inline-flex items-center gap-2 text-micro font-black text-text-muted hover:text-accent-primary transition-colors uppercase tracking-[0.3em]">
                        <ArrowLeft size={14} />
                        Back to Hub
                    </Link>
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
                        <div className="space-y-4">
                            <h1 className="text-display font-display leading-none">The Archive.</h1>
                            <p className="text-small text-text-secondary italic max-w-sm">
                                Every transmission, every shared pulse, preserved in the digital trace of your bond with {onboardingData.partnerName}.
                            </p>
                        </div>
                        <div className="flex items-center gap-8 text-micro font-black text-text-muted uppercase tracking-widest border-t md:border-t-0 md:border-l border-border/20 pt-8 md:pt-0 md:pl-8">
                            <div className="space-y-1">
                                <span className="block opacity-40">Events</span>
                                <span className="block text-text-primary text-small">{allEvents.length}</span>
                            </div>
                            <div className="space-y-1">
                                <span className="block opacity-40">Duration</span>
                                <span className="block text-text-primary text-small">Phase {phaseId}</span>
                            </div>
                        </div>
                    </div>
                </header>

                {/* Filters and Search */}
                <div className="flex flex-col md:flex-row gap-6 items-center justify-between">
                    <div className="flex items-center gap-2 p-1.5 bg-surface/50 border border-border/20 rounded-full">
                        {[
                            { id: 'all', label: 'All Trace', icon: Activity },
                            { id: 'memory', label: 'Memories', icon: BookOpen },
                            { id: 'milestone', label: 'Milestones', icon: Star },
                        ].map((btn) => (
                            <button
                                key={btn.id}
                                onClick={() => setFilter(btn.id as any)}
                                className={cn(
                                    "px-6 py-2 rounded-full text-micro font-black uppercase tracking-widest flex items-center gap-2 transition-all",
                                    filter === btn.id
                                        ? "bg-text-primary text-bg-primary shadow-lg"
                                        : "hover:bg-white/5 text-text-muted"
                                )}
                            >
                                {filter === btn.id && <btn.icon size={12} />}
                                {btn.label}
                            </button>
                        ))}
                    </div>
                    <div className="relative w-full md:w-80 group">
                        <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-accent-primary transition-colors" size={16} />
                        <input
                            type="text"
                            placeholder="SEARCH TRACE..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-14 pr-6 py-3.5 bg-surface/30 border border-border/10 rounded-full text-micro font-black uppercase tracking-widest focus:outline-none focus:border-accent-primary transition-all placeholder:text-text-muted/40"
                        />
                    </div>
                </div>

                {/* Timeline */}
                <div className="relative space-y-12 pb-24">
                    {/* Vertical Line */}
                    <div className="absolute left-[31px] top-4 bottom-4 w-px bg-gradient-to-b from-border/0 via-border/20 to-border/0 hidden md:block" />

                    <AnimatePresence mode="popLayout">
                        {filteredEvents.length > 0 ? (
                            filteredEvents.map((event, idx) => (
                                <motion.div
                                    key={(event as any).id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    transition={{ delay: idx * 0.05 }}
                                    className="relative flex flex-col md:flex-row gap-8 pl-16 md:pl-0"
                                >
                                    {/* Event Meta */}
                                    <div className="md:w-32 flex flex-col items-start md:items-end justify-start pt-8 space-y-1">
                                        <time className="text-[10px] font-black text-text-muted uppercase tracking-[0.2em]">
                                            {new Date((event as any).timestamp || (event as any).date).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                                        </time>
                                        <span className="text-micro text-accent-primary italic opacity-60">
                                            {new Date((event as any).timestamp || (event as any).date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>

                                    {/* Timeline Node */}
                                    <div className="absolute left-0 md:left-28 top-8 w-16 h-16 flex items-center justify-center">
                                        <div className={cn(
                                            "w-2 h-2 rounded-full ring-8 bg-current",
                                            event.type === 'memory' && "text-accent-primary ring-accent-primary/5",
                                            event.type === 'milestone' && "text-accent-secondary ring-accent-secondary/5",
                                        )} />
                                    </div>

                                    {/* Event Card */}
                                    <div className="flex-1">
                                        <div className="glass-card bg-bg-secondary/40 border border-border/10 p-8 rounded-[2rem] hover:bg-bg-secondary/60 transition-all group">
                                            <div className="flex items-start justify-between mb-4">
                                                <div className="space-y-1">
                                                    <span className={cn(
                                                        "text-[9px] font-black uppercase tracking-[0.3em]",
                                                        event.type === 'memory' && "text-accent-primary",
                                                        event.type === 'milestone' && "text-accent-secondary",
                                                    )}>
                                                        {event.type}
                                                    </span>
                                                    <h3 className="text-heading-small font-serif italic text-text-primary">
                                                        {(event as any).topic || (event as any).title || (event as any).subject}
                                                    </h3>
                                                </div>
                                                <div className="p-2 rounded-xl bg-surface/80 opacity-0 group-hover:opacity-100 transition-all cursor-pointer hover:bg-white/10">
                                                    <MoreHorizontal size={16} />
                                                </div>
                                            </div>
                                            <p className="text-small text-text-secondary leading-relaxed">
                                                {(event as any).detail || (event as any).content || (event as any).body}
                                            </p>

                                            {(event as any).isResonant && (
                                                <div className="mt-6 flex items-center gap-2 text-micro font-black text-accent-primary uppercase tracking-widest">
                                                    <Heart size={12} className="fill-accent-primary" /> Deep Sync Captured
                                                </div>
                                            )}

                                            {(event as any).tags && (
                                                <div className="mt-6 flex flex-wrap gap-2">
                                                    {(event as any).tags.map((tag: string) => (
                                                        <span key={tag} className="px-3 py-1 rounded-full bg-white/5 border border-border/10 text-[9px] font-black text-text-muted uppercase tracking-widest">
                                                            #{tag}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </motion.div>
                            ))
                        ) : (
                            <div className="flex flex-col items-center justify-center py-40 space-y-6 opacity-30">
                                <Clock size={48} strokeWidth={1} />
                                <p className="text-micro font-black uppercase tracking-[0.4em]">The trace is empty.</p>
                            </div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}

const Activity = (props: any) => (
    <svg
        {...props}
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
);
