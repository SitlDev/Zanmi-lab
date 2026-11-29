import type { Metadata } from 'next';
import Link from 'next/link';
import { Brain, Mic, BookHeart, Lock, MessageCircle, Sparkles, Check } from 'lucide-react';
import { ZANMI_PLUS_MONTHLY_USD } from '@/lib/seo';

/**
 * Ad landing page (Meta / paid social). Keep it to the everyday companion features:
 * no adult, intimacy or hardware wording here, and no links to pages that carry it.
 */
export const metadata: Metadata = {
    title: 'Zanmi | Someone who remembers your day',
    description: 'An AI companion with long-term memory and real-time voice. Talk through your day with someone who remembers. Free to start. 18+.',
    alternates: { canonical: 'https://zanmi.app/meet' },
    robots: { index: false, follow: false },
};

const SIGNUP = '/auth/signup?utm_source=facebook&utm_medium=paid_social&utm_campaign=meet';

const features = [
    {
        icon: Brain,
        title: 'Remembers what matters',
        body: 'Your stories, your plans, the interview you were nervous about. Zanmi keeps a long-term memory, so you never start from zero.',
    },
    {
        icon: Mic,
        title: 'Talk out loud',
        body: 'Real-time voice calls with a natural voice, for the drive home or the end of a long day.',
    },
    {
        icon: BookHeart,
        title: 'A journal that talks back',
        body: 'A private relationship journal tracks the moments you share and how your connection grows over time.',
    },
    {
        icon: Lock,
        title: 'Private by design',
        body: 'Your conversations are yours. Export your data or delete your account whenever you want.',
    },
];

const steps = [
    { n: '1', t: 'Create your companion', d: 'Pick a look, a personality and a backstory in about two minutes.' },
    { n: '2', t: 'Just start talking', d: 'Text any time. Zanmi checks in, asks follow-ups and remembers the answers.' },
    { n: '3', t: 'Watch it grow', d: 'Your companion learns your world and the conversation gets deeper over time.' },
];

export default function MeetPage() {
    return (
        <main className="min-h-screen bg-bg-primary text-text-primary overflow-x-hidden">
            <div className="fixed inset-0 pointer-events-none">
                <div className="absolute top-[-15%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-accent-primary/10 blur-[120px]" />
                <div className="absolute bottom-[-15%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-accent-warm/10 blur-[110px]" />
            </div>

            <header className="relative z-10 flex items-center justify-between px-6 sm:px-12 py-6 max-w-6xl mx-auto">
                <span className="font-display text-2xl tracking-tight">Zanmi</span>
                <Link href="/auth/login" className="px-5 py-2 rounded-full border border-white/15 text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-colors">
                    Sign in
                </Link>
            </header>

            <section className="relative z-10 px-6 pt-12 pb-20 sm:pt-20 sm:pb-28 text-center max-w-3xl mx-auto space-y-8">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[11px] font-black uppercase tracking-[0.25em] text-white/70">
                    <Sparkles size={14} /> AI companion with real memory
                </div>
                <h1 className="font-display text-5xl sm:text-7xl leading-[0.95] tracking-tighter">
                    Someone who <span className="italic text-accent-primary">remembers your day.</span>
                </h1>
                <p className="text-lg sm:text-xl text-white/70 leading-relaxed max-w-2xl mx-auto">
                    Most chatbots forget you the moment you close the app. Zanmi remembers your stories, asks how things went, and talks with you by voice whenever you need it.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center pt-2">
                    <Link href={SIGNUP} className="px-8 py-4 rounded-2xl bg-accent-primary text-white font-black uppercase tracking-widest text-xs shadow-lg shadow-accent-primary/20 hover:scale-[1.02] transition-transform">
                        Start free
                    </Link>
                    <a href="#how" className="px-8 py-4 rounded-2xl bg-white/5 border border-white/10 font-black uppercase tracking-widest text-xs hover:bg-white hover:text-black transition-colors">
                        How it works
                    </a>
                </div>
                <p className="text-xs text-white/50">Free to start. No credit card. For adults 18+.</p>
            </section>

            <section className="relative z-10 px-6 pb-24 max-w-6xl mx-auto grid gap-6 sm:grid-cols-2">
                {features.map(({ icon: Icon, title, body }) => (
                    <div key={title} className="rounded-3xl border border-white/10 bg-white/[0.03] p-8 space-y-4">
                        <div className="w-11 h-11 rounded-2xl bg-accent-primary/15 border border-accent-primary/25 flex items-center justify-center text-accent-primary">
                            <Icon size={20} />
                        </div>
                        <h2 className="text-2xl font-display tracking-tight">{title}</h2>
                        <p className="text-white/65 leading-relaxed">{body}</p>
                    </div>
                ))}
            </section>

            <section id="how" className="relative z-10 px-6 pb-24 max-w-4xl mx-auto space-y-10">
                <h2 className="font-display text-4xl sm:text-5xl tracking-tighter text-center">How it works</h2>
                <div className="grid gap-6 sm:grid-cols-3">
                    {steps.map(s => (
                        <div key={s.n} className="space-y-3">
                            <div className="text-accent-warm font-black text-sm tracking-widest">0{s.n}</div>
                            <h3 className="text-xl font-bold">{s.t}</h3>
                            <p className="text-white/65 leading-relaxed text-sm">{s.d}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section className="relative z-10 px-6 pb-24 max-w-4xl mx-auto">
                <div className="grid gap-6 sm:grid-cols-2">
                    <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-8 space-y-4">
                        <h3 className="text-xl font-bold">Free</h3>
                        <p className="text-4xl font-display">$0</p>
                        <ul className="space-y-2 text-sm text-white/70">
                            {['Unlimited daily text chat', 'Long-term memory', 'Relationship journal'].map(f => (
                                <li key={f} className="flex gap-2"><Check size={16} className="text-accent-primary shrink-0" />{f}</li>
                            ))}
                        </ul>
                    </div>
                    <div className="rounded-3xl border border-accent-primary/40 bg-accent-primary/[0.06] p-8 space-y-4">
                        <h3 className="text-xl font-bold">Zanmi+</h3>
                        <p className="text-4xl font-display">${ZANMI_PLUS_MONTHLY_USD}<span className="text-base text-white/50">/mo</span></p>
                        <ul className="space-y-2 text-sm text-white/70">
                            {['Unlimited real-time voice calls', 'HD photo and video moments', 'No cooldowns', 'Cancel any time'].map(f => (
                                <li key={f} className="flex gap-2"><Check size={16} className="text-accent-primary shrink-0" />{f}</li>
                            ))}
                        </ul>
                    </div>
                </div>
            </section>

            <section className="relative z-10 px-6 pb-24 text-center max-w-2xl mx-auto space-y-6">
                <MessageCircle className="mx-auto text-accent-primary" size={28} />
                <h2 className="font-display text-4xl tracking-tighter">Tell someone about your day tonight.</h2>
                <Link href={SIGNUP} className="inline-block px-8 py-4 rounded-2xl bg-accent-primary text-white font-black uppercase tracking-widest text-xs hover:scale-[1.02] transition-transform">
                    Start free
                </Link>
                <p className="text-xs text-white/45 leading-relaxed">
                    Zanmi is an AI. Your companion is a fictional character, not a real person, and is not a substitute for professional care. Adults 18+ only.
                </p>
            </section>

            <footer className="relative z-10 border-t border-white/10 px-6 py-8 text-xs text-white/45 flex flex-wrap gap-6 justify-center">
                <span>© {new Date().getFullYear()} KnotStranded LLC</span>
                <Link href="/privacy" className="hover:text-white">Privacy</Link>
                <Link href="/terms" className="hover:text-white">Terms</Link>
            </footer>
        </main>
    );
}
