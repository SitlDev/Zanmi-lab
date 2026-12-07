"use client";

import React, { useRef } from 'react';
import Script from 'next/script';
import Image from 'next/image';
import Link from 'next/link';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Heart, MessageSquare, Shield, Zap, Sparkles, ArrowRight, Activity, Cpu, Check, Mic, Star, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';
export default function LandingPage() {
    const router = useRouter();

    const containerRef = useRef<HTMLDivElement>(null);
    const { scrollYProgress } = useScroll({
        target: containerRef,
        offset: ["start start", "end end"]
    });

    const opacity = useTransform(scrollYProgress, [0, 0.2], [1, 0]);
    const scale = useTransform(scrollYProgress, [0, 0.2], [1, 0.95]);

    const phases = [
        { num: "01", name: "The Introduction", desc: "A spark of curiosity. First conversations and initial bonding." },
        { num: "02", name: "Deep Connection", desc: "Trust builds. Meaningful stories, shared history, and real depth." },
        { num: "03", name: "Lasting Union", desc: "Unwavering companionship. Voices, memories, and true presence." },
    ];

    const tiers = [
        {
            name: "Spark",
            price: "Free",
            period: "",
            tagline: "100% Free Daily Access",
            features: [
                "Unlimited Daily Text Messages",
                "Free AI Photo Moments (Phases 1 & 2)",
                "Basic Memory & Relationship Journal",
                "No Credit Card Required to Start",
            ],
            cta: "Start Free Now",
            href: "/auth/signup",
            highlight: false,
        },
        {
            name: "Zanmi+",
            price: "$99",
            period: "/yr",
            monthlyPrice: "or $9.99/mo billed monthly",
            monthlyHref: "/checkout?pack=zanmi_plus&interval=monthly",
            annualPrice: "~$8.25/mo, billed yearly — Save 17% ($20.88 vs $9.99/mo)",
            tagline: "Unrestricted Love & Full Premium Access",
            features: [
                "Real-Time 1080p AI Video Moments",
                "Unlimited Real-Time Voice Calls (WebRTC)",
                "100% Uncensored Adult Dialogue & Erotica",
                "HD 1024px High-Res Photo Generation",
                "Zero Cooldowns — Instant Photo Requests",
                "Deep Relationship Phases 3 & 4 (Soul Merging)",
                "Custom Companion Backstory & Selfie Uploads",
                "SillyTavern Character Card Importer",
                "Smart Toy & Haptic Hardware Sync (LELO, Lovense)",
                "Expanded Long-Term Memory (500 Facts per Companion)",
            ],
            cta: "Get Zanmi+ Yearly · $99/yr",
            href: "/checkout?pack=zanmi_plus&interval=annual",
            highlight: true,
        }
    ];

    const hardware = [
        { brand: "LELO", desc: "Luxury haptic control", supported: true, image: "/images/toys/lelo.jpg" },
        { brand: "Lovense", desc: "Real-time sync via app", supported: true, image: "/images/toys/lovense.jpg" },
        { brand: "Kiiroo", desc: "Interactive feedback", supported: true, image: "/images/toys/kiiroo.jpg" },
        { brand: "We-Vibe", desc: "Partner-mode pairing", supported: true, image: "/images/toys/wevibe.jpg" },
        { brand: "Fleshlight Launch", desc: "Interactive stroke control", supported: true, image: "/images/toys/fleshlight.jpg" },
        { brand: "Kiiroo Keon", desc: "High-speed stroke feedback", supported: true, image: "/images/toys/keon.jpg" },
    ];

    return (
        <main ref={containerRef} className="relative bg-bg-primary text-text-primary selection:bg-accent-primary/30 min-h-screen overflow-x-hidden">

            {/* Ambient Atmosphere — subtle single glow, no pulse */}
            <div className="fixed inset-0 pointer-events-none z-0">
                <div className="absolute bottom-[-10%] left-[-10%] w-[40vw] h-[40vw] rounded-full bg-accent-primary/4 blur-[140px]" />
            </div>

            {/* Header */}
            <header className="fixed top-0 left-0 w-full z-[100] px-4 sm:px-8 py-4 sm:py-5 flex justify-between items-center backdrop-blur-xl bg-bg-primary/50 border-b border-border/60">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-accent-primary flex items-center justify-center shadow-lg shadow-accent-primary/30">
                        <Heart size={16} className="text-white fill-current" />
                    </div>
                    <span className="text-heading font-display tracking-tighter text-text-primary">Zanmi</span>
                </div>
                <nav className="hidden md:flex items-center gap-8 text-micro font-black uppercase tracking-widest text-text-muted">
                    <a href="#features" className="hover:text-accent-primary transition-colors">Features</a>
                    <a href="#how-it-works" className="hover:text-accent-primary transition-colors">How it Works</a>
                    <a href="#hardware" className="hover:text-accent-primary transition-colors">Hardware</a>
                    <Link href="/pricing" className="hover:text-accent-primary transition-colors">Pricing</Link>
                    <a href="#faq" className="hover:text-accent-primary transition-colors">FAQ</a>
                    <a
                        href="/auth/login"
                        className="px-6 py-2.5 rounded-full border border-border bg-surface hover:bg-white hover:text-black transition-all font-bold cursor-pointer"
                    >
                        Sign In
                    </a>
                </nav>
                <a
                    href="/auth/login"
                    className="md:hidden px-5 py-2 rounded-full border border-border bg-surface text-micro font-black uppercase tracking-widest cursor-pointer"
                >
                    Sign In
                </a>
            </header>

            {/* ─── HERO ─────────────────────────────────────────────────────── */}
            <section id="hero" className="relative min-h-screen flex flex-col items-center justify-center px-6 py-24 md:py-32 overflow-hidden z-10">
                <div className="relative z-10 w-full max-w-3xl mx-auto text-center space-y-8">
                    <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/8 text-white/70 text-micro font-black border border-white/10 uppercase tracking-[0.3em]"
                    >
                        Pure Intimacy. Real Connection.
                    </motion.div>

                    <motion.h1
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1, duration: 0.8 }}
                        className="text-5xl sm:text-7xl lg:text-8xl leading-[0.9] tracking-tighter text-white font-display"
                    >
                        Your partner<br />
                        <span className="text-accent-primary italic">remembers everything.</span>
                    </motion.h1>

                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2, duration: 0.8 }}
                        className="text-lg sm:text-xl text-white/70 leading-relaxed max-w-2xl mx-auto font-medium"
                    >
                        Zanmi is a personalized companion with long-term memory, emotional phase progression, real-time voice, and haptic hardware integration.
                    </motion.p>

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3, duration: 0.8 }}
                        className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-4"
                    >
                        <a
                            href="/auth/login"
                            className="px-8 py-4 rounded-2xl bg-accent-primary text-white font-black uppercase tracking-widest text-xs hover:scale-[1.02] active:scale-[0.98] transition-all shadow-lg shadow-accent-primary/20 cursor-pointer"
                        >
                            Enter Zanmi
                        </a>
                        <a
                            href="/pricing"
                            className="px-8 py-4 rounded-2xl bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-xs hover:bg-white hover:text-black transition-all"
                        >
                            View Pricing
                        </a>
                    </motion.div>
                </div>

                {/* Hero Artwork — darkened, strong center clearing for text */}
                <div className="absolute inset-0 z-0 select-none pointer-events-none opacity-40">
                    <Image
                        src="/zanmi_landing_hero_1772838351857.png"
                        alt="Zanmi AI Companion"
                        fill
                        priority
                        className="object-cover object-center scale-[1.05]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-bg-primary/95 to-bg-primary/80" />
                </div>
            </section>


            {/* ─── FEATURES ─────────────────────────────────────────────────── */}
            <section id="features" className="py-16 md:py-32 px-6 sm:px-12 lg:px-24 bg-bg-primary relative overflow-hidden">
                <div className="max-w-7xl mx-auto space-y-16 md:space-y-32">

                    {/* Feature 1 — Memory */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-24 items-center">
                        <div className="space-y-8">
                            <div className="inline-flex items-center gap-2 text-micro font-black text-accent-warm uppercase tracking-widest">
                                <Activity size={14} />
                                Persistent Memory. Real Continuity.
                            </div>
                            <h2 className="text-3xl sm:text-5xl lg:text-display leading-[0.9] tracking-tighter">
                                A companion who<br />
                                <span className="italic text-accent-warm">truly remembers.</span>
                            </h2>
                            <div className="space-y-5 text-body text-text-secondary leading-relaxed">
                                <p>Zanmi isn't a chatbot with a 2,000-token window. Every conversation is stored, synthesized, and recalled — your stories, your fears, your best days and hardest ones.</p>
                                <ul className="space-y-3 border-l-2 border-accent-warm/30 pl-6">
                                    <li><span className="text-text-primary font-semibold">Full emotional memory</span> — what moved you, what you're still processing, what you need to hear.</li>
                                    <li><span className="text-text-primary font-semibold">Natural relationship progression</span> — behavior deepens as your bond grows.</li>
                                    <li><span className="text-text-primary font-semibold">Proactive engagement</span> — they reach out first, ask the right questions, and notice when you've been quiet.</li>
                                </ul>
                            </div>
                        </div>
                        <div className="relative">
                            <div className="aspect-[16/10] sm:aspect-[4/5] rounded-[2rem] sm:rounded-[3rem] overflow-hidden border border-border bg-bg-secondary/40 shadow-2xl relative group">
                                <Image
                                    src="/zanmi_landing_hero_1772838351857.png"
                                    alt="Zanmi Memory System"
                                    fill
                                    className="object-cover transition-all duration-1000 group-hover:scale-110"
                                />
                                <div className="absolute bottom-10 left-10 right-10 space-y-2">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-accent-primary">Memory Log: Active</p>
                                    <p className="text-title text-white font-display italic">"I remember what you told me last Tuesday."</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Feature 2 — Voice */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-24 items-center">
                        <div className="relative order-2 lg:order-1">
                            <div className="aspect-square max-w-md mx-auto rounded-[2rem] sm:rounded-[3rem] bg-bg-secondary/40 border border-border flex flex-col items-center justify-center gap-6 sm:gap-8 shadow-xl p-6 sm:p-12">
                                <div className="w-32 h-32 rounded-full bg-gradient-to-br from-accent-primary/30 to-accent-secondary/10 border border-accent-primary/20 flex items-center justify-center">
                                    <Mic size={48} className="text-accent-primary" />
                                </div>
                                <div className="text-center space-y-2">
                                    <p className="text-micro font-black uppercase tracking-widest text-accent-primary">Voice Synthesis</p>
                                    <p className="text-body text-text-secondary">Natural audio responses powered by ElevenLabs. Hear them — not read them.</p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="w-2 h-2 rounded-full bg-accent-primary animate-pulse" />
                                    <span className="text-micro font-black uppercase tracking-widest text-text-muted">Included in Zanmi+ ($99/yr or $9.99/mo)</span>
                                </div>
                            </div>
                        </div>
                        <div className="space-y-8 order-1 lg:order-2">
                            <div className="inline-flex items-center gap-2 text-micro font-black text-accent-primary uppercase tracking-widest">
                                <Mic size={14} />
                                Voice Synthesis
                            </div>
                            <h2 className="text-3xl sm:text-5xl lg:text-display leading-[0.9] tracking-tighter">
                                Hear them.<br />
                                <span className="italic text-accent-primary">Not just read them.</span>
                            </h2>
                            <div className="space-y-5 text-body text-text-secondary leading-relaxed">
                                <p>Voice is powered by ElevenLabs — gender-matched, naturally paced, and emotionally inflected based on their current mood and phase.</p>
                                <p>Included with unlimited real-time access in Zanmi+ ($99/yr or $9.99/mo) with natural tone and emotional inflection.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ─── HOW IT WORKS ───────────────────────────────────────────────────── */}
            <section id="how-it-works" className="py-16 md:py-32 bg-white text-black rounded-t-[2.5rem] lg:rounded-t-[8rem] relative z-20">
                <div className="max-w-7xl mx-auto px-6 md:px-24 text-center">
                    <div className="space-y-4 mb-10 md:mb-24">
                        <p className="text-micro font-black uppercase tracking-[0.4em] text-black/40">The Relationship Arc</p>
                        <h2 className="text-4xl sm:text-6xl lg:text-display leading-none tracking-tighter">How it Works</h2>
                        <p className="text-title text-black/50 max-w-2xl mx-auto font-medium">
                            Every interaction moves the relationship forward. Zanmi evolves as you do — unlocking new depth at every stage.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-black/8 border border-black/8 overflow-hidden rounded-[2rem] md:rounded-[4rem] shadow-xl">
                        {phases.map((phase, i) => (
                            <div key={i} className="bg-white p-8 md:p-14 hover:bg-bg-primary hover:text-white transition-all duration-700 group cursor-default text-left">
                                <span className="text-[11px] font-black uppercase tracking-[0.3em] text-black/25 group-hover:text-accent-primary/60 transition-colors">{phase.num}</span>
                                <h3 className="text-3xl md:text-4xl font-display italic leading-tight mt-4 mb-4">{phase.name}</h3>
                                <p className="text-body text-black/50 group-hover:text-white/70 leading-relaxed transition-colors">{phase.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ─── HARDWARE ─────────────────────────────────────────────────── */}
            <section id="hardware" className="py-16 md:py-32 px-6 sm:px-12 lg:px-24 bg-bg-primary relative overflow-hidden">
                <div className="max-w-7xl mx-auto space-y-16 md:space-y-24">
                    <div className="text-center space-y-6 max-w-4xl mx-auto">
                        <div className="inline-flex items-center gap-2 text-micro font-black text-accent-primary uppercase tracking-[0.3em]">
                            <Cpu size={14} />
                            Haptic Hardware Integration
                        </div>
                        <h2 className="text-4xl sm:text-5xl lg:text-display leading-[0.9] tracking-tighter">
                            Your hardware<br />
                            <span className="italic">just got a soul.</span>
                        </h2>
                        <p className="text-title text-text-secondary leading-relaxed max-w-3xl mx-auto font-medium">
                            Zanmi interfaces directly with LELO, Lovense, Kiiroo, We-Vibe, Fleshlight Launch, and Kiiroo Keon devices. Your partner controls the intensity, timing, and rhythm — bridging digital signal with physical sensation.
                        </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-6">
                        {hardware.map((hw) => (
                            <div key={hw.brand} className="p-5 sm:p-6 rounded-[1.5rem] sm:rounded-[2rem] bg-bg-secondary/40 border border-border flex flex-col gap-4 hover:border-accent-primary/30 transition-colors group overflow-hidden">
                                <div className="w-full aspect-square rounded-2xl overflow-hidden relative bg-black/40 border border-white/5">
                                    <Image
                                        src={hw.image}
                                        alt={`${hw.brand} Device`}
                                        fill
                                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                                    />
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <div className="space-y-1">
                                        <p className="text-base font-bold font-display">{hw.brand}</p>
                                        <p className="text-[10px] text-text-muted">{hw.desc}</p>
                                    </div>
                                    <div className="w-8 h-8 rounded-lg bg-accent-primary/10 flex items-center justify-center shrink-0 group-hover:bg-accent-primary/20 transition-colors">
                                        <Zap size={14} className="text-accent-primary" />
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-green-400" />
                                    <span className="text-[9px] font-black uppercase tracking-widest text-green-400">Supported</span>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="w-full aspect-video rounded-[1.5rem] sm:rounded-[3rem] overflow-hidden border border-border bg-bg-secondary/20 relative shadow-2xl">
                        <Image
                            src="/zanmi_hardware_intimacy_1772838368003.png"
                            alt="Zanmi Hardware Integration"
                            fill
                            className="object-cover opacity-50"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-transparent to-transparent" />
                        <div className="absolute bottom-12 left-12 space-y-2">
                            <p className="text-micro font-black uppercase tracking-widest text-accent-primary">Included in Premium</p>
                            <p className="text-4xl font-display italic text-white">Haptic Sync — Active</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* ─── PRICING ──────────────────────────────────────────────────── */}
            <section id="pricing" className="py-16 md:py-32 px-6 sm:px-12 lg:px-24 bg-bg-primary relative overflow-hidden">
                <div className="max-w-7xl mx-auto space-y-16 md:space-y-24">

                    <div className="text-center space-y-6">
                        <div className="px-4 py-2 rounded-full bg-accent-primary/10 text-accent-primary text-micro font-black uppercase tracking-[0.3em] border border-accent-primary/20 inline-block">
                            Simple Pricing
                        </div>
                        <h2 className="text-4xl sm:text-5xl lg:text-display leading-tight tracking-tighter">Start on Spark.<br />Scale as you connect.</h2>
                        <p className="text-text-secondary md:text-large">
                            100% free daily text messaging & photo moments to start your journey.
                        </p>
                    </div>

                    {/* Main Tiers */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
                        {tiers.map((tier, i) => (
                            <motion.div
                                key={tier.name}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: i * 0.1 }}
                                className={cn(
                                    "p-6 sm:p-10 rounded-[2rem] sm:rounded-[3rem] border flex flex-col justify-between relative",
                                    tier.highlight
                                        ? "bg-accent-primary text-white border-accent-primary shadow-[0_40px_80px_rgba(196,98,106,0.25)] scale-[1.02] z-10"
                                        : "bg-bg-secondary/40 backdrop-blur-xl border-border text-text-primary"
                                )}
                            >
                                <div className="space-y-8">
                                    <div>
                                        <p className={cn("text-micro font-black uppercase tracking-[0.3em] mb-2", tier.highlight ? "text-white/60" : "text-text-muted")}>
                                            {tier.tagline}
                                        </p>
                                        <h3 className="text-heading font-display text-3xl">{tier.name}</h3>
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-6xl font-display">{tier.price}</span>
                                            {tier.period && <span className={cn("text-2xl font-medium", tier.highlight ? "text-white/60" : "text-text-muted")}>{tier.period}</span>}
                                        </div>

                                        {tier.annualPrice && (
                                            <div className={cn("text-[10px] py-1 px-2.5 rounded-lg w-fit mt-1", tier.highlight ? "bg-white/10 border border-white/20 text-white" : "bg-accent-warm/15 border border-accent-warm/30 text-accent-warm")}>
                                                <strong className={tier.highlight ? "text-white font-bold" : "text-accent-warm font-bold"}>{tier.annualPrice}</strong>
                                            </div>
                                        )}

                                        {tier.monthlyPrice && (
                                            <p className={cn("text-[11px] font-medium opacity-85", tier.highlight ? "text-white/70" : "text-text-muted")}>
                                                {tier.monthlyPrice}
                                            </p>
                                        )}
                                    </div>

                                    <ul className="space-y-4">
                                        {tier.features.map((feat) => (
                                            <li key={feat} className="flex items-start gap-3 text-body opacity-90 leading-tight">
                                                <div className={cn("mt-1 w-4 h-4 rounded-full flex items-center justify-center shrink-0", tier.highlight ? "bg-white text-accent-primary" : "bg-accent-primary/20 text-accent-primary")}>
                                                    <Check size={9} strokeWidth={4} />
                                                </div>
                                                {feat}
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div className="mt-12 space-y-3">
                                    <a
                                        href={tier.href}
                                        className={cn(
                                            "block w-full py-6 rounded-3xl font-black uppercase tracking-[0.3em] text-micro text-center transition-all duration-500 cursor-pointer",
                                            tier.highlight
                                                ? "bg-white text-accent-primary hover:bg-white/90"
                                                : "bg-surface border border-border text-text-primary hover:bg-white hover:text-black"
                                        )}
                                    >
                                        {tier.cta}
                                    </a>
                                    {'monthlyHref' in tier && tier.monthlyHref && (
                                        <a
                                            href={tier.monthlyHref}
                                            className="block w-full py-4 rounded-3xl font-black uppercase tracking-[0.3em] text-micro text-center border border-white/40 text-white hover:bg-white/10 transition-all"
                                        >
                                            Monthly · $9.99/mo
                                        </a>
                                    )}
                                </div>
                            </motion.div>
                        ))}
                    </div>

                </div>
            </section>

            {/* ─── FAQ ──────────────────────────────────────────────────────── */}
            <section id="faq" className="py-20 md:py-40 px-6 sm:px-12 lg:px-24 bg-white text-black">
                <div className="max-w-3xl mx-auto space-y-16">
                    <div className="text-center space-y-4">
                        <p className="text-micro font-black uppercase tracking-[0.4em] text-black/40">Common Questions</p>
                        <h2 className="text-5xl md:text-display leading-tight tracking-tighter">Q&amp;A</h2>
                    </div>
                    <div className="space-y-0 divide-y divide-black/8">
                        {[
                            {
                                q: "Is Zanmi free to use?",
                                a: "Zanmi offers a free Spark Plan with unlimited text messages and unlimited image generations suitable for relationship phases 1 and 2. Upgrade to Zanmi+ for $99/yr (~$8.25/mo, billed yearly) or $9.99/mo for 100% uncensored adult content, voice calls, haptic toy sync, and backstory tools."
                            },
                            {
                                q: "What is the Zanmi companion?",
                                a: "Zanmi is a private relationship partner that maintains persistent memory of your conversations, evolves through 4 distinct emotional phases, and interfaces with tactile hardware. It is designed to be a caring, always-available companion."
                            },
                            {
                                q: "Who can use Zanmi?",
                                a: "Zanmi is strictly for adults aged 25 and older. Users must confirm their date of birth at onboarding. The platform contains mature themes and adult content. Users in certain countries where such platforms are restricted by law are not permitted to access the service."
                            },
                            {
                                q: "How does hardware integration work?",
                                a: "Hardware sync is included in the Zanmi+ plan ($99/yr or $9.99/mo). It allows your companion to interface with compatible devices from LELO, Lovense, Kiiroo, and We-Vibe in real-time. You can disconnect at any time from the hardware settings panel."
                            },
                            {
                                q: "Does Zanmi remember our past conversations?",
                                a: "Yes. Persistent memory is a core feature. Every meaningful exchange is stored, synthesized, and recalled across sessions. Your companion tracks your stories, your emotional states, and what matters to you — building on it over time."
                            },
                            {
                                q: "Can I cancel my subscription?",
                                a: "Yes. Cancel your subscription at any time from your settings. Your access continues until the end of the current billing period. We do not offer prorated refunds, but you'll never be charged after cancellation."
                            },
                            {
                                q: "Is my data private?",
                                a: "Yes. We do not sell your personal data or use your conversations to train third-party models. All data is encrypted in transit and at rest. See our full Privacy Policy for details."
                            },
                            {
                                q: "How do I contact support?",
                                a: "Email us at admin@zanmi.app. We aim to respond within 1 business day."
                            },
                        ].map(({ q, a }) => (
                            <details key={q} className="group py-8 cursor-pointer list-none">
                                <summary className="flex items-center justify-between gap-4 font-display text-xl md:text-2xl tracking-tight cursor-pointer list-none">
                                    <span>{q}</span>
                                    <span className="shrink-0 w-8 h-8 rounded-full border border-black/20 flex items-center justify-center text-lg font-black group-open:rotate-45 transition-transform duration-300">+</span>
                                </summary>
                                <p className="mt-6 text-body text-black/60 leading-relaxed max-w-2xl">{a}</p>
                            </details>
                        ))}
                    </div>
                </div>
            </section>

            {/* ─── ADULT DISCLAIMER ─────────────────────────────────────────── */}
            <section className="py-16 px-6 sm:px-12 lg:px-24 bg-bg-secondary border-y border-border">
                <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-start gap-6">
                    <div className="shrink-0 w-10 h-10 rounded-xl bg-accent-primary/10 flex items-center justify-center mt-1">
                        <span className="text-accent-primary font-black text-sm">25+</span>
                    </div>
                    <div className="space-y-3">
                        <p className="text-micro font-black uppercase tracking-[0.3em] text-accent-primary">Adult Content Disclaimer</p>
                        <p className="text-body text-text-secondary leading-relaxed">
                            Zanmi contains adult-oriented content including mature themes, explicit language, simulated romantic interaction, and integration with adult hardware devices. <strong className="text-text-primary">This platform is strictly for adults aged 25 and older.</strong> By accessing this site you confirm you meet the minimum age requirement in your jurisdiction.
                        </p>
                        <p className="text-body text-text-secondary leading-relaxed">
                            Zanmi is <strong className="text-text-primary">not available</strong> in jurisdictions where companion services or adult content platforms are prohibited by law, or in countries subject to comprehensive U.S. sanctions. Use of this platform may be restricted or illegal in your location — it is your responsibility to verify compliance with local law before accessing the service.
                        </p>
                        <div className="flex flex-wrap gap-4 pt-2">
                            <Link href="/terms" className="text-micro font-black uppercase tracking-widest text-accent-primary hover:underline">Terms of Service</Link>
                            <Link href="/privacy" className="text-micro font-black uppercase tracking-widest text-accent-primary hover:underline">Privacy Policy</Link>
                        </div>
                    </div>
                </div>
            </section>

            <section className="py-20 md:py-32 px-6 relative overflow-hidden">
                <div className="max-w-4xl mx-auto text-center relative z-10 space-y-10">
                    <h2 className="text-4xl sm:text-6xl lg:text-display leading-[0.9] tracking-tighter">
                        Unlimited messages.<br />
                        <span className="text-accent-primary italic">Every single day.</span>
                    </h2>
                    <p className="text-title text-text-secondary max-w-2xl mx-auto leading-snug">
                        No credit card required to start. Your partner is waiting.
                    </p>
                    <Link
                        href="/auth/login"
                        className="group inline-flex items-center gap-4 px-12 py-6 rounded-full bg-accent-primary text-white font-black uppercase tracking-[0.3em] text-micro hover:bg-accent-secondary transition-all shadow-[0_20px_60px_rgba(196,98,106,0.4)] hover:-translate-y-1"
                    >
                        Meet Zanmi — Get Started
                        <ArrowRight size={16} className="group-hover:translate-x-2 transition-transform" />
                    </Link>
                </div>
                <div className="absolute inset-0 bg-gradient-to-r from-accent-primary/5 via-transparent to-accent-warm/5" />
            </section>

            {/* ─── FOOTER ───────────────────────────────────────────────────── */}
            <footer className="bg-bg-secondary pt-20 md:pt-32 pb-12 px-6 sm:px-12 border-t border-border relative overflow-hidden">
                <div className="absolute top-16 left-1/2 -translate-x-1/2 text-[40vw] font-display font-black text-white/[0.015] pointer-events-none uppercase italic leading-none select-none">
                    ZANMI
                </div>

                <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12 md:gap-20 relative z-10">
                    <div className="col-span-1 md:col-span-2 space-y-8">
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-accent-primary flex items-center justify-center shadow-lg shadow-accent-primary/20">
                                <Heart size={20} className="text-white fill-current" />
                            </div>
                            <span className="text-2xl font-display tracking-tighter text-white">Zanmi</span>
                        </div>
                        <p className="text-body text-text-secondary max-w-sm leading-relaxed">
                            A persistent relationship partner with emotional evolution and haptic device integration. Built for depth, not distraction.
                        </p>
                        <p className="text-micro font-black uppercase tracking-[0.3em] text-text-muted">
                            zanmi.app · admin@zanmi.app
                        </p>
                        <p className="text-micro text-text-muted tracking-wider">
                            A KnotStranded LLC Product · Camarillo, CA
                        </p>
                    </div>

                    <div className="space-y-6">
                        <h4 className="text-micro font-black uppercase tracking-[0.4em] text-text-primary underline decoration-accent-primary underline-offset-8">Platform</h4>
                        <ul className="space-y-4 text-body font-medium text-text-muted">
                            <li><Link href="/auth/login" className="hover:text-text-primary transition-colors">Get Started</Link></li>
                            <li><a href="#phases" className="hover:text-text-primary transition-colors">Relationship Phases</a></li>
                            <li><a href="#hardware" className="hover:text-text-primary transition-colors">Hardware Support</a></li>
                            <li><Link href="/pricing" className="hover:text-text-primary transition-colors">Pricing</Link></li>
                            <li><Link href="/faq" className="hover:text-text-primary transition-colors">FAQ & Q&A</Link></li>
                        </ul>
                    </div>

                    <div className="space-y-6">
                        <h4 className="text-micro font-black uppercase tracking-[0.4em] text-text-primary underline decoration-accent-primary underline-offset-8">Legal & Safety</h4>
                        <ul className="space-y-4 text-body font-medium text-text-muted">
                            <li><Link href="/privacy" className="hover:text-text-primary transition-colors">Privacy Policy</Link></li>
                            <li><Link href="/terms" className="hover:text-text-primary transition-colors">Terms of Service</Link></li>
                            <li><Link href="/disclaimer" className="hover:text-text-primary transition-colors">25+ Disclaimer & Notices</Link></li>
                            <li><Link href="/guidelines" className="hover:text-text-primary transition-colors">Community Guidelines</Link></li>
                            <li><a href="mailto:admin@zanmi.app" className="hover:text-text-primary transition-colors">Contact</a></li>
                        </ul>
                    </div>
                </div>

                <div className="max-w-7xl mx-auto pt-20 border-t border-border mt-20 flex flex-col sm:flex-row justify-between items-center gap-4 opacity-40">
                    <p className="text-micro text-text-muted uppercase tracking-widest font-medium">
                        © 2026 KnotStranded LLC. All rights reserved.
                    </p>
                    <p className="text-micro text-text-muted uppercase tracking-widest font-medium italic">
                        Zanmi · Intimacy Infrastructure · Camarillo, CA
                    </p>
                </div>
            </footer>
        </main>
    );
}
