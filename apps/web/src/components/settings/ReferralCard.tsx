"use client";

import React, { useEffect, useState } from 'react';
import { Check, Copy, Gift, Loader2 } from 'lucide-react';
import { getMyReferralSummary } from '@/actions/referrals';
import type { ReferralSummary } from '@/lib/referrals';

export function ReferralCard() {
    const [summary, setSummary] = useState<ReferralSummary | null>(null);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        let alive = true;
        getMyReferralSummary().then((res) => {
            if (!alive) return;
            if (res.success) setSummary(res.summary);
            else setError(res.error);
        }).catch(() => alive && setError('Could not load your invite link right now.'));
        return () => { alive = false; };
    }, []);

    const copy = async () => {
        if (!summary) return;
        try {
            await navigator.clipboard.writeText(summary.link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setError('Copy did not work. Select the link and copy it by hand.');
        }
    };

    return (
        <div className="p-6 rounded-[2rem] bg-surface/30 border border-border flex flex-col gap-4">
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-accent-primary/10 flex items-center justify-center text-accent-primary shrink-0">
                    <Gift size={20} />
                </div>
                <div>
                    <h3 className="text-heading font-display">Invite a friend: earn a free month of Zanmi+</h3>
                    <p className="text-small text-text-secondary">
                        Every friend who joins through your link and subscribes to Zanmi+ earns you one free month of Zanmi+.
                        Once their first payment goes through, it comes off your next invoice.
                        On an annual plan, that is your renewal. Up to {summary?.cap ?? 10} free months.
                    </p>
                </div>
            </div>

            {!summary && !error && (
                <div className="flex items-center gap-2 text-small text-text-secondary"><Loader2 size={16} className="animate-spin" /> Loading your link…</div>
            )}

            {summary && (
                <>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <input
                            readOnly
                            value={summary.link}
                            onFocus={(e) => e.currentTarget.select()}
                            aria-label="Your invite link"
                            className="flex-1 min-w-0 bg-bg-primary border border-border rounded-2xl px-4 py-3 text-sm font-mono outline-none focus:border-accent-primary"
                        />
                        <button
                            type="button"
                            onClick={copy}
                            className="bg-accent-primary hover:bg-accent-secondary text-white px-5 py-3 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all"
                        >
                            {copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy link</>}
                        </button>
                    </div>
                    <p className="text-[11px] text-text-secondary">
                        Your code: <span className="font-mono font-bold tracking-widest">{summary.code}</span>
                        {' · '}{summary.signedUp} signed up · {summary.rewarded} of {summary.cap} rewards earned
                    </p>
                </>
            )}

            {error && <p className="text-xs font-bold px-4 py-2 rounded-xl bg-danger/10 text-danger">{error}</p>}
        </div>
    );
}
