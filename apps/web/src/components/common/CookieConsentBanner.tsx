"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, Cookie, X } from 'lucide-react';

export function CookieConsentBanner() {
    const [visible, setVisible] = useState(false);
    const pathname = usePathname();

    useEffect(() => {
        try {
            const consent = localStorage.getItem('zanmi_privacy_consent');
            if (!consent) {
                setVisible(true);
            }
        } catch (e) {
            // Ignore localStorage errors
        }
    }, []);

    // "Accept" also allows ad measurement (Meta Pixel). Closing or "Essential only" keeps just the sign-in cookies.
    const save = (choice: 'accepted' | 'essential') => {
        try {
            localStorage.setItem('zanmi_privacy_consent', choice + '_' + new Date().toISOString());
            document.cookie = `zanmi_ad_consent=${choice === 'accepted' ? '1' : '0'}; path=/; max-age=31536000; samesite=lax; secure`;
            window.dispatchEvent(new Event('zanmi-consent'));
        } catch (e) {}
        setVisible(false);
    };
    const handleAccept = () => save('accepted');
    const handleEssential = () => save('essential');

    // The admin console isn't customer-facing; the consent prompt only gets in the way there.
    if (!visible || pathname?.startsWith('/admin')) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 50 }}
                role="region"
                aria-label="Cookie consent"
                className="fixed bottom-0 left-0 right-0 md:bottom-4 md:left-auto md:right-6 md:max-w-md z-50 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:p-5 rounded-t-2xl md:rounded-[2rem] bg-bg-elevated/95 border-t md:border border-white/15 shadow-[0_-10px_40px_rgba(0,0,0,0.5)] md:shadow-[0_20px_50px_rgba(0,0,0,0.6)] backdrop-blur-2xl text-text-primary space-y-2.5 md:space-y-4"
            >
                <div className="hidden md:flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-accent-primary/20 border border-accent-primary/30 flex items-center justify-center text-accent-primary shrink-0">
                            <Cookie size={18} />
                        </div>
                        <div>
                            <h4 className="font-bold text-xs text-white flex items-center gap-1.5">
                                Privacy & Cookie Consent
                                <ShieldCheck size={14} className="text-emerald-400" />
                            </h4>
                            <p className="text-[11px] text-text-muted">GDPR & ePrivacy Directive Disclosure</p>
                        </div>
                    </div>

                    <button
                        onClick={handleEssential}
                        className="text-text-muted hover:text-white transition-colors p-1"
                        aria-label="Close banner"
                    >
                        <X size={16} />
                    </button>
                </div>

                <p className="md:hidden text-xs text-text-secondary leading-snug">
                    We use essential cookies to keep you signed in, and the Meta Pixel only if you accept. We never sell your data.{" "}
                    <Link href="/privacy" className="underline underline-offset-2 hover:text-accent-primary">Privacy</Link>
                </p>

                <p className="hidden md:block text-[11px] text-text-secondary leading-relaxed">
                    Zanmi uses essential cookies to keep you signed in. If you accept, we also use the Meta Pixel to measure our ads. We do <strong className="text-white">not</strong> sell your data or share your conversations.
                </p>

                <div className="flex items-center justify-end md:justify-between gap-2 md:gap-3 md:pt-1">
                    <div className="hidden md:flex items-center gap-3 text-[10px] text-text-muted font-bold uppercase tracking-wider">
                        <Link href="/privacy" className="hover:text-accent-primary transition-colors">Privacy Policy</Link>
                        <span>•</span>
                        <Link href="/terms" className="hover:text-accent-primary transition-colors">Terms of Service</Link>
                    </div>

                    <button
                        onClick={handleEssential}
                        className="py-2 px-3 text-[10px] text-text-muted font-bold uppercase tracking-wider hover:text-white transition-colors"
                    >
                        Essential only
                    </button>
                    <button
                        onClick={handleAccept}
                        className="py-2 px-5 rounded-full bg-gradient-to-tr from-accent-primary to-accent-secondary text-white text-xs font-black uppercase tracking-wider shadow-lg hover:scale-105 active:scale-95 transition-all"
                    >
                        Accept & Continue
                    </button>
                </div>
            </motion.div>
        </AnimatePresence>
    );
}
