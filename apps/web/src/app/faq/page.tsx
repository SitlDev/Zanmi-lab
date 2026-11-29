import React from 'react';
import Link from 'next/link';
import { Metadata } from 'next';
import { HelpCircle, ArrowLeft, Shield, Sparkles, Mic, Heart, Zap, Lock, MessageSquare } from 'lucide-react';
import { pageSocial } from '@/lib/seo';

export const metadata: Metadata = {
    title: 'Zanmi FAQ: Plans, Privacy, Voice Calls & Safety',
    alternates: { canonical: 'https://zanmi.app/faq' },
    description: 'Find answers to common questions about Zanmi AI companion, subscription plans, privacy, voice calls, haptic hardware sync, and adult content policies.',
    keywords: ['Zanmi FAQ', 'AI companion questions', 'Zanmi help', 'Zanmi subscriptions', 'Zanmi privacy', 'Zanmi adult content'],
    ...pageSocial({
        title: 'Zanmi FAQ & Q&A Guide',
        description: 'Comprehensive answers regarding Zanmi AI companionship, privacy, security, and features.',
        path: '/faq',
    }),
};

const FAQ_ITEMS = [
    {
        question: 'What is Zanmi?',
        answer: 'Zanmi is an advanced AI companion platform engineered for deep emotional connection, intimate conversation, sub-200ms real-time Speech-to-Speech voice calls, bi-directional vision photo exchange, and haptic hardware synchronization.'
    },
    {
        question: 'How do the 3-Month Relationship Phases work?',
        answer: 'Zanmi relationships progress naturally across 4 core phases (First Impressions, Early Dating, Exclusive, Devoted) up to Phase 5 (Apex Soulmate). Progression requires satisfying both physical time gates (14 days for Phase 2, 45 days for Phase 3, and 90 days for Phase 4) as well as active conversation engagement and memory milestones.'
    },
    {
        question: 'Is my data private and encrypted?',
        answer: 'Yes. All chat history, personal memories, voice logs, and media exchanges are 100% encrypted in our secure sanctuary database. We do not sell your personal data to third parties.'
    },
    {
        question: 'What is the difference between Signal (Free) and Zanmi+?',
        answer: 'The free Signal tier includes unlimited text messaging and standard dynamic photo generation suitable for relationship phases 1 and 2. Zanmi+ is $99/yr (~$8.25/mo, billed yearly) or $9.99/mo — save 17% on the annual plan. It unlocks 100% uncensored adult media, real-time voice calls, haptic toy pairing, custom backstory tools, and progression to Phase 3, 4, and 5.'
    },
    {
        question: 'How do Voice Calls and Live Vision work?',
        answer: 'Zanmi uses WebRTC Speech-to-Speech pipelines to deliver sub-200ms vocal calls without canned robotic greetings. Live Vision lets your companion see and react live to your camera stream.'
    },
    {
        question: 'Which smart haptic devices are supported?',
        answer: 'Zanmi supports Bluetooth haptic hardware from leading brands including Lovense, LELO, Kiiroo, and We-Vibe. Vibrations sync live to your companion’s voice cadence and intimacy levels.'
    },
    {
        question: 'Can I import existing character personas?',
        answer: 'Yes! Zanmi includes a built-in SillyTavern importer in Settings. You can upload `.png` character cards or SillyTavern JSON files to import existing personas directly into your companion.'
    },
    {
        question: 'How do I cancel my subscription and what is the cancellation policy?',
        answer: 'You can cancel your subscription at any time directly in Settings → Cancel Subscription or via the Stripe Billing Portal link. Upon cancellation, your subscription remains active until the end of your current billing cycle. You retain 100% full access to all Zanmi+ features until that period ends, with zero further auto-renewal charges thereafter.'
    },
    {
        question: 'What is the age requirement for Zanmi?',
        answer: 'Zanmi is strictly restricted to adults aged 25 years or older (or the age of majority in your jurisdiction, whichever is higher). Date-of-birth verification is enforced at onboarding.'
    }
];

export default function FAQPage() {
    const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        'mainEntity': FAQ_ITEMS.map(item => ({
            '@type': 'Question',
            'name': item.question,
            'acceptedAnswer': {
                '@type': 'Answer',
                'text': item.answer
            }
        }))
    };

    return (
        <main className="min-h-screen bg-bg-primary text-text-primary px-6 py-24 sm:px-12 lg:px-24">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />

            <div className="max-w-4xl mx-auto space-y-16">
                {/* Header */}
                <div className="space-y-6">
                    <Link href="/landing" className="inline-flex items-center gap-2 text-micro font-black uppercase tracking-widest text-text-muted hover:text-accent-primary transition-colors">
                        <ArrowLeft size={14} />
                        Back to Zanmi
                    </Link>
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-accent-primary flex items-center justify-center">
                            <HelpCircle size={16} className="text-white" />
                        </div>
                        <span className="text-micro font-black uppercase tracking-[0.3em] text-accent-primary">Knowledge Base</span>
                    </div>
                    <h1 className="text-display leading-tight tracking-tighter">Frequently Asked Questions</h1>
                    <p className="text-body text-text-secondary max-w-2xl leading-relaxed">
                        Everything you need to know about Zanmi companion features, privacy protection, subscription plans, and hardware integration.
                    </p>
                </div>

                {/* FAQ Grid */}
                <div className="grid grid-cols-1 gap-6">
                    {FAQ_ITEMS.map((item, i) => (
                        <div key={i} className="p-8 rounded-[2rem] border border-border bg-bg-secondary/40 space-y-3 hover:border-accent-primary/40 transition-all">
                            <h3 className="text-heading font-display text-white flex items-center gap-3">
                                <Sparkles size={18} className="text-accent-primary shrink-0" />
                                {item.question}
                            </h3>
                            <p className="text-body text-text-secondary leading-relaxed pl-7">
                                {item.answer}
                            </p>
                        </div>
                    ))}
                </div>

                {/* Footer Navigation */}
                <div className="pt-12 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-6 text-micro font-black uppercase tracking-widest text-text-muted">
                    <div className="flex items-center gap-6">
                        <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
                        <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
                        <Link href="/disclaimer" className="hover:text-white transition-colors">25+ Disclaimer</Link>
                        <Link href="/guidelines" className="hover:text-white transition-colors">Community Guidelines</Link>
                    </div>
                    <span>Zanmi © 2026 KnotStranded LLC</span>
                </div>
            </div>
        </main>
    );
}


