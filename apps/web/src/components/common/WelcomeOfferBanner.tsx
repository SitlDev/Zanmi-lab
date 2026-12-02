"use client";
import { useIsStoreApp } from '@/lib/store-app-client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Sparkles, Clock, X, ArrowRight } from 'lucide-react';
import { isAdminEmail } from '@/lib/admins';
import { useUserStore } from '@/hooks/useUserStore';

function WelcomeOfferBannerWeb() {
    const { data: session } = useSession();
    const { planId: storePlanId, createdAt: dbCreatedAt, userId: storeUserId } = useUserStore();
    const [timeLeft, setTimeLeft] = useState<{ hours: number; minutes: number; seconds: number } | null>(null);
    const [dismissed, setDismissed] = useState(false);

    useEffect(() => {
        if (!session?.user) return;
        const user = session.user as any;
        const userId = user?.id || storeUserId;
        const planId = storePlanId || user?.plan_id || 'signal';
        const isAdmin = user?.email ? isAdminEmail(user.email) : false;

        // Zanmi+ subscribers and admins don't need introductory discount banners
        if (planId === 'soulmate' || isAdmin) {
            setTimeLeft(null);
            return;
        }

        // Calculate 24h timer based on user.created_at in database, with persistent per-user localStorage fallback
        let createdAtMs: number = 0;
        if (dbCreatedAt) {
            createdAtMs = new Date(dbCreatedAt).getTime();
        }

        if (!createdAtMs || isNaN(createdAtMs)) {
            const storageKey = userId ? `zanmi_welcome_offer_created_at_${userId}` : 'zanmi_welcome_offer_created_at';
            try {
                const stored = localStorage.getItem(storageKey);
                if (stored && !isNaN(Number(stored))) {
                    createdAtMs = Number(stored);
                } else {
                    createdAtMs = Date.now();
                    localStorage.setItem(storageKey, String(createdAtMs));
                }
            } catch (e) {
                createdAtMs = Date.now();
            }
        } else if (userId) {
            try {
                localStorage.setItem(`zanmi_welcome_offer_created_at_${userId}`, String(createdAtMs));
            } catch (e) {}
        }

        const expiresAt = createdAtMs + 24 * 60 * 60 * 1000;

        const updateTimer = () => {
            const now = Date.now();
            const diff = expiresAt - now;

            if (diff <= 0) {
                setTimeLeft(null);
            } else {
                const hours = Math.floor(diff / (1000 * 60 * 60));
                const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                const seconds = Math.floor((diff % (1000 * 60)) / 1000);
                setTimeLeft({ hours, minutes, seconds });
            }
        };

        updateTimer();
        const interval = setInterval(updateTimer, 1000);
        return () => clearInterval(interval);
    }, [session, storePlanId, dbCreatedAt, storeUserId]);

    if (dismissed || !timeLeft) return null;

    const pad = (n: number) => n.toString().padStart(2, '0');

    return (
        <div className="relative z-50 bg-gradient-to-r from-rose-950 via-purple-950 to-amber-950 border-b border-amber-500/30 px-4 py-2 text-white shadow-xl shrink-0">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
                <a 
                    href="/checkout?interval=annual"
                    className="flex items-center gap-2.5 hover:opacity-90 transition-opacity cursor-pointer"
                >
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
                        <Sparkles size={10} className="animate-pulse" />
                        <span>🎁 Save 17% with Annual</span>
                    </span>
                    <span className="font-medium text-white/90 hidden sm:inline">
                        Unlock Zanmi+ Annual for just <strong className="text-amber-300 font-bold">~$8.25/mo ($99/yr)</strong> — Save 17%!
                    </span>
                </a>

                <div className="flex items-center gap-4">
                    {/* Live Countdown Timer */}
                    <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-amber-300 bg-black/40 px-2.5 py-1 rounded-lg border border-amber-500/30">
                        <Clock size={12} className="animate-spin text-amber-400" />
                        <span>Ends in: {pad(timeLeft.hours)}h {pad(timeLeft.minutes)}m {pad(timeLeft.seconds)}s</span>
                    </div>

                    <a
                        href="/checkout?interval=annual"
                        className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:brightness-110 text-black font-black text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 shadow-lg shadow-amber-500/20 cursor-pointer"
                    >
                        <span>Unlock Annual</span>
                        <ArrowRight size={12} />
                    </a>

                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            setDismissed(true);
                        }}
                        className="text-white/50 hover:text-white transition-colors cursor-pointer p-1"
                        title="Dismiss banner"
                    >
                        <X size={14} />
                    </button>
                </div>
            </div>
        </div>
    );
}

/** The offer links to web checkout, so the store app never shows it. */
export function WelcomeOfferBanner() {
    const storeApp = useIsStoreApp();
    if (storeApp) return null;
    return <WelcomeOfferBannerWeb />;
}
