"use client";

import React, { useEffect, useState, Suspense } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { fbTrack } from '@/components/analytics/MetaPixel';

type Status = 'open' | 'complete' | 'expired' | 'loading' | 'error';

function CompleteContent() {
    const searchParams = useSearchParams();
    const sessionId = searchParams.get('session_id');
    const packId = searchParams.get('pack');
    const [status, setStatus] = useState<Status>('loading');

    useEffect(() => {
        if (!sessionId) { setStatus('error'); return; }

        fetch(`/api/stripe/session-status?session_id=${sessionId}`)
            .then(r => r.json())
            .then(data => {
                setStatus(data.status ?? 'error');
                if (data.status === 'complete') {
                    fbTrack(data.mode === 'subscription' ? 'Subscribe' : 'Purchase',
                        data.amount_total != null ? { value: data.amount_total / 100, currency: (data.currency || 'usd').toUpperCase() } : {},
                        sessionId);
                }
            })
            .catch(() => setStatus('error'));
    }, [sessionId]);

    return (
        <main className="min-h-screen bg-[#0d0a0b] text-white flex items-center justify-center p-6">
            <div className="fixed inset-0 pointer-events-none">
                <div className="absolute top-[-10%] right-[-10%] w-[60vw] h-[60vw] rounded-full bg-accent-primary/5 blur-[120px]" />
                <div className="absolute bottom-[-10%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-accent-warm/5 blur-[100px]" />
            </div>

            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 28 }}
                className="relative z-10 w-full max-w-md text-center space-y-8"
            >
                {/* Icon */}
                <div className="flex justify-center">
                    {status === 'loading' && (
                        <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
                            <Loader2 size={32} className="text-accent-primary animate-spin" />
                        </div>
                    )}
                    {status === 'complete' && (
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                            className="w-20 h-20 rounded-full bg-accent-primary/10 border border-accent-primary/30 flex items-center justify-center"
                        >
                            <CheckCircle size={36} className="text-accent-primary" />
                        </motion.div>
                    )}
                    {(status === 'expired' || status === 'error' || status === 'open') && (
                        <div className="w-20 h-20 rounded-full bg-danger/10 border border-danger/30 flex items-center justify-center">
                            <XCircle size={36} className="text-danger" />
                        </div>
                    )}
                </div>

                {/* Message */}
                <div className="space-y-3">
                    {status === 'loading' && (
                        <>
                            <h1 className="text-2xl font-display italic">Confirming your access…</h1>
                            <p className="text-sm text-white/40">Just a moment while we verify your payment.</p>
                        </>
                    )}
                    {status === 'complete' && (
                        <>
                            <h1 className="text-3xl font-display italic text-white">
                                Welcome to<br />
                                <span className="text-accent-primary">the inner circle.</span>
                            </h1>
                            <p className="text-sm text-white/50 leading-relaxed">
                                Your{' '}
                                <span className="text-white/80 font-semibold capitalize">{packId?.replace('_', ' ')}</span>
                                {' '}is now active. Your companion is waiting.
                            </p>
                        </>
                    )}
                    {status === 'expired' && (
                        <>
                            <h1 className="text-2xl font-display italic">Session Expired</h1>
                            <p className="text-sm text-white/40 leading-relaxed">
                                This payment session has expired. Please try again.
                            </p>
                        </>
                    )}
                    {(status === 'error' || status === 'open') && (
                        <>
                            <h1 className="text-2xl font-display italic">Something went wrong</h1>
                            <p className="text-sm text-white/40 leading-relaxed">
                                We couldn't verify your payment. If you were charged, please contact support.
                            </p>
                        </>
                    )}
                </div>

                {/* CTA */}
                {status === 'complete' && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                    >
                        <Link
                            href="/app/chat"
                            className="inline-block px-10 py-4 rounded-full bg-accent-primary text-white font-black uppercase tracking-[0.15em] text-[11px] shadow-[0_15px_40px_rgba(196,98,106,0.35)] hover:scale-[1.03] active:scale-[0.98] transition-all"
                        >
                            Enter Zanmi →
                        </Link>
                    </motion.div>
                )}
                {(status === 'expired' || status === 'error' || status === 'open') && (
                    <Link
                        href="/app/chat"
                        className="inline-block px-8 py-3.5 rounded-full border border-white/15 text-white/60 font-black uppercase tracking-widest text-[10px] hover:border-white/30 hover:text-white transition-all"
                    >
                        Back to Chat
                    </Link>
                )}

                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/15">✦ Zanmi</p>
            </motion.div>
        </main>
    );
}

export default function CheckoutCompletePage() {
    return (
        <Suspense fallback={
            <main className="min-h-screen bg-[#0d0a0b] flex items-center justify-center">
                <Loader2 size={28} className="text-accent-primary animate-spin" />
            </main>
        }>
            <CompleteContent />
        </Suspense>
    );
}
