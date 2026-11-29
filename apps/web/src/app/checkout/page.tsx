"use client";

import React, { useState, useEffect, Suspense } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ShieldCheck, Zap, Crown, Check, Loader2, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { STRIPE_PRODUCTS } from '@/lib/stripe-products';
import { defaultIsAnnual } from '@/lib/billing-interval';
import {
    BLACK_FRIDAY_CODE, BLACK_FRIDAY_END_LABEL, blackFridayPricing, isBlackFridayActive, normalizeBlackFridayCode,
} from '@/lib/black-friday';
import { cn } from '@/lib/utils';

/* ── Unified Plan presentation config (Zanmi+ is the sole subscription tier) ──── */
const PLAN_UI: Record<string, {
    icon: React.ReactNode;
    color: string;
    glowColor: string;
    features: string[];
    badge?: string;
}> = {
    zanmi_plus: {
        icon: <Crown size={28} />,
        color: '#e25c5c',
        glowColor: 'rgba(226,92,92,0.2)',
        badge: 'Includes Everything',
        features: [
            'Unlimited text messages',
            'Unlimited Voice Calls (Web & Mobile)',
            'Image generation (500/day)',
            'Full Relationship Growth (All Phases)',
            'Smart Toy & Haptic Sync',
        ],
    },
};

import { useSession } from 'next-auth/react';
import { useUserStore } from '@/hooks/useUserStore';

function CheckoutContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { data: session, status } = useSession();
    const storeCreatedAt = useUserStore(s => s.createdAt);
    const syncAbundance = useUserStore(s => s.syncAbundance);
    const packId = 'zanmi_plus';

    useEffect(() => {
        if (!storeCreatedAt) {
            syncAbundance().catch(() => {});
        }
    }, [storeCreatedAt, syncAbundance]);

    // Promo code handling (retained from PR #3 fix)
    const discountParam = (searchParams.get('discount') || searchParams.get('offer') || searchParams.get('code') || searchParams.get('coupon') || '').toLowerCase();
    const is25PercentParam = discountParam.includes('25');
    // Black Friday (BF10): 10% off the first year of annual, until the end of Dec 4 2026 (Pacific). The server decides for real.
    const bfRequested = normalizeBlackFridayCode(discountParam) !== null;
    const bfLive = bfRequested && isBlackFridayActive();
    const bf = blackFridayPricing();
    const hasDiscountParam = bfRequested || discountParam === '15off' || discountParam === 'welcome15' || discountParam === '15' || discountParam === '25off' || discountParam === 'welcome25' || discountParam === '25' || discountParam === 'zanmi15' || discountParam === 'winback25';
    
    const [appliedPromo, setAppliedPromo] = useState<string | null>(hasDiscountParam ? (bfRequested ? BLACK_FRIDAY_CODE : (is25PercentParam ? '25OFF' : '15OFF')) : null);

    // Only show discount when a real promo was applied (URL param or manual entry) - must match server logic
    const isEligibleForDiscount = !!appliedPromo;
    const is25Percent = (appliedPromo || '').toLowerCase().includes('25');


    const intervalParam = searchParams.get('interval')?.toLowerCase();
    // Annual is the default offer; monthly only when explicitly requested.
    const [isAnnual, setIsAnnual] = useState(defaultIsAnnual(intervalParam));
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const product = STRIPE_PRODUCTS[packId as keyof typeof STRIPE_PRODUCTS] || STRIPE_PRODUCTS['zanmi_plus'];
    const isSubscriptionPlan = product.mode === 'subscription';
    const ui = PLAN_UI[packId] ?? PLAN_UI['zanmi_plus'];

    const bfApplies = bfLive && isAnnual;

    const getCalculatedPrice = () => {
        if (isAnnual && bfApplies) {
            // Black Friday: $119.88 (12 x $9.99) -> $99/yr -> $89.10 for the first year, 26% off in total
            return {
                amount: bf.blackFriday,
                period: ' first year',
                annualTotal: `${bf.totalPercentOff}% off in total, you save ${bf.totalSaved}`,
                billedText: `Black Friday: ${bf.blackFriday} for your first year, then ${bf.annual}/year`,
                percent: `${bf.totalPercentOff}%`,
                savingsText: `Save ${bf.totalSaved} compared to paying monthly for a year.`,
                regVsDiscount: `${bf.monthlyYear} (12 × $9.99) → ${bf.annual}/yr → ${bf.blackFriday} with Black Friday. Offer ends ${BLACK_FRIDAY_END_LABEL}.`
            };
        }
        if (isAnnual) {
            // Annual: $99/yr (~$8.25/mo, saves ~17% vs $9.99/mo x 12 = $119.88)
            return {
                amount: '$99',
                period: '/yr',
                annualTotal: 'Save 17% ($20.88 vs $9.99/mo)',
                billedText: '~$8.25/mo, billed yearly',
                percent: '17%',
                savingsText: 'Save $20.88/year compared to monthly billing.',
                regVsDiscount: '~$8.25/mo, billed yearly. $9.99 × 12 is $119.88.'
            };
        } else {
            // Monthly: $9.99/mo (standard rate)
            return {
                amount: '$9.99',
                period: '/mo',
                annualTotal: undefined,
                billedText: 'Billed monthly ($9.99/mo)',
                percent: '0%',
                savingsText: '',
                regVsDiscount: ''
            };
        }
    };
    const price = getCalculatedPrice();

    useEffect(() => {
        if (status === 'unauthenticated') {
            const currentSearch = typeof window !== 'undefined' ? window.location.search : '';
            const fullTarget = `/checkout${currentSearch}`;
            router.replace(`/auth/login?mode=signup&callbackUrl=${encodeURIComponent(fullTarget)}`);
        }
    }, [status, router]);

    const handleCheckout = async () => {
        if (status === 'unauthenticated' || !session) {
            const currentSearch = typeof window !== 'undefined' ? window.location.search : '';
            const fullTarget = `/checkout${currentSearch}`;
            router.push(`/auth/login?mode=signup&callbackUrl=${encodeURIComponent(fullTarget)}`);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const res = await fetch('/api/stripe/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    packId: 'zanmi_plus', 
                    isAnnual: isAnnual,
                    // Only sent while the offer is live; the server re-checks the code, the plan and the end time.
                    ...(bfLive ? { discountCode: BLACK_FRIDAY_CODE } : {}),
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to start checkout');
            if (data.url) {
                window.location.href = data.url;
            }
        } catch (e: any) {
            setError(e.message || 'Something went wrong. Please try again.');
            setLoading(false);
        }
    };

    if (status === 'unauthenticated') {
        return (
            <div className="min-h-screen bg-[#0d0a0b] flex flex-col items-center justify-center gap-4 text-white">
                <Loader2 size={32} className="text-accent-primary animate-spin" />
                <p className="text-xs uppercase tracking-widest text-white/50 font-bold">Redirecting to Sign Up…</p>
            </div>
        );
    }

    return (
        <main className="min-h-screen bg-[#0d0a0b] text-white flex flex-col">
            {/* Ambient glows */}
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                <div
                    className="absolute top-[-20%] right-[-10%] w-[70vw] h-[70vw] rounded-full blur-[160px] opacity-40"
                    style={{ background: `radial-gradient(circle, ${ui.glowColor} 0%, transparent 70%)` }}
                />
                <div className="absolute bottom-[-10%] left-[-10%] w-[55vw] h-[55vw] rounded-full blur-[140px] opacity-25"
                    style={{ background: `radial-gradient(circle, rgba(196,98,106,0.08) 0%, transparent 70%)` }}
                />
            </div>

            {/* Header */}
            <motion.header
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="relative z-10 flex items-center justify-between px-4 sm:px-10 py-4 sm:py-5 border-b border-white/5 gap-4"
            >
                <Link
                    href="/app/chat"
                    className="flex items-center gap-2 text-white/40 hover:text-white transition-colors group shrink-0"
                >
                    <div className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center group-hover:border-white/30 transition-colors">
                        <ArrowLeft size={14} />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline-block">Back to chat</span>
                </Link>

                {/* Logo */}
                <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs sm:text-sm font-black uppercase tracking-[0.35em] text-white/40 font-display">✦ Zanmi</span>
                </div>

                {/* Secure badge */}
                <div className="flex items-center gap-1.5 text-white/40 shrink-0">
                    <ShieldCheck size={14} className="text-emerald-400 shrink-0" />
                    <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline-block">Secure Checkout</span>
                </div>
            </motion.header>

            {/* Body — Single Card */}
            <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-4 sm:py-12 overflow-x-hidden">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                    className="w-full max-w-lg"
                >
                    <div
                        className="rounded-[2.5rem] p-8 sm:p-10 border border-white/10 space-y-7 shadow-2xl"
                        style={{
                            background: 'linear-gradient(160deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.015) 100%)',
                            backdropFilter: 'blur(24px)',
                        }}
                    >
                        {/* Title & Badge Header */}
                        <div className="text-center space-y-3 pb-6 border-b border-white/8">
                            {ui.badge && (
                                <span
                                    className="inline-block text-[9px] font-black uppercase tracking-[0.35em] px-3.5 py-1 rounded-full border"
                                    style={{ color: ui.color, borderColor: `${ui.color}40`, background: `${ui.color}15` }}
                                >
                                    {ui.badge}
                                </span>
                            )}
                            <h1 className="text-3xl font-display italic text-white/95">
                                {product.name}
                            </h1>

                            <div className="pt-2 flex flex-col items-center justify-center">
                                {bfApplies && (
                                    <div className="flex items-baseline justify-center gap-3 mb-1 text-white/40">
                                        <span className="text-lg line-through decoration-white/40">{bf.monthlyYear}</span>
                                        <span className="text-lg line-through decoration-white/40">{bf.annual}</span>
                                    </div>
                                )}
                                <div className="flex items-baseline justify-center gap-2">
                                    <span className="text-4xl font-black tracking-tight" style={{ color: ui.color }}>
                                        {price.amount}
                                    </span>
                                    {price.period && (
                                        <span className="text-sm font-semibold text-white/40">{price.period}</span>
                                    )}
                                </div>
                                
                                {price.annualTotal ? (
                                    <div className="mt-1 space-y-0.5">
                                        <p className="text-xs font-bold text-rose-300 tracking-wide">
                                            {price.billedText}
                                        </p>
                                        <p className="text-[10px] text-white/40">
                                            {price.annualTotal}. {price.regVsDiscount}
                                        </p>
                                    </div>
                                ) : (
                                    <p className="text-xs text-white/35 mt-1 font-medium">
                                        {price.billedText}
                                    </p>
                                )}
                            </div>
                        </div>

                        {bfRequested && (
                            <p className="text-xs text-center rounded-xl px-4 py-3 border border-rose-400/30 bg-rose-500/10 text-rose-200 font-medium">
                                {!bfLive
                                    ? `The Black Friday offer ended ${BLACK_FRIDAY_END_LABEL}. Annual is ${bf.annual}/year.`
                                    : bfApplies
                                        ? `Black Friday code ${BLACK_FRIDAY_CODE} applied: ${bf.blackFriday} for your first year. Ends ${BLACK_FRIDAY_END_LABEL}.`
                                        : `Black Friday is for the annual plan. Switch to annual to get ${bf.blackFriday} for your first year.`}
                            </p>
                        )}

                        {/* What you're getting — EXPANDED FULL LIST */}
                        <div className="space-y-3">
                            <p className="text-[10px] font-black uppercase tracking-[0.25em] text-white/30 mb-3">WHAT YOU GET</p>
                            <div className="space-y-3">
                                {ui.features.map(f => (
                                    <div key={f} className="flex items-center gap-3">
                                        <div
                                            className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                                            style={{ background: `${ui.color}25` }}
                                        >
                                            <Check size={10} style={{ color: ui.color }} strokeWidth={3} />
                                        </div>
                                        <span className="text-sm text-white/80 font-medium">{f}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Billing Cycle Selector */}
                        {isSubscriptionPlan && (
                            <div className="space-y-3 pt-3 border-t border-white/8">
                                <p className="text-[10px] font-black uppercase tracking-[0.25em] text-white/30">SELECT BILLING PERIOD</p>
                                <div className="grid grid-cols-2 p-1.5 rounded-2xl bg-white/5 border border-white/10 gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setIsAnnual(true)}
                                        className={cn(
                                            "py-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all text-center cursor-pointer flex flex-col items-center justify-center gap-0.5",
                                            isAnnual 
                                                ? "bg-gradient-to-r from-rose-600 via-amber-600 to-rose-600 text-white shadow-lg font-bold"
                                                : "text-white/40 hover:text-white hover:bg-white/5"
                                        )}
                                    >
                                        <span>{bfLive ? `Annual Plan (Black Friday, ${bf.totalPercentOff}% off)` : 'Annual Plan (Save 17%)'}</span>
                                        <span className="text-[8px] font-medium opacity-90">
                                            {bfLive ? `${bf.blackFriday} first year · then ${bf.annual}/yr` : '$99/yr · ~$8.25/mo'}
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsAnnual(false)}
                                        className={cn(
                                            "py-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all text-center cursor-pointer flex flex-col items-center justify-center gap-0.5",
                                            !isAnnual 
                                                ? "bg-gradient-to-r from-rose-600 via-amber-600 to-rose-600 text-white shadow-lg font-bold"
                                                : "text-white/40 hover:text-white hover:bg-white/5"
                                        )}
                                    >
                                        <span>Monthly Plan</span>
                                        <span className="text-[8px] font-medium opacity-90">
                                            $9.99 / mo
                                        </span>
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Error */}
                        {error && (
                            <motion.p
                                initial={{ opacity: 0, y: -6 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-center font-medium"
                            >
                                {error}
                            </motion.p>
                        )}

                        {/* CTA */}
                        <button
                            onClick={handleCheckout}
                            disabled={loading}
                            className="w-full py-5 rounded-2xl font-black uppercase tracking-[0.18em] text-[11px] text-white transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-3 cursor-pointer"
                            style={{
                                background: `linear-gradient(135deg, ${ui.color} 0%, ${ui.color}cc 100%)`,
                                boxShadow: `0 16px 48px ${ui.color}35`,
                            }}
                        >
                            {loading ? (
                                <>
                                    <Loader2 size={14} className="animate-spin" />
                                    Connecting to Stripe…
                                </>
                            ) : (
                                <>
                                    <ShieldCheck size={14} />
                                    {bfApplies ? `Continue with ${bf.blackFriday} for year one` : isAnnual ? 'Continue with $99/year' : 'Continue with $9.99/month'}
                                </>
                            )}
                        </button>

                        {/* Trust Signals & Legal Note */}
                        <div className="pt-2 space-y-2 border-t border-white/5">
                            {[
                                'Powered by Stripe — bank-level security',
                                product.mode === 'subscription' ? 'Cancel anytime, no questions asked' : 'One-time charge, no recurring fees',
                                '256-bit SSL encryption',
                            ].map(t => (
                                <div key={t} className="flex items-center justify-center gap-2 text-white/30">
                                    <ShieldCheck size={11} className="shrink-0" />
                                    <span className="text-[11px]">{t}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </motion.div>
            </div>

            {/* Footer */}
            <footer className="relative z-10 py-6 text-center border-t border-white/5">
                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/15">
                    ✦ Zanmi · Secure Payments via Stripe
                </p>
            </footer>
        </main>
    );
}

export default function CheckoutPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-[#0d0a0b] flex items-center justify-center">
                <Loader2 size={28} className="text-accent-primary animate-spin" />
            </div>
        }>
            <CheckoutContent />
        </Suspense>
    );
}
