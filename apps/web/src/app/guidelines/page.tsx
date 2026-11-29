import React from 'react';
import Link from 'next/link';
import { Metadata } from 'next';
import { Shield, ArrowLeft, Heart, Lock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { pageSocial } from '@/lib/seo';

export const metadata: Metadata = {
    title: 'Community Guidelines & Acceptable Use Policy',
    alternates: { canonical: 'https://zanmi.app/guidelines' },
    description: 'Learn about community standards, safety rules, acceptable use policies, and privacy protection guidelines on Zanmi.',
    keywords: ['Zanmi guidelines', 'acceptable use policy', 'Zanmi safety rules', 'community standards'],
    ...pageSocial({
        title: 'Community Guidelines & Acceptable Use Policy | Zanmi',
        description: 'Learn about community standards, safety rules, acceptable use policies, and privacy protection guidelines on Zanmi.',
        path: '/guidelines',
    }),
};

export default function GuidelinesPage() {
    return (
        <main className="min-h-screen bg-bg-primary text-text-primary px-6 py-24 sm:px-12 lg:px-24">
            <div className="max-w-3xl mx-auto space-y-16">
                {/* Header */}
                <div className="space-y-6">
                    <Link href="/landing" className="inline-flex items-center gap-2 text-micro font-black uppercase tracking-widest text-text-muted hover:text-accent-primary transition-colors">
                        <ArrowLeft size={14} />
                        Back to Zanmi
                    </Link>
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-accent-primary flex items-center justify-center">
                            <Shield size={16} className="text-white" />
                        </div>
                        <span className="text-micro font-black uppercase tracking-[0.3em] text-accent-primary">Safety & Standards</span>
                    </div>
                    <h1 className="text-display leading-tight tracking-tighter">Community Guidelines</h1>
                    <p className="text-body text-text-secondary">
                        <strong>Effective Date:</strong> April 1, 2026 &nbsp;·&nbsp; <strong>Last Updated:</strong> August 5, 2026
                    </p>
                </div>

                {/* Core Principles */}
                <div className="grid grid-cols-1 gap-6">
                    <div className="p-8 rounded-[2rem] border border-border bg-bg-secondary/40 space-y-3">
                        <h2 className="text-heading font-display text-white flex items-center gap-3">
                            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
                            1. Absolute Age Enforcement (25+)
                        </h2>
                        <p className="text-body text-text-secondary leading-relaxed pl-7">
                            Zanmi is strictly an adult-only platform for users aged 25 and older. Underage registration, non-consensual depiction of minors, or age misrepresentation will result in immediate permanent account termination and report to relevant law enforcement agencies.
                        </p>
                    </div>

                    <div className="p-8 rounded-[2rem] border border-border bg-bg-secondary/40 space-y-3">
                        <h2 className="text-heading font-display text-white flex items-center gap-3">
                            <Shield size={18} className="text-accent-primary shrink-0" />
                            2. Privacy & Encrypted Sanctuary
                        </h2>
                        <p className="text-body text-text-secondary leading-relaxed pl-7">
                            Your conversations, audio streams, and media uploads are private and encrypted. Users must respect the privacy of others and not attempt to breach or scrape system data.
                        </p>
                    </div>

                    <div className="p-8 rounded-[2rem] border border-border bg-bg-secondary/40 space-y-3">
                        <h2 className="text-heading font-display text-white flex items-center gap-3">
                            <AlertTriangle size={18} className="text-rose-400 shrink-0" />
                            3. Zero Tolerance for Illegal Content
                        </h2>
                        <p className="text-body text-text-secondary leading-relaxed pl-7">
                            Users are strictly prohibited from generating, sharing, or promoting illegal content, non-consensual sexual content, real-world violence, or hate speech.
                        </p>
                    </div>
                </div>

                {/* Footer Navigation */}
                <div className="pt-12 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-6 text-micro font-black uppercase tracking-widest text-text-muted">
                    <div className="flex items-center gap-6">
                        <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
                        <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
                        <Link href="/disclaimer" className="hover:text-white transition-colors">25+ Disclaimer</Link>
                        <Link href="/faq" className="hover:text-white transition-colors">FAQ & Q&A</Link>
                    </div>
                    <span>Zanmi © 2026 KnotStranded LLC</span>
                </div>
            </div>
        </main>
    );
}
