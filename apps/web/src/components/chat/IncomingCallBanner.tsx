"use client";

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Phone, PhoneOff } from 'lucide-react';

/** Ringing banner shown when the companion starts a call mid-chat. Auto-dismisses after 30s. */
export function IncomingCallBanner({
    open,
    companionName,
    avatarUrl,
    onAnswer,
    onDecline,
}: {
    open: boolean;
    companionName: string;
    avatarUrl?: string | null;
    onAnswer: () => void;
    onDecline: () => void;
}) {
    useEffect(() => {
        if (!open) return;
        const t = setTimeout(onDecline, 30_000);
        try { navigator.vibrate?.([300, 200, 300]); } catch {}
        return () => clearTimeout(t);
    }, [open, onDecline]);

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    initial={{ y: -80, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -80, opacity: 0 }}
                    role="alertdialog"
                    aria-label={`${companionName} is calling`}
                    className="fixed top-4 left-1/2 -translate-x-1/2 z-[9000] w-[min(92vw,420px)] rounded-lg border border-border bg-bg-elevated shadow-modal px-4 py-3 flex items-center gap-3"
                >
                    <div className="relative shrink-0">
                        <span className="absolute inset-0 rounded-full bg-accent-primary/40 animate-ping" />
                        {avatarUrl ? (
                            <img src={avatarUrl} alt="" className="relative w-11 h-11 rounded-full object-cover" />
                        ) : (
                            <div className="relative w-11 h-11 rounded-full bg-accent-primary/30" />
                        )}
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-text-primary truncate">{companionName}</div>
                        <div className="text-xs text-text-secondary">is calling you…</div>
                    </div>
                    <button onClick={onDecline} aria-label="Decline" className="w-10 h-10 rounded-full bg-danger text-white flex items-center justify-center">
                        <PhoneOff size={18} />
                    </button>
                    <button onClick={onAnswer} aria-label="Answer" className="w-10 h-10 rounded-full bg-success text-white flex items-center justify-center">
                        <Phone size={18} />
                    </button>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
