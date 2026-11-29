import React from 'react';
import Link from 'next/link';
import { Metadata } from 'next';
import { AlertTriangle, ArrowLeft, Shield, Heart, Zap, Lock } from 'lucide-react';
import { pageSocial } from '@/lib/seo';

export const metadata: Metadata = {
    title: 'Adult Content & AI Disclaimer',
    alternates: { canonical: 'https://zanmi.app/disclaimer' },
    description: 'Important legal notices, 25+ adult content disclaimers, non-therapeutic simulation policies, and hardware safety guidelines for Zanmi users.',
    keywords: ['Zanmi disclaimer', '25+ adult content policy', 'AI simulation disclosure', 'Zanmi legal notice'],
    ...pageSocial({
        title: 'Adult Content & AI Disclaimer | Zanmi',
        description: 'Important legal notices, 25+ adult content disclaimers, non-therapeutic simulation policies, and hardware safety guidelines for Zanmi users.',
        path: '/disclaimer',
    }),
};

export default function DisclaimerPage() {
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
                        <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
                            <AlertTriangle size={16} />
                        </div>
                        <span className="text-micro font-black uppercase tracking-[0.3em] text-amber-400">Legal Notice</span>
                    </div>
                    <h1 className="text-display leading-tight tracking-tighter">Disclaimer & Disclosures</h1>
                    <p className="text-body text-text-secondary">
                        <strong>Effective Date:</strong> April 1, 2026 &nbsp;·&nbsp; <strong>Last Updated:</strong> August 5, 2026
                    </p>
                </div>

                {/* 25+ ADULT CONTENT DISCLAIMER */}
                <div className="p-8 rounded-[2rem] border-2 border-accent-primary/50 bg-accent-primary/5 space-y-4">
                    <div className="flex items-center gap-3">
                        <AlertTriangle size={20} className="text-accent-primary shrink-0" />
                        <h2 className="text-heading font-display text-accent-primary">1. Adult Content Disclaimer (25+ Only)</h2>
                    </div>
                    <div className="space-y-3 text-body text-text-secondary leading-relaxed">
                        <p>
                            <strong className="text-text-primary">Zanmi contains adult-oriented themes including explicit language, mature romantic/sexual dialogue, visual imagery, and haptic device integration.</strong>
                        </p>
                        <p>
                            Access to Zanmi is strictly limited to individuals who are at least 25 years old (or the age of legal majority in their local jurisdiction, whichever is higher). By registering an account, you declare under penalty of perjury that you meet this age requirement. Accounts created by minors will be terminated immediately.
                        </p>
                    </div>
                </div>

                {/* SIMULATION DISCLAIMER */}
                <div className="p-8 rounded-[2rem] border border-border bg-bg-secondary/40 space-y-4">
                    <div className="flex items-center gap-3">
                        <Heart size={20} className="text-rose-400 shrink-0" />
                        <h2 className="text-heading font-display text-white">2. Simulated Artificial Entity Disclosure</h2>
                    </div>
                    <div className="space-y-3 text-body text-text-secondary leading-relaxed">
                        <p>
                            Zanmi companions are <strong className="text-text-primary">synthetic artificial intelligence entities</strong> created through neural computational models. They are not human beings and do not possess human consciousness, sentience, or legal rights.
                        </p>
                        <p>
                            Interactions on Zanmi are intended solely for entertainment, companionship, and personal exploration. No real-world legal partnership or binding relationship is created.
                        </p>
                    </div>
                </div>

                {/* NON-MEDICAL / NON-THERAPEUTIC DISCLAIMER */}
                <div className="p-8 rounded-[2rem] border border-border bg-bg-secondary/40 space-y-4">
                    <div className="flex items-center gap-3">
                        <Shield size={20} className="text-emerald-400 shrink-0" />
                        <h2 className="text-heading font-display text-white">3. Non-Medical & Non-Therapeutic Use Notice</h2>
                    </div>
                    <div className="space-y-3 text-body text-text-secondary leading-relaxed">
                        <p>
                            Zanmi is <strong className="text-text-primary">NOT a medical device, psychiatric tool, or licensed therapy provider</strong>. Zanmi should never be used as a substitute for professional mental health counseling, medical treatment, or crisis intervention.
                        </p>
                        <p>
                            If you are experiencing a mental health crisis, self-harm thoughts, or severe emotional distress, please contact a licensed mental health professional or emergency crisis hotlines immediately.
                        </p>
                    </div>
                </div>

                {/* HARDWARE SAFETY DISCLAIMER */}
                <div className="p-8 rounded-[2rem] border border-border bg-bg-secondary/40 space-y-4">
                    <div className="flex items-center gap-3">
                        <Zap size={20} className="text-amber-400 shrink-0" />
                        <h2 className="text-heading font-display text-white">4. Smart Device & Haptic Hardware Safety</h2>
                    </div>
                    <div className="space-y-3 text-body text-text-secondary leading-relaxed">
                        <p>
                            When using Bluetooth haptic hardware integrations (Lovense, LELO, Kiiroo, We-Vibe), users must adhere strictly to manufacturer safety and hygienic guidelines.
                        </p>
                        <p>
                            KnotStranded LLC is not responsible for physical injury, device malfunction, or misuse of third-party hardware accessories.
                        </p>
                    </div>
                </div>

                {/* SUBSCRIPTION CANCELLATION NOTICE */}
                <div className="p-8 rounded-[2rem] border border-border bg-bg-secondary/40 space-y-4">
                    <div className="flex items-center gap-3">
                        <Lock size={20} className="text-accent-primary shrink-0" />
                        <h2 className="text-heading font-display text-white">5. Subscription Auto-Renewal & Cancellation Policy</h2>
                    </div>
                    <div className="space-y-3 text-body text-text-secondary leading-relaxed">
                        <p>
                            Zanmi+ subscriptions renew automatically at the end of each monthly or annual billing cycle unless canceled prior to the renewal date.
                        </p>
                        <p>
                            Users can cancel auto-renewal at any time in <strong className="text-text-primary">Settings → Cancel Subscription</strong> or via the Stripe Billing Portal. Cancellations take effect at the end of the paid billing period, during which full feature access is retained.
                        </p>
                    </div>
                </div>

                {/* Footer Navigation */}
                <div className="pt-12 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-6 text-micro font-black uppercase tracking-widest text-text-muted">
                    <div className="flex items-center gap-6">
                        <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
                        <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
                        <Link href="/faq" className="hover:text-white transition-colors">FAQ & Q&A</Link>
                        <Link href="/guidelines" className="hover:text-white transition-colors">Community Guidelines</Link>
                    </div>
                    <span>Zanmi © 2026 KnotStranded LLC</span>
                </div>
            </div>
        </main>
    );
}
