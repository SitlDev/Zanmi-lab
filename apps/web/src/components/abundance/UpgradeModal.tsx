"use client";
import { useIsStoreApp } from '@/lib/store-app-client';
import { StoreMembershipNotice } from '@/components/store-app/StoreMembershipNotice';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Check, X, Lock, Sparkles, Mic, Eye, Image as ImageIcon } from 'lucide-react';
import type { UpgradeReason } from '@/lib/upgrade';
import { cn } from '@/lib/utils';
import { purchaseSyncPack, submitBugReport } from '@/actions/abundance';
import { useUserStore } from '@/hooks/useUserStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { usePricingCohort } from '@/hooks/usePricingCohort';
import { DisclaimerBanner } from '@/components/ui/DisclaimerBanner';

interface UpgradeModalProps {
    isOpen: boolean;
    onClose: () => void;
    /** true = user hit a phase paywall; false (default) = daily credits depleted */
    isPhaseGate?: boolean;
    /** true = user tried to open voice without a voice-capable plan */
    isVoiceGate?: boolean;
    /** true = user tried to open live vision without a vision-capable plan */
    isVisionGate?: boolean;
    /** true = user tried to request or view explicit/NSFW images */
    isExplicitGate?: boolean;
    /** Why the modal opened; drives the tailored header copy. Takes precedence over the boolean flags. */
    reason?: UpgradeReason;
}

const PLANS = [
    {
        id: 'zanmi_plus' as const,
        name: 'Zanmi+',
        price: '$9.99',
        period: '/mo',
        badge: 'Includes Everything',
        features: [
            'Unlimited Photos of Your Companion',
            'Fewer Limits for Adults 25+ (Private & Judgment-Free)',
            'Unlimited Expressive Voice Calls (Web & Mobile)',
            'Zanmi Live Vision (Real-Time Camera Stream)',
            'Unlimited AI Image Generation & Vision',
            'Smart Toy & Haptic Sync Included',
            'Custom Backstory & SillyTavern Importer',
            'Cancel anytime, instant activation',
        ],
        highlight: true,
    }
];

function UpgradeModalWeb({ isOpen, onClose, isPhaseGate: isPhaseGateProp = false, isVoiceGate: isVoiceGateProp = false, isVisionGate: isVisionGateProp = false, isExplicitGate: isExplicitGateProp = false, reason }: UpgradeModalProps) {
    const isPhotoLimitGate = reason === 'photo_limit';
    const isVisionGate = reason ? reason === 'vision' : isVisionGateProp;
    const isVoiceGate = reason ? reason === 'voice' : isVoiceGateProp;
    const isPhaseGate = reason ? reason === 'stage' : isPhaseGateProp;
    const isExplicitGate = reason ? reason === 'explicit' : isExplicitGateProp;
    const { cohort, pricing: cohortPricing } = usePricingCohort();
    const [purchasing, setPurchasing] = useState<string | null>(null);
    const [purchaseError, setPurchaseError] = useState<string | null>(null);
    const [isAnnual, setIsAnnual] = useState(true);

    // Bug comments state
    const [bugComment, setBugComment] = useState('');
    const [submittingBug, setSubmittingBug] = useState(false);
    const [bugSuccess, setBugSuccess] = useState<string | null>(null);
    const [bugError, setBugError] = useState<string | null>(null);

    const { planId, is_admin } = useUserStore();
    const { name: partnerName } = useRelationshipStore();
    const isAlreadyPaidOrAdmin = (planId && planId !== 'signal') || is_admin;
    if (isAlreadyPaidOrAdmin) return null;

    const handlePurchase = async (_packId?: string) => {
        if (isAnnual) {
            window.location.href = '/checkout?pack=zanmi_plus&interval=annual';
        } else {
            window.location.href = '/checkout?pack=zanmi_plus&interval=monthly';
        }
    };

    const handleBugSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!bugComment.trim()) return;
        setSubmittingBug(true);
        setBugError(null);
        setBugSuccess(null);
        try {
            const res = await submitBugReport(bugComment);
            if (res.success) {
                setBugSuccess(`Feedback sent! +${res.bonusCredits} messages & +${res.bonusImages} vision credit added.`);
                setBugComment('');
                await useUserStore.getState().syncAbundance();
            } else {
                setBugError(res.error || 'Failed to submit bug report.');
            }
        } catch (e: any) {
            setBugError(e?.message || 'Connection issue. Try again.');
        } finally {
            setSubmittingBug(false);
        }
    };

    const handleClose = () => {
        if (typeof window !== 'undefined') {
            if (window.scrollX !== 0) window.scrollTo({ left: 0 });
            if (document.documentElement.scrollLeft !== 0) document.documentElement.scrollLeft = 0;
            if (document.body.scrollLeft !== 0) document.body.scrollLeft = 0;
        }
        onClose();
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={handleClose}
                        onTouchEnd={handleClose}
                        className="fixed inset-0 bg-black/60 backdrop-blur-md z-50"
                    />

                    {/* Drawer Clipping Container */}
                    <div className="fixed inset-0 z-50 pointer-events-none overflow-hidden flex justify-end">
                        <motion.div
                            initial={{ x: '100%', opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: '100%', opacity: 0 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                            onClick={(e) => e.stopPropagation()}
                            onTouchEnd={(e) => e.stopPropagation()}
                            className="pointer-events-auto h-full w-full sm:w-[520px] bg-bg-primary border-l border-white/10 flex flex-col shadow-2xl overflow-y-auto relative"
                        >
                            {/* Close button */}
                            <button
                                onClick={handleClose}
                                onTouchEnd={handleClose}
                                className="absolute top-4 right-4 z-10 p-2 rounded-full bg-white/5 hover:bg-white/10 text-text-muted hover:text-white transition-colors cursor-pointer"
                            >
                                <X size={18} />
                            </button>

                        {/* Header */}
                        <div className="px-5 pt-6 pb-4 text-center space-y-2 border-b border-white/10 shrink-0">
                            <div className="flex justify-center">
                                <div className="w-10 h-10 rounded-2xl bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center">
                                    {isPhotoLimitGate
                                        ? <ImageIcon className="text-accent-primary" size={18} />
                                        : isVisionGate
                                        ? <Eye className="text-accent-primary" size={18} />
                                        : isVoiceGate
                                            ? <Mic className="text-accent-primary" size={18} />
                                            : isPhaseGate
                                                ? <Lock className="text-accent-primary" size={18} />
                                                : isExplicitGate
                                                    ? <Lock className="text-accent-primary animate-pulse" size={18} />
                                                    : <Sparkles className="text-accent-primary animate-pulse" size={18} />
                                    }
                                </div>
                            </div>

                            {isPhotoLimitGate ? (
                                <>
                                    <h2 className="text-lg font-display italic text-white">You've used your 5 free photos this month</h2>
                                    <p className="text-text-muted text-[11px] max-w-xs mx-auto leading-relaxed">
                                        Get unlimited photos with <span className="text-accent-primary font-bold">Zanmi+</span>.
                                    </p>
                                </>
                            ) : isVisionGate ? (
                                <>
                                    <h2 className="text-lg font-display italic text-white">See Through {partnerName || 'Her'}'s Eyes</h2>
                                    <p className="text-text-muted text-[11px] max-w-xs mx-auto leading-relaxed">
                                        Real-time camera vision & co-watching require <span className="text-accent-primary font-bold">Zanmi+</span>.
                                    </p>
                                </>
                            ) : isVoiceGate ? (
                                <>
                                    <h2 className="text-lg font-display italic text-white">Hear {partnerName || 'Her'}'s Voice</h2>
                                    <p className="text-text-muted text-[11px] max-w-xs mx-auto leading-relaxed">
                                        Real-time voice calls require <span className="text-accent-primary font-bold">Zanmi+</span>.
                                    </p>
                                </>
                            ) : isPhaseGate ? (
                                <>
                                    <h2 className="text-lg font-display italic text-white">{partnerName || 'Your companion'} wants to get closer</h2>
                                    <p className="text-text-muted text-[11px] max-w-xs mx-auto leading-relaxed">
                                        Unlock the next stage of your relationship with <span className="text-accent-primary font-bold">Zanmi+</span>.
                                    </p>
                                </>
                            ) : isExplicitGate ? (
                                <>
                                    <h2 className="text-lg font-display italic text-white">More intimate photos are a Zanmi+ feature</h2>
                                    <p className="text-text-muted text-[11px] max-w-xs mx-auto leading-relaxed">
                                        More intimate photos of {partnerName || 'your companion'} unlock with <span className="text-accent-primary font-bold">Zanmi+</span>.
                                    </p>
                                </>
                            ) : (
                                <>
                                    <h2 className="text-lg font-display font-bold italic text-white">Zanmi+ Membership Pass</h2>
                                    <p className="text-text-muted text-[11px] max-w-xs mx-auto leading-relaxed">
                                        Fewer limits for adults 25+, unlimited photos, real-time voice calls, live camera vision & haptics. Private and judgment-free.
                                    </p>
                                </>
                            )}
                        </div>

                        {/* Content Body */}
                        <div className="p-4 sm:p-6 space-y-4 flex-1 flex flex-col justify-between">
                            <DisclaimerBanner
                                storageKey="zanmi-purchase-disclaimer"
                                context="Zanmi premium features"
                            />

                            {/* Zanmi+ Tier Card */}
                            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-accent-primary/15 via-bg-secondary/60 to-bg-secondary/40 border border-accent-primary/40 shadow-xl space-y-4 text-left">
                                <div className="flex items-center justify-between">
                                    <span className="text-[9px] font-black uppercase tracking-widest bg-gradient-to-r from-accent-primary to-rose-500 text-white px-2.5 py-0.5 rounded-full shadow-md">
                                        ★ Official Zanmi+ Pass
                                    </span>
                                    <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                                        {isAnnual ? 'Save 17%' : 'Billed monthly'}
                                    </span>
                                </div>

                                {/* Billing Cycle Toggle */}
                                <div className="grid grid-cols-2 p-1 rounded-xl bg-white/5 border border-white/10 gap-1 text-center">
                                    <button
                                        type="button"
                                        onClick={() => setIsAnnual(true)}
                                        className={cn(
                                            "py-2 px-3 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col items-center justify-center",
                                            isAnnual
                                                ? "bg-accent-primary text-white shadow-md font-bold"
                                                : "text-white/40 hover:text-white"
                                        )}
                                    >
                                        <span>Annual (Save 17%)</span>
                                        <span className="text-[8px] font-medium opacity-90">$99/yr · ~$8.25/mo</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsAnnual(false)}
                                        className={cn(
                                            "py-2 px-3 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col items-center justify-center",
                                            !isAnnual
                                                ? "bg-accent-primary text-white shadow-md font-bold"
                                                : "text-white/40 hover:text-white"
                                        )}
                                    >
                                        <span>Monthly</span>
                                        <span className="text-[8px] font-medium opacity-90">$9.99/mo</span>
                                    </button>
                                </div>

                                <div className="flex items-baseline justify-between pt-1">
                                    <div>
                                        <h3 className="font-display font-bold text-xl text-white">Zanmi+ Unlimited</h3>
                                        <p className="text-[10px] text-text-muted">Unlimited photos · Fewer limits for adults 25+</p>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-2xl font-display font-bold text-accent-warm">
                                            {isAnnual ? '$99' : '$9.99'}
                                        </span>
                                        <span className="text-[10px] text-text-muted font-medium">{isAnnual ? ' / yr' : ' / mo'}</span>
                                        <p className="text-[9px] text-text-muted">
                                            {isAnnual ? '~$8.25/mo, billed yearly — Save 17% ($20.88 vs $9.99/mo)' : 'Billed monthly ($9.99/mo)'}
                                        </p>
                                    </div>
                                </div>

                                <ul className="space-y-1.5 text-[11px] text-text-secondary border-t border-white/10 pt-3">
                                    <li className="flex items-center gap-2">
                                        <Check size={13} className="text-accent-primary shrink-0" />
                                        <span><strong>Unlimited photos</strong> of your companion (Zanmi+ exclusive)</span>
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <Check size={13} className="text-accent-primary shrink-0" />
                                        <span><strong>Fewer limits for adults 25+</strong> (private and judgment-free)</span>
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <Check size={13} className="text-accent-primary shrink-0" />
                                        <span><strong>Unlimited Sub-200ms Voice Calls</strong> (Real-time speech)</span>
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <Check size={13} className="text-accent-primary shrink-0" />
                                        <span><strong>Zanmi Live Vision</strong> (Real-time camera perception)</span>
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <Check size={13} className="text-accent-primary shrink-0" />
                                        <span><strong>Smart Toy Haptic Sync</strong> (LELO, Lovense, Kiiroo, We-Vibe, Launch, Keon)</span>
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <Check size={13} className="text-accent-primary shrink-0" />
                                        <span><strong>Unlimited AI Photos & Backstory Tools</strong></span>
                                    </li>
                                </ul>

                                {/* Direct Stripe Checkout Button */}
                                <button
                                    onClick={() => handlePurchase('zanmi_plus')}
                                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-accent-primary via-rose-500 to-accent-primary hover:brightness-110 text-white font-black text-xs uppercase tracking-widest transition-all shadow-lg shadow-accent-primary/25 cursor-pointer flex items-center justify-center gap-2"
                                >
                                    <Zap size={14} className="fill-white" />
                                    <span>
                                        {isAnnual ? 'Continue with $99/year' : 'Continue with $9.99/month'}
                                    </span>
                                </button>
                            </div>

                            {/* Error message */}
                            {purchaseError && (
                                <p className="text-[10px] text-danger text-center font-semibold bg-danger/10 rounded-xl p-2">
                                    {purchaseError}
                                </p>
                            )}

                            {/* Footer */}
                            <div className="pt-2 text-center border-t border-white/10 shrink-0">
                                <p className="text-[9px] font-black text-text-muted uppercase tracking-widest">
                                    🔒 256-Bit Encrypted Stripe Payment · Cancel Anytime in Settings
                                </p>
                            </div>
                        </div>
                    </motion.div>
                    </div>
                </>
            )}
        </AnimatePresence>
    );
}

/** In the store app, upgrades show a "coming soon" notice instead of web checkout (App Store rules). */
export function UpgradeModal(props: UpgradeModalProps) {
    const storeApp = useIsStoreApp();
    if (storeApp) return <StoreMembershipNotice isOpen={props.isOpen} onClose={props.onClose} reason={props.reason} />;
    return <UpgradeModalWeb {...props} />;
}
