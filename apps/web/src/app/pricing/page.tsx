import type { Metadata } from 'next';
import Link from 'next/link';
import { Heart, Check, ArrowLeft } from 'lucide-react';
import { pageSocial } from '@/lib/seo';

const TITLE = 'Zanmi Pricing: Free Spark Plan & Zanmi+ ($99/yr or $9.99/mo)';
const DESCRIPTION =
    'Start free on Spark with daily text messages and 5 free AI photos a month. Upgrade to Zanmi+ for $99/yr (~$8.25/mo, billed yearly) or $9.99/mo: unlimited voice calls, uncensored adult content, HD photos and haptic toy sync. Adults 25+.';

export const metadata: Metadata = {
    title: { absolute: TITLE },
    description: DESCRIPTION,
    alternates: { canonical: 'https://zanmi.app/pricing' },
    ...pageSocial({ title: 'Zanmi Pricing: Free & Zanmi+', description: DESCRIPTION, path: '/pricing' }),
};

// Checkout is login-protected; middleware sends signed-out visitors to
// /auth/login?mode=signup and returns them to this exact checkout URL afterwards.
const CHECKOUT_MONTHLY = '/checkout?pack=zanmi_plus&interval=monthly';
const CHECKOUT_ANNUAL = '/checkout?pack=zanmi_plus&interval=annual';

const FREE_FEATURES = [
    'Unlimited Daily Text Messages',
    '5 Free AI Photo Moments Every Month (Phases 1 & 2)',
    'Basic Memory & Relationship Journal',
    'No Credit Card Required to Start',
];

const PLUS_FEATURES = [
    'Real-Time 1080p AI Video Moments',
    'Unlimited Real-Time Voice Calls (WebRTC)',
    '100% Uncensored Adult Dialogue & Erotica',
    'HD 1024px High-Res Photo Generation',
    'Zero Cooldowns — Instant Photo Requests',
    'Deep Relationship Phases 3 & 4 (Soul Merging)',
    'Custom Companion Backstory & Selfie Uploads',
    'SillyTavern Character Card Importer',
    'Smart Toy & Haptic Hardware Sync (LELO, Lovense)',
    'Expanded Long-Term Memory (500 Facts per Companion)',
];

const FAQ = [
    {
        q: 'Is Zanmi free to use?',
        a: 'Yes. The Spark plan is free: daily text messages, 5 free AI photos every month for relationship phases 1 and 2, and a basic memory journal. No credit card is required to start.',
    },
    {
        q: 'What does Zanmi+ cost?',
        a: 'Zanmi+ is $99 per year (~$8.25/mo, billed yearly), which is 17% less than $9.99 per month ($119.88/year). Monthly billing stays available at $9.99 per month. It unlocks unlimited voice calls, 100% uncensored adult content, HD photos with no cooldowns, phases 3 & 4, backstory tools and haptic toy sync.',
    },
    {
        q: 'Who can use Zanmi?',
        a: 'Zanmi is strictly for adults aged 25 and older. Users must confirm their date of birth at onboarding. The platform contains mature themes and adult content.',
    },
    {
        q: 'How does hardware integration work?',
        a: 'Hardware sync is included in Zanmi+. It lets your companion interface with compatible devices from LELO, Lovense, Kiiroo, and We-Vibe in real time. You can disconnect at any time from the hardware settings panel.',
    },
];

function Feature({ children, inverted }: { children: React.ReactNode; inverted?: boolean }) {
    return (
        <li className="flex items-start gap-3 text-body opacity-90 leading-tight">
            <span className={`mt-1 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${inverted ? 'bg-white text-accent-primary' : 'bg-accent-primary/20 text-accent-primary'}`}>
                <Check size={9} strokeWidth={4} />
            </span>
            {children}
        </li>
    );
}

export default function PricingPage() {
    const faqLd = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    };

    return (
        <main className="relative bg-bg-primary text-text-primary min-h-screen overflow-x-hidden">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />

            <header className="px-4 sm:px-8 py-5 flex justify-between items-center border-b border-border/60">
                <Link href="/landing" className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-lg bg-accent-primary flex items-center justify-center shadow-lg shadow-accent-primary/30">
                        <Heart size={16} className="text-white fill-current" />
                    </span>
                    <span className="text-heading font-display tracking-tighter">Zanmi</span>
                </Link>
                <nav className="flex items-center gap-6 text-micro font-black uppercase tracking-widest text-text-muted">
                    <Link href="/landing" className="hidden sm:inline-flex items-center gap-2 hover:text-accent-primary transition-colors">
                        <ArrowLeft size={12} /> Home
                    </Link>
                    <Link href="/faq" className="hover:text-accent-primary transition-colors">FAQ</Link>
                    <a href="/auth/login" className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white hover:text-black transition-all">Sign In</a>
                </nav>
            </header>

            <section className="py-16 md:py-24 px-6 sm:px-12 lg:px-24">
                <div className="max-w-5xl mx-auto space-y-14">
                    <div className="text-center space-y-5">
                        <p className="px-4 py-2 rounded-full bg-accent-primary/10 text-accent-primary text-micro font-black uppercase tracking-[0.3em] border border-accent-primary/20 inline-block">
                            Simple Pricing
                        </p>
                        <h1 className="text-4xl sm:text-5xl lg:text-display leading-tight tracking-tighter font-display">
                            Zanmi Pricing
                        </h1>
                        <p className="text-text-secondary md:text-large max-w-2xl mx-auto">
                            Start on Spark for free. Scale as you connect with Zanmi+ for $99/yr (~$8.25/mo, billed yearly) or $9.99/mo.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* Spark */}
                        <div className="p-6 sm:p-10 rounded-[2rem] border bg-bg-secondary/40 border-border flex flex-col justify-between">
                            <div className="space-y-8">
                                <div>
                                    <p className="text-micro font-black uppercase tracking-[0.3em] mb-2 text-text-muted">100% Free Daily Access</p>
                                    <h2 className="font-display text-3xl">Spark</h2>
                                </div>
                                <p className="text-6xl font-display">Free</p>
                                <ul className="space-y-4">
                                    {FREE_FEATURES.map(f => <Feature key={f}>{f}</Feature>)}
                                </ul>
                            </div>
                            <a href="/auth/signup" className="mt-12 block w-full py-6 rounded-3xl font-black uppercase tracking-[0.3em] text-micro text-center bg-surface border border-border hover:bg-white hover:text-black transition-all">
                                Start Free Now
                            </a>
                        </div>

                        {/* Zanmi+ */}
                        <div className="p-6 sm:p-10 rounded-[2rem] border bg-accent-primary text-white border-accent-primary shadow-[0_40px_80px_rgba(196,98,106,0.25)] flex flex-col justify-between">
                            <div className="space-y-8">
                                <div>
                                    <p className="text-micro font-black uppercase tracking-[0.3em] mb-2 text-white/60">Unrestricted Love & Full Premium Access</p>
                                    <h2 className="font-display text-3xl">Zanmi+</h2>
                                </div>
                                <div className="space-y-2">
                                    <p className="flex items-baseline gap-2">
                                        <span className="text-6xl font-display">$99</span>
                                        <span className="text-2xl font-medium text-white/60">/yr</span>
                                    </p>
                                    <p className="text-sm py-1 px-2.5 rounded-lg w-fit bg-white/10 border border-white/20">
                                        <strong>~$8.25/mo, billed yearly</strong> — Save 17% ($20.88 vs $9.99/mo)
                                    </p>
                                </div>
                                <ul className="space-y-4">
                                    {PLUS_FEATURES.map(f => <Feature key={f} inverted>{f}</Feature>)}
                                </ul>
                            </div>
                            <div className="mt-12 space-y-3">
                                <a href={CHECKOUT_ANNUAL} className="block w-full py-6 rounded-3xl font-black uppercase tracking-[0.3em] text-micro text-center bg-white text-accent-primary hover:bg-white/90 transition-all">
                                    Get Zanmi+ Yearly · $99/yr
                                </a>
                                <a href={CHECKOUT_MONTHLY} className="block w-full py-4 rounded-3xl font-black uppercase tracking-[0.3em] text-micro text-center border border-white/40 text-white hover:bg-white/10 transition-all">
                                    Monthly · $9.99/mo
                                </a>
                            </div>
                        </div>
                    </div>

                    <p className="text-center text-sm text-text-muted">
                        Adults 25+ only. Cancel anytime. See our <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
                    </p>
                </div>
            </section>

            <section className="py-16 md:py-24 px-6 sm:px-12 lg:px-24 border-t border-border">
                <div className="max-w-3xl mx-auto space-y-10">
                    <h2 className="text-4xl md:text-5xl leading-tight tracking-tighter font-display text-center">Pricing Q&amp;A</h2>
                    <div className="divide-y divide-border">
                        {FAQ.map(f => (
                            <div key={f.q} className="py-6 space-y-2">
                                <h3 className="text-lg font-bold">{f.q}</h3>
                                <p className="text-text-secondary leading-relaxed">{f.a}</p>
                            </div>
                        ))}
                    </div>
                    <p className="text-center">
                        <Link href="/faq" className="text-accent-primary underline">More questions? Read the full FAQ</Link>
                    </p>
                </div>
            </section>
        </main>
    );
}


