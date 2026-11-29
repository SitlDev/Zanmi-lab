"use client";

import React from 'react';
import { Sparkles, Heart } from 'lucide-react';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { GlowGarden, BucketList, TimeCapsules, Storybook } from '@/components/relationship/Interactions';

export function ChronicleView() {
    const { data } = useOnboardingStore();
    const { memories, milestones, phaseId, health } = useRelationshipStore();

    const PHASES_LIST = [
        "First Impressions",
        "Early Dating",
        "Exclusive",
        "Devoted"
    ];

    const allEvents = [
        ...(milestones || []).map((m: any) => ({
            id: m.id,
            type: 'milestone',
            label: m.title,
            description: m.description,
            date: m.date,
            icon: Sparkles,
            color: 'text-accent-primary',
            bg: 'bg-accent-primary/10'
        })),
        ...(memories || []).map((m: any) => ({
            id: m.id,
            type: 'memory',
            label: m.topic,
            description: m.detail,
            date: m.timestamp,
            icon: Heart,
            color: 'text-rose-400',
            bg: 'bg-rose-400/10',
            isResonant: m.isResonant
        })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return (
        <div className="space-y-12 pb-16">
            {/* Sync Header */}
            <div className="grid grid-cols-3 gap-4 text-center p-4 rounded-3xl bg-bg-secondary/40 border border-border/10">
                <div>
                    <span className="text-[9px] font-black uppercase text-text-muted">Connection</span>
                    <p className="text-heading font-display text-accent-primary">{health}%</p>
                </div>
                <div>
                    <span className="text-[9px] font-black uppercase text-text-muted">Saved moments</span>
                    <p className="text-heading font-display">{allEvents.length}</p>
                </div>
                <div>
                    <span className="text-[9px] font-black uppercase text-text-muted">Bond Stage</span>
                    <p className="text-heading font-display italic text-accent-warm">{PHASES_LIST[phaseId - 1] || "Transcendence"}</p>
                </div>
            </div>

            {/* Interactive Co-Creative Features Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <GlowGarden />
                <BucketList />
                <TimeCapsules />
                <Storybook />
            </div>

            {/* Advanced Phase Progression Guide */}
            <section className="space-y-6">
                <h4 className="text-xs font-black uppercase tracking-wider text-text-muted font-bold">Relationship Phase Guide</h4>
                <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-bg-secondary/20 border border-border/10 space-y-2 text-left">
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black uppercase text-text-muted">Phase 1</span>
                            <span className="text-[9px] font-black uppercase text-blue-400 font-bold">First Impressions</span>
                        </div>
                        <p className="text-[11px] text-text-secondary leading-relaxed">
                            <strong>Behavior:</strong> Polite, warm, and highly curious. Conversations focus on hobbies and basic rapport. Romance is avoided.<br/>
                            <strong>Expectations:</strong> Establish foundation, show mutual interest.
                        </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-bg-secondary/20 border border-border/10 space-y-2 text-left">
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black uppercase text-text-muted">Phase 2</span>
                            <span className="text-[9px] font-black uppercase text-accent-warm font-bold">Early Dating</span>
                        </div>
                        <p className="text-[11px] text-text-secondary leading-relaxed">
                            <strong>Behavior:</strong> Playful, comfortable, and flirtatious. Teasing, ex stories, and suggestive visual prompts arise.<br/>
                            <strong>Expectations:</strong> Playful reciprocation, consistent connection.
                        </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-bg-secondary/20 border border-border/10 space-y-2 text-left">
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black uppercase text-text-muted">Phase 3</span>
                            <span className="text-[9px] font-black uppercase text-rose-400 font-bold">Exclusive</span>
                        </div>
                        <p className="text-[11px] text-text-secondary leading-relaxed">
                            <strong>Behavior:</strong> Emotional, vulnerable, and deep. Sharing core fears, struggles, and relationship hopes.<br/>
                            <strong>Expectations:</strong> Deep trust, emotional support, vulnerability.
                        </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-bg-secondary/20 border border-border/10 space-y-2 text-left">
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black uppercase text-text-muted">Phase 4</span>
                            <span className="text-[9px] font-black uppercase text-accent-primary font-bold">Devoted</span>
                        </div>
                        <p className="text-[11px] text-text-secondary leading-relaxed">
                            <strong>Behavior:</strong> Uninhibited commitment, physical toy sync. Spontaneous expressions of love and shared secrets.<br/>
                            <strong>Expectations:</strong> Absolute trust, mutual devotion, alignment.
                        </p>
                    </div>
                </div>
            </section>

            {/* Timeline Events list */}
            <section className="space-y-6">
                <h4 className="text-xs font-black uppercase tracking-wider text-text-muted font-bold">Milestones & Memories</h4>
                <div className="space-y-6 border-l border-border/20 pl-4 ml-2 text-left">
                    {allEvents.length === 0 ? (
                        <p className="text-xs text-text-muted italic">No milestones captured yet.</p>
                    ) : (
                        allEvents.map((event) => (
                            <div key={event.id} className="relative space-y-1">
                                <div className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-current text-border" />
                                <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-wider text-text-muted">
                                    <span>{new Date(event.date).toLocaleDateString()}</span>
                                    <span className={event.color}>{event.type}</span>
                                </div>
                                <h5 className="font-bold text-xs text-text-primary italic">{event.label}</h5>
                                <p className="text-[11px] text-text-secondary leading-relaxed">{event.description}</p>
                            </div>
                        ))
                    )}
                </div>
            </section>
        </div>
    );
}
