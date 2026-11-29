"use client";

import React, { useState } from 'react';
import { Gift, Loader2 } from 'lucide-react';
import { redeemPromoCode } from '@/actions/abundance';
import { useUserStore } from '@/hooks/useUserStore';
import { cn } from '@/lib/utils';

export function PromoCodeRedeemer() {
    const [code, setCode] = useState('');
    const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
    const [message, setMessage] = useState('');
    const syncAbundance = useUserStore((s) => s.syncAbundance);

    const handleRedeem = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!code.trim()) return;

        setStatus('loading');
        setMessage('');

        try {
            const res = await redeemPromoCode(code.trim().toUpperCase());
            if (res.success) {
                setStatus('success');
                setMessage((res as any).message || 'Promo code redeemed successfully!');
                setCode('');
                await syncAbundance(); // Refresh user state (credits/plan)
            } else {
                setStatus('error');
                setMessage(res.error || 'Failed to redeem promo code');
            }
        } catch (err: any) {
            setStatus('error');
            setMessage(err.message || 'An unexpected error occurred');
        }
    };

    return (
        <form onSubmit={handleRedeem} className="p-8 rounded-[3rem] bg-surface/30 border border-border flex flex-col items-center gap-6 text-center">
            <div className="w-16 h-16 rounded-full bg-accent-primary/10 flex items-center justify-center text-accent-primary mb-2">
                <Gift size={32} />
            </div>
            <div className="space-y-2">
                <h3 className="text-heading font-display">Redeem Promo Code</h3>
                <p className="text-small text-text-secondary">Have a gift code? Enter it below to claim your credits or plan upgrade.</p>
            </div>
            
            <div className="w-full max-w-sm space-y-4">
                <div className="relative">
                    <input
                        type="text"
                        placeholder="ENTER CODE"
                        value={code}
                        onChange={(e) => {
                            setCode(e.target.value.toUpperCase());
                            if (status !== 'idle') setStatus('idle');
                        }}
                        disabled={status === 'loading'}
                        className="w-full bg-bg-primary border border-border rounded-2xl px-6 py-4 text-center font-mono font-bold tracking-[0.2em] outline-none focus:border-accent-primary disabled:opacity-50"
                    />
                </div>
                
                <button
                    type="submit"
                    disabled={status === 'loading' || !code.trim()}
                    className="w-full bg-accent-primary hover:bg-accent-secondary text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                    {status === 'loading' ? (
                        <><Loader2 size={18} className="animate-spin" /> Redeeming...</>
                    ) : 'Redeem Code'}
                </button>

                {message && (
                    <p className={cn(
                        "text-xs font-bold px-4 py-2 rounded-xl text-center",
                        status === 'success' ? "bg-emerald-500/10 text-emerald-400" : "bg-danger/10 text-danger"
                    )}>
                        {message}
                    </p>
                )}
            </div>
        </form>
    );
}
