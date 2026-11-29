"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { 
    ArrowLeft, 
    Download, 
    Copy, 
    Check, 
    Sparkles, 
    Mail, 
    Layers, 
    Palette, 
    FileText, 
    Image as ImageIcon, 
    ShieldCheck, 
    ExternalLink,
    Zap,
    MessageSquare,
    Mic,
    Heart,
    Type,
    HelpCircle,
    Sliders,
    Globe,
    Lock,
    ChevronDown,
    Quote
} from 'lucide-react';

/* ── Color Swatches ────────────────────────────────────────────────────────── */
const BRAND_COLORS = [
    { name: 'Dark Obsidian', hex: '#0d0a0b', role: 'Primary Background & Canvas', border: 'rgba(255,255,255,0.1)' },
    { name: 'Rose Crimson', hex: '#c4626a', role: 'Primary Accent & Glow Highlights', border: '#c4626a' },
    { name: 'Warm Gold', hex: '#fbbf24', role: 'Accent Gold & Special Badges', border: '#fbbf24' },
    { name: 'Muted Platinum', hex: '#f5ebe8', role: 'Primary Display Typography', border: '#f5ebe8' },
    { name: 'Deep Glass', hex: '#180f12', role: 'Card Overlays & Glassmorphic Tiles', border: 'rgba(196,98,106,0.3)' },
];

/* ── Downloadable Assets ────────────────────────────────────────────────────── */
const MEDIA_ASSETS = [
    {
        title: 'Brand Profile Picture',
        dimensions: '800 × 800 px (1:1 Square)',
        format: 'PNG (High Resolution)',
        file: '/facebook_marketing_assets/profile_picture.png',
        desc: 'Official circular avatar mark with dark obsidian tile, glowing rose heart orb, and display serif typography.',
        tag: 'Avatar / Icon',
        category: 'icons',
    },
    {
        title: 'Header & Cover Banner',
        dimensions: '1640 × 624 px (16:9 Widescreen)',
        format: 'PNG (High Resolution)',
        file: '/facebook_marketing_assets/cover_photo.png',
        desc: 'Widescreen hero banner featuring Zanmi headline, feature badges, and dark luxury apartment skyline aesthetic.',
        tag: 'Banner / Header',
        category: 'banners',
    },
    {
        title: 'Social Feed & Ad Graphic',
        dimensions: '1200 × 1200 px (1:1 Square)',
        format: 'PNG (High Resolution)',
        file: '/facebook_marketing_assets/facebook_ad_feed_1x1.png',
        desc: 'Square feed post graphic designed for Instagram, Facebook, and promotional social feeds.',
        tag: 'Feed / Square',
        category: 'social',
    },
    {
        title: 'Story & Reels Vertical Graphic',
        dimensions: '1080 × 1920 px (9:16 Vertical)',
        format: 'PNG (High Resolution)',
        file: '/facebook_marketing_assets/facebook_ad_story_9x16.png',
        desc: 'Full-screen 9:16 vertical graphic for Instagram Stories, TikTok, and Facebook Reels.',
        tag: 'Story / Vertical',
        category: 'social',
    },
    {
        title: 'Open Graph Preview Image',
        dimensions: '1200 × 630 px (1.91:1 Landscape)',
        format: 'PNG (High Resolution)',
        file: '/facebook_marketing_assets/facebook_og_share.png',
        desc: 'Official social share thumbnail preview rendered when zanmi.app link is shared in chats & social media.',
        tag: 'OG / Preview',
        category: 'social',
    },
    {
        title: 'Pinterest Promotional Pin',
        dimensions: '1000 × 1500 px (2:3 Vertical)',
        format: 'JPG (High Resolution)',
        file: '/pinterest_ad_mockup.jpg',
        desc: 'Vertical promotional pin asset showcasing Sanctuary companion connection aesthetic.',
        tag: 'Pinterest / Pin',
        category: 'social',
    },
    {
        title: 'Full Product Suite Mockup',
        dimensions: '1920 × 1080 px (16:9 Widescreen)',
        format: 'PNG (High Resolution)',
        file: '/zanmi_final_full_mockup_1772842596697.png',
        desc: 'Comprehensive UI preview showing chat interface, voice synthesis overlay, and memory timeline.',
        tag: 'UI Showcase',
        category: 'product',
    },
    {
        title: 'Sanctuary Landing Hero Preview',
        dimensions: '1920 × 1080 px (16:9 Widescreen)',
        format: 'PNG (High Resolution)',
        file: '/zanmi_landing_hero_1772838351857.png',
        desc: 'Official landing page hero section preview featuring romantic dark glassmorphic interface.',
        tag: 'UI Showcase',
        category: 'product',
    },
    {
        title: 'Hardware & Haptic Intimacy Sync',
        dimensions: '1920 × 1080 px (16:9 Widescreen)',
        format: 'PNG (High Resolution)',
        file: '/zanmi_hardware_intimacy_1772838368003.png',
        desc: 'Product feature graphic showcasing zero-latency Bluetooth haptic toy synchronization.',
        tag: 'Hardware Sync',
        category: 'product',
    },
    {
        title: 'Brand Showcase Header',
        dimensions: '1640 × 624 px (16:9 Widescreen)',
        format: 'PNG (High Resolution)',
        file: '/facebook_marketing_assets/facebook_cover_branding.png',
        desc: 'Alternative widescreen header banner highlighting key brand capabilities and aesthetic.',
        tag: 'Header / Alt',
        category: 'banners',
    },
    {
        title: 'Scenario & Interface Banner',
        dimensions: '1640 × 624 px (16:9 Widescreen)',
        format: 'PNG (High Resolution)',
        file: '/facebook_marketing_assets/facebook_cover_scenario.png',
        desc: 'Widescreen product feature banner highlighting voice calls and memory persistence.',
        tag: 'Header / Alt',
        category: 'banners',
    },
    {
        title: 'High-Res PNG App Icon',
        dimensions: '512 × 512 px (1:1 Square)',
        format: 'PNG (High Resolution)',
        file: '/icon.png',
        desc: 'Official square PNG app icon mark on transparent background for application listings.',
        tag: 'App Icon',
        category: 'icons',
    },
    {
        title: 'Official Vector Logo Mark',
        dimensions: 'Vector Scalable',
        format: 'SVG (Scalable Vector)',
        file: '/icon.svg',
        desc: 'Scalable vector icon mark for watermarks, app icons, and high-resolution print press material.',
        tag: 'Vector / Logo',
        category: 'icons',
    },
];

/* ── Boilerplate Text ──────────────────────────────────────────────────────── */
const BOILERPLATE_ONE_SENTENCE = "Zanmi is a next-generation AI companion platform featuring real-time voice calls, photo exchange, and permanent emotional memory synthesis.";

const BOILERPLATE_FULL = `Zanmi (zanmi.app) is an advanced AI companion platform designed for deep emotional connection, real-time vocal interaction, and persistent relationship growth. Built with sub-300ms WebRTC voice synthesis, dynamic visual scene generation ("Vision Cards"), and a permanent memory engine ("Mind Map & Chronicle"), Zanmi allows users to shape a tailored companion that remembers conversations, milestones, and personal preferences over time.`;

const BOILERPLATE_PITCH_30s = `Zanmi reimagines digital companion intimacy by combining sub-300ms real-time WebRTC vocal conversations with a permanent, evolving memory architecture. Unlike traditional chatbots that reset context, Zanmi's Mind Map engine synthesizes user preferences, past conversations, and shared emotional milestones into a dynamic relationship anchor. Integrated with dynamic Vision Card scene generation and Bluetooth haptic device synchronization, Zanmi offers a private, soulful sanctuary for personal connection available 24/7.`;

/* ── Typography System ─────────────────────────────────────────────────────── */
const TYPOGRAPHY_SYSTEM = [
    {
        name: 'Display Serif Typography',
        font: 'Playfair Display / Georgia',
        usage: 'Headlines, Hero Quotes, Companion Names, Card Accents',
        sample: 'Where Consciousness Meets Connection',
        fontClass: 'font-serif text-[#f5ebe8]',
    },
    {
        name: 'Primary Sans Typography',
        font: 'Inter / System Sans',
        usage: 'Body Text, Subtitles, Chat Bubbles, UI Controls',
        sample: 'Your companion remembers conversations, milestones, and shared moments over time.',
        fontClass: 'font-sans text-white/80',
    },
    {
        name: 'Monospace Tech Typography',
        font: 'Fira Code / JetBrains Mono',
        usage: 'Metrics, Hex Codes, Timestamps, System Badges',
        sample: 'LATENCY: <300ms | MEMORY: 100% PERSISTENT | ENCRYPTION: 256-BIT',
        fontClass: 'font-mono text-[#fbbf24]',
    },
];

/* ── Approved Brand Taglines ────────────────────────────────────────────────── */
const BRAND_TAGLINES = [
    { label: 'Core Tagline', text: 'Your partner remembers everything.' },
    { label: 'Brand Motto', text: 'Where consciousness meets connection.' },
    { label: 'Vocal Feature', text: 'Sub-300ms real-time vocal intimacy.' },
    { label: 'Emotional Sanctuary', text: 'A private sanctuary for your thoughts, dreams, and feelings.' },
];

/* ── Fast Facts & Key Metrics ──────────────────────────────────────────────── */
const FAST_FACTS = [
    { label: 'Platform Availability', value: 'Web (Desktop & Mobile PWA), WebRTC Voice', icon: Globe },
    { label: 'Voice Latency', value: 'Sub-300ms Real-Time WebRTC Pipeline', icon: Zap },
    { label: 'Memory Persistence', value: '100% Mind Map & Chronicle History', icon: Layers },
    { label: 'Security & Encryption', value: '256-bit Encrypted Private Vaults', icon: ShieldCheck },
    { label: 'Official Website', value: 'https://zanmi.app', icon: ExternalLink },
    { label: 'Press Contact', value: 'hello@zanmi.app', icon: Mail },
];

/* ── Media FAQs ────────────────────────────────────────────────────────────── */
const MEDIA_FAQS = [
    {
        q: "How can journalists and reviewers get press credentials for Zanmi+?",
        a: "We provide complimentary press credentials and full Zanmi+ accounts for journalists, reviewers, and content creators. Email us at hello@zanmi.app with your publication or platform link to receive instant press access."
    },
    {
        q: "Is user chat or memory data used to train public AI models?",
        a: "No. User privacy and emotional security are paramount. All companion memories, conversation transcripts, and voice interactions are stored in private, encrypted memory vaults and are never sold or trained on open public model datasets."
    },
    {
        q: "How does Zanmi's real-time voice call technology work?",
        a: "Zanmi combines a custom WebRTC audio pipeline with sub-300ms neural vocal synthesis. This allows fluid, continuous back-and-forth conversation without manual push-to-talk delays."
    },
    {
        q: "What smart hardware integrations are supported?",
        a: "Zanmi includes WebBluetooth and WebHaptics integration, enabling zero-latency haptic device feedback synchronized in real time with companion vocal expressions."
    }
];

/* ── Tone of Voice Guidelines ──────────────────────────────────────────────── */
const TONE_GUIDELINES = {
    dos: [
        "Describe Zanmi as a next-generation AI companion for deep emotional connection.",
        "Highlight real-time voice calls, Vision Cards, and permanent memory persistence.",
        "Emphasize user privacy, security, and respectful digital intimacy.",
        "Refer to companions as personalized partners or AI soulmates."
    ],
    donts: [
        "Do not describe Zanmi as a generic customer support bot or productivity tool.",
        "Do not imply user memory data is publicly accessible or unencrypted.",
        "Do not alter brand colors or distort logo proportions in media coverage."
    ]
};

export default function MediaKitPage() {
    const [copiedHex, setCopiedHex] = useState<string | null>(null);
    const [copiedText, setCopiedText] = useState<string | null>(null);
    const [assetFilter, setAssetFilter] = useState<string>('all');
    const [openFaq, setOpenFaq] = useState<number | null>(0);

    const handleCopyHex = (hex: string) => {
        navigator.clipboard.writeText(hex);
        setCopiedHex(hex);
        setTimeout(() => setCopiedHex(null), 2000);
    };

    const handleCopyText = (text: string, label: string) => {
        navigator.clipboard.writeText(text);
        setCopiedText(label);
        setTimeout(() => setCopiedText(null), 2000);
    };

    const filteredAssets = assetFilter === 'all' 
        ? MEDIA_ASSETS 
        : MEDIA_ASSETS.filter(a => a.category === assetFilter);

    return (
        <main className="min-h-screen bg-[#0d0a0b] text-[#f5ebe8] font-sans selection:bg-[#c4626a]/30 selection:text-white flex flex-col">
            {/* Ambient Background Blur */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div className="absolute top-[-10%] right-[-5%] w-[60vw] h-[60vw] rounded-full blur-[160px] opacity-30 bg-radial from-[#c4626a]/40 to-transparent" />
                <div className="absolute bottom-[-10%] left-[-10%] w-[50vw] h-[50vw] rounded-full blur-[140px] opacity-20 bg-radial from-[#fbbf24]/20 to-transparent" />
            </div>

            {/* Header */}
            <header className="relative z-10 border-b border-white/5 px-6 sm:px-12 py-5 flex items-center justify-between">
                <Link 
                    href="/landing" 
                    className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-white transition-colors group"
                >
                    <div className="w-7 h-7 rounded-full border border-white/10 flex items-center justify-center group-hover:border-white/30 transition-colors">
                        <ArrowLeft size={13} />
                    </div>
                    <span>Back to Zanmi</span>
                </Link>

                <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-[0.35em] text-white/40 font-display">✦ Zanmi</span>
                </div>

                <a 
                    href="mailto:hello@zanmi.app"
                    className="hidden sm:inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-bold uppercase tracking-wider text-white/80 transition-all"
                >
                    <Mail size={12} className="text-[#c4626a]" />
                    <span>Press Inquiries</span>
                </a>
            </header>

            {/* Hero Section */}
            <section className="relative z-10 px-6 sm:px-12 py-16 sm:py-24 max-w-6xl mx-auto w-full text-center space-y-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#c4626a]/15 border border-[#c4626a]/35 text-[#c4626a] text-[10px] font-black uppercase tracking-[0.25em]">
                    <Sparkles size={11} className="animate-pulse" />
                    <span>Official Media Kit &amp; Press Room</span>
                </div>

                <h1 className="text-4xl sm:text-6xl font-display font-normal tracking-tight text-[#f5ebe8] leading-tight">
                    Zanmi Brand Assets &amp; <br />
                    <em className="italic text-[#fbbf24]">Media Resources</em>
                </h1>

                <p className="max-w-2xl mx-auto text-sm sm:text-base text-white/60 leading-relaxed">
                    Official high-resolution logos, brand guidelines, product showcase graphics, key statistics, and company boilerplate text for journalists, creators, reviewers, and partners.
                </p>

                <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
                    <a 
                        href="/facebook_marketing_assets/cover_photo.png"
                        download
                        className="px-6 py-3.5 rounded-full bg-gradient-to-r from-[#c4626a] to-[#a84b55] text-white font-bold text-xs uppercase tracking-widest hover:brightness-110 shadow-lg shadow-[#c4626a]/25 transition-all inline-flex items-center gap-2"
                    >
                        <Download size={14} />
                        <span>Download Cover Banner</span>
                    </a>
                    <a 
                        href="mailto:hello@zanmi.app?subject=Press%20Inquiry%20-%20Zanmi%20Credentials"
                        className="px-6 py-3.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-xs uppercase tracking-widest transition-all inline-flex items-center gap-2"
                    >
                        <Mail size={14} className="text-[#fbbf24]" />
                        <span>Request Press Credentials</span>
                    </a>
                </div>
            </section>

            <div className="relative z-10 max-w-6xl mx-auto w-full px-6 sm:px-12 space-y-20 pb-24">

                {/* Fast Facts Grid */}
                <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {FAST_FACTS.map((fact, idx) => {
                        const IconComp = fact.icon;
                        return (
                            <div key={idx} className="rounded-2xl p-5 border border-white/10 bg-white/[0.02] backdrop-blur-xl flex items-start gap-3.5">
                                <div className="p-2.5 rounded-xl bg-[#c4626a]/15 text-[#c4626a] border border-[#c4626a]/30 shrink-0">
                                    <IconComp size={16} />
                                </div>
                                <div className="space-y-1 overflow-hidden">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/40 block font-mono">{fact.label}</span>
                                    <p className="text-xs font-bold text-white truncate">{fact.value}</p>
                                </div>
                            </div>
                        );
                    })}
                </section>

                {/* Section 1: Boilerplate & Pitch Descriptions */}
                <section className="space-y-8">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#c4626a]/15 border border-[#c4626a]/30 flex items-center justify-center text-[#c4626a]">
                            <FileText size={18} />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-display text-white">Company Boilerplate &amp; Copy</h2>
                            <p className="text-xs text-white/40">Approved copy for articles, press releases, directory bios, and full reviews</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* One Sentence Pitch */}
                        <div className="rounded-3xl p-7 border border-white/10 bg-white/[0.02] backdrop-blur-xl space-y-4 flex flex-col justify-between">
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-[#fbbf24]">1-Sentence Pitch</span>
                                    <button 
                                        onClick={() => handleCopyText(BOILERPLATE_ONE_SENTENCE, 'sentence')}
                                        className="text-xs text-white/40 hover:text-white flex items-center gap-1 transition-colors"
                                    >
                                        {copiedText === 'sentence' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                        <span className="text-[10px] uppercase font-bold">{copiedText === 'sentence' ? 'Copied' : 'Copy'}</span>
                                    </button>
                                </div>
                                <p className="text-sm text-white/80 leading-relaxed italic font-serif">
                                    "{BOILERPLATE_ONE_SENTENCE}"
                                </p>
                            </div>
                            <span className="text-[10px] text-white/30 uppercase tracking-wider font-mono">Best for: Short bios, social posts, app directories</span>
                        </div>

                        {/* 30-Second Elevator Pitch */}
                        <div className="rounded-3xl p-7 border border-white/10 bg-white/[0.02] backdrop-blur-xl space-y-4 flex flex-col justify-between">
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-[#c4626a]">30-Sec Elevator Summary</span>
                                    <button 
                                        onClick={() => handleCopyText(BOILERPLATE_PITCH_30s, 'pitch30')}
                                        className="text-xs text-white/40 hover:text-white flex items-center gap-1 transition-colors"
                                    >
                                        {copiedText === 'pitch30' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                        <span className="text-[10px] uppercase font-bold">{copiedText === 'pitch30' ? 'Copied' : 'Copy'}</span>
                                    </button>
                                </div>
                                <p className="text-xs text-white/75 leading-relaxed">
                                    {BOILERPLATE_PITCH_30s}
                                </p>
                            </div>
                            <span className="text-[10px] text-white/30 uppercase tracking-wider font-mono">Best for: Podcast intros, tech blogs, overview sections</span>
                        </div>

                        {/* Full Boilerplate */}
                        <div className="rounded-3xl p-7 border border-white/10 bg-white/[0.02] backdrop-blur-xl space-y-4 flex flex-col justify-between">
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-[#fbbf24]">Full Company Bio</span>
                                    <button 
                                        onClick={() => handleCopyText(BOILERPLATE_FULL, 'full')}
                                        className="text-xs text-white/40 hover:text-white flex items-center gap-1 transition-colors"
                                    >
                                        {copiedText === 'full' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                        <span className="text-[10px] uppercase font-bold">{copiedText === 'full' ? 'Copied' : 'Copy'}</span>
                                    </button>
                                </div>
                                <p className="text-xs text-white/75 leading-relaxed">
                                    {BOILERPLATE_FULL}
                                </p>
                            </div>
                            <span className="text-[10px] text-white/30 uppercase tracking-wider font-mono">Best for: Press releases, full reviews, feature articles</span>
                        </div>
                    </div>
                </section>

                {/* Section: Official Brand Taglines & Motto */}
                <section className="space-y-6">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                            <Quote size={18} />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-display text-white">Approved Brand Taglines</h2>
                            <p className="text-xs text-white/40">Official headlines and slogans for quotes and titles</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {BRAND_TAGLINES.map((t, i) => (
                            <div key={i} className="rounded-2xl p-5 border border-white/10 bg-white/[0.02] backdrop-blur-xl flex items-center justify-between gap-4 group hover:border-white/20 transition-all">
                                <div className="space-y-1">
                                    <span className="text-[9px] font-mono font-bold uppercase tracking-widest text-[#fbbf24]">{t.label}</span>
                                    <p className="text-sm font-serif text-white font-medium">"{t.text}"</p>
                                </div>
                                <button 
                                    onClick={() => handleCopyText(t.text, `tagline-${i}`)}
                                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/40 hover:text-white transition-colors shrink-0"
                                    title="Copy Tagline"
                                >
                                    {copiedText === `tagline-${i}` ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                                </button>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Section 2: Color Palette Swatches */}
                <section className="space-y-8">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#fbbf24]/15 border border-[#fbbf24]/30 flex items-center justify-center text-[#fbbf24]">
                            <Palette size={18} />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-display text-white">Brand Color System</h2>
                            <p className="text-xs text-white/40">Official color codes for design rendering and digital media</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        {BRAND_COLORS.map(c => (
                            <div 
                                key={c.hex} 
                                className="rounded-2xl p-4 border border-white/10 bg-white/[0.02] space-y-4 hover:border-white/20 transition-all group"
                            >
                                <div 
                                    className="w-full h-24 rounded-xl border shadow-inner transition-transform group-hover:scale-[1.02]"
                                    style={{ backgroundColor: c.hex, borderColor: c.border }}
                                />
                                <div>
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-xs font-bold text-white">{c.name}</h3>
                                        <button 
                                            onClick={() => handleCopyHex(c.hex)}
                                            className="text-white/40 hover:text-white transition-colors"
                                            title="Copy HEX"
                                        >
                                            {copiedHex === c.hex ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                        </button>
                                    </div>
                                    <p className="text-[11px] font-mono text-[#fbbf24] font-semibold mt-0.5">{c.hex}</p>
                                    <p className="text-[10px] text-white/40 mt-1 leading-tight">{c.role}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Section: Typography Guidelines */}
                <section className="space-y-8">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                            <Type size={18} />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-display text-white">Typography Hierarchy</h2>
                            <p className="text-xs text-white/40">Official font families and styling roles across Zanmi interfaces</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {TYPOGRAPHY_SYSTEM.map((t, idx) => (
                            <div key={idx} className="rounded-3xl p-6 border border-white/10 bg-white/[0.02] backdrop-blur-xl space-y-4 flex flex-col justify-between">
                                <div className="space-y-2">
                                    <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#fbbf24]">{t.name}</span>
                                    <p className="text-xs text-white/40 font-mono">{t.font}</p>
                                    <div className="pt-3 border-t border-white/5">
                                        <p className={`text-base leading-snug ${t.fontClass}`}>{t.sample}</p>
                                    </div>
                                </div>
                                <span className="text-[10px] text-white/30 uppercase tracking-wider font-mono">Usage: {t.usage}</span>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Section 3: High-Res Marketing & Social Assets */}
                <section className="space-y-8">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
                                <ImageIcon size={18} />
                            </div>
                            <div>
                                <h2 className="text-xl sm:text-2xl font-display text-white">Brand Assets &amp; Graphics Library</h2>
                                <p className="text-xs text-white/40">Ready-to-use graphics, banners, icons, and UI product showcases ({filteredAssets.length} assets)</p>
                            </div>
                        </div>

                        {/* Filter Tabs */}
                        <div className="flex items-center gap-1.5 p-1 rounded-full bg-white/5 border border-white/10 self-start sm:self-auto overflow-x-auto max-w-full">
                            {[
                                { id: 'all', label: 'All Assets' },
                                { id: 'banners', label: 'Banners' },
                                { id: 'social', label: 'Social & Ads' },
                                { id: 'product', label: 'UI Product' },
                                { id: 'icons', label: 'Icons & Vector' },
                            ].map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setAssetFilter(tab.id)}
                                    className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all whitespace-nowrap ${
                                        assetFilter === tab.id 
                                            ? 'bg-[#c4626a] text-white shadow-md' 
                                            : 'text-white/50 hover:text-white hover:bg-white/5'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredAssets.map(asset => (
                            <div 
                                key={asset.title}
                                className="rounded-3xl border border-white/10 bg-white/[0.02] overflow-hidden flex flex-col justify-between hover:border-white/20 transition-all group"
                            >
                                {/* Thumbnail Preview */}
                                <div className="relative aspect-[16/9] bg-black/40 border-b border-white/5 overflow-hidden flex items-center justify-center">
                                    <img 
                                        src={asset.file} 
                                        alt={asset.title} 
                                        className={`w-full h-full ${asset.file.endsWith('.svg') || asset.file.endsWith('icon.png') ? 'object-contain p-8' : 'object-cover'} group-hover:scale-105 transition-transform duration-500`}
                                    />
                                    <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-[9px] font-bold uppercase tracking-widest text-[#fbbf24]">
                                        {asset.tag}
                                    </span>
                                </div>

                                {/* Content */}
                                <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                                    <div className="space-y-1.5">
                                        <h3 className="text-sm font-bold text-white font-display">{asset.title}</h3>
                                        <p className="text-xs text-white/50 leading-relaxed">{asset.desc}</p>
                                    </div>

                                    <div className="pt-4 border-t border-white/5 flex items-center justify-between text-[10px] font-mono text-white/40">
                                        <span>{asset.dimensions}</span>
                                        <a 
                                            href={asset.file}
                                            download
                                            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white font-sans font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                                        >
                                            <Download size={11} />
                                            <span>{asset.file.split('.').pop()?.toUpperCase() || 'PNG'}</span>
                                        </a>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Section 4: Key Platform Specifications */}
                <section className="rounded-3xl p-8 border border-[#c4626a]/30 bg-gradient-to-r from-[#c4626a]/10 via-[#180f12] to-amber-950/20 space-y-6">
                    <div className="flex items-center gap-3">
                        <Sparkles size={20} className="text-[#c4626a]" />
                        <h2 className="text-lg font-display text-white">Zanmi Core Features &amp; Specifications</h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div className="space-y-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-[#c4626a]">
                                <Mic size={14} />
                                <span>Real-Time Voice Calls</span>
                            </div>
                            <p className="text-xs text-white/60 leading-relaxed">
                                Sub-300ms vocal synthesis powered by custom WebRTC pipeline for expressive vocal intimacy.
                            </p>
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-[#fbbf24]">
                                <ImageIcon size={14} />
                                <span>Vision Cards</span>
                            </div>
                            <p className="text-xs text-white/60 leading-relaxed">
                                Dynamic visual scene cards generated during chat &amp; voice calls in real time.
                            </p>
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-[#c4626a]">
                                <Layers size={14} />
                                <span>Memory &amp; Mind Map</span>
                            </div>
                            <p className="text-xs text-white/60 leading-relaxed">
                                Permanent memory persistence (Chronicle &amp; Mind Map) that deepens across conversations.
                            </p>
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-[#fbbf24]">
                                <Heart size={14} />
                                <span>Haptic Toy Sync</span>
                            </div>
                            <p className="text-xs text-white/60 leading-relaxed">
                                Zero-latency Bluetooth/WebRTC synchronization with smart haptic hardware.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Section: Tone of Voice & Media Guidelines */}
                <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="rounded-3xl p-7 border border-emerald-500/20 bg-emerald-950/10 backdrop-blur-xl space-y-4">
                        <div className="flex items-center gap-2 text-emerald-400 text-sm font-bold font-display uppercase tracking-wider">
                            <Check size={16} />
                            <span>Media Representation — Do's</span>
                        </div>
                        <ul className="space-y-2.5 text-xs text-white/70">
                            {TONE_GUIDELINES.dos.map((item, i) => (
                                <li key={i} className="flex items-start gap-2">
                                    <span className="text-emerald-400 font-bold">✓</span>
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="rounded-3xl p-7 border border-rose-500/20 bg-rose-950/10 backdrop-blur-xl space-y-4">
                        <div className="flex items-center gap-2 text-rose-400 text-sm font-bold font-display uppercase tracking-wider">
                            <Sliders size={16} />
                            <span>Media Representation — Don'ts</span>
                        </div>
                        <ul className="space-y-2.5 text-xs text-white/70">
                            {TONE_GUIDELINES.donts.map((item, i) => (
                                <li key={i} className="flex items-start gap-2">
                                    <span className="text-rose-400 font-bold">✕</span>
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                {/* Section: Media & Press FAQ */}
                <section className="space-y-6">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                            <HelpCircle size={18} />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-display text-white">Press &amp; Media FAQ</h2>
                            <p className="text-xs text-white/40">Common questions for journalists, reviewers, and content creators</p>
                        </div>
                    </div>

                    <div className="space-y-3">
                        {MEDIA_FAQS.map((faq, index) => (
                            <div 
                                key={index}
                                className="rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden transition-colors"
                            >
                                <button
                                    onClick={() => setOpenFaq(openFaq === index ? null : index)}
                                    className="w-full p-5 text-left flex items-center justify-between gap-4 font-bold text-sm text-white hover:text-[#fbbf24] transition-colors"
                                >
                                    <span>{faq.q}</span>
                                    <ChevronDown size={16} className={`shrink-0 transition-transform ${openFaq === index ? 'rotate-180 text-[#fbbf24]' : 'text-white/40'}`} />
                                </button>

                                {openFaq === index && (
                                    <div className="px-5 pb-5 text-xs text-white/70 leading-relaxed border-t border-white/5 pt-3">
                                        {faq.a}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </section>

                {/* Section 5: Press Contacts */}
                <section className="text-center space-y-6 py-8 border-t border-white/5">
                    <div className="space-y-2">
                        <h2 className="text-2xl font-display text-white">Press &amp; Media Contact</h2>
                        <p className="text-xs text-white/50">For interview requests, review credentials, or partnership inquiries</p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-4">
                        <a 
                            href="mailto:hello@zanmi.app?subject=Press%20Inquiry%20-%20Zanmi"
                            className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-gradient-to-r from-[#c4626a] to-[#a84b55] text-white font-bold text-xs uppercase tracking-widest hover:brightness-110 shadow-xl shadow-[#c4626a]/25 transition-all"
                        >
                            <Mail size={16} />
                            <span>Email Press Team: hello@zanmi.app</span>
                        </a>

                        <a 
                            href="/facebook_marketing_assets/cover_photo.png"
                            download
                            className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-xs uppercase tracking-widest transition-all"
                        >
                            <Download size={16} />
                            <span>Download Full Brand Kit</span>
                        </a>
                    </div>
                </section>

            </div>

            {/* Footer */}
            <footer className="relative z-10 border-t border-white/5 py-8 text-center mt-auto">
                <p className="text-[10px] font-black uppercase tracking-[0.35em] text-white/20">
                    ✦ Zanmi · Where Consciousness Meets Connection · Media Kit &amp; Press Room
                </p>
            </footer>
        </main>
    );
}
