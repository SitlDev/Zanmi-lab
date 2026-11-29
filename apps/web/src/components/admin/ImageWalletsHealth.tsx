"use client";

import { AlertCircle, CheckCircle, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
    creditBadge,
    displayNameForImageCreditProvider,
    summarizeImageCreditSnapshot,
    type ImageCreditDashboardSummary,
    type ImageCreditLevel,
    type ImageCreditSnapshot,
    type ImageCreditStatus,
} from '@/lib/image-credit-summary';

const TONE_TEXT: Record<ImageCreditLevel, string> = {
    ok: 'text-emerald-300',
    low: 'text-amber-300',
    empty: 'text-rose-300',
    unknown: 'text-gray-400',
};

const TONE_BORDER: Record<ImageCreditLevel, string> = {
    ok: 'border-emerald-500/40 bg-emerald-500/10',
    low: 'border-amber-500/50 bg-amber-500/15',
    empty: 'border-rose-500/50 bg-rose-500/15',
    unknown: 'border-white/10 bg-white/5',
};

export function imageWalletsSummary(snap: ImageCreditSnapshot | null | undefined): ImageCreditDashboardSummary {
    return summarizeImageCreditSnapshot(snap);
}

export function ImageWalletsNavBadge({
    summary,
}: {
    summary: ImageCreditDashboardSummary;
}) {
    return (
        <div
            className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-2xl border self-start sm:self-auto',
                TONE_BORDER[summary.worst],
            )}
            title={summary.headline}
        >
            {summary.needsAttention ? (
                <AlertCircle size={14} className={TONE_TEXT[summary.worst]} />
            ) : (
                <CheckCircle size={14} className={TONE_TEXT[summary.worst]} />
            )}
            <span className="text-[10px] font-black uppercase tracking-widest text-text-muted">Image wallets</span>
            <span className={cn('text-sm font-bold', TONE_TEXT[summary.worst])}>{summary.shortHeadline}</span>
        </div>
    );
}

export function ImageWalletsBanner({
    summary,
    onRefresh,
    refreshing,
}: {
    summary: ImageCreditDashboardSummary;
    onRefresh: () => void;
    refreshing?: boolean;
}) {
    if (!summary.needsAttention) return null;
    return (
        <div
            className={cn(
                'rounded-2xl border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl',
                TONE_BORDER[summary.worst],
            )}
        >
            <div className="flex items-start gap-3 min-w-0">
                <AlertCircle size={18} className={cn('mt-0.5 flex-shrink-0', TONE_TEXT[summary.worst])} />
                <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/70">Image engine credits</p>
                    <p className={cn('text-sm font-bold leading-snug', TONE_TEXT[summary.worst])}>{summary.headline}</p>
                    {summary.probedAt && (
                        <p className="text-[10px] text-white/50 mt-1">
                            Last check {new Date(summary.probedAt).toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })} PT
                        </p>
                    )}
                </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
                <button
                    type="button"
                    onClick={onRefresh}
                    disabled={refreshing}
                    className="h-9 px-3 rounded-xl border border-white/20 bg-black/40 text-white text-[10px] font-black uppercase tracking-wider hover:bg-white/10 flex items-center gap-2"
                >
                    <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
                    Recheck
                </button>
                <a
                    href="/admin/models"
                    className="h-9 px-3 rounded-xl border border-white/20 bg-black/40 text-white text-[10px] font-black uppercase tracking-wider hover:bg-white/10 flex items-center"
                >
                    AI Models
                </a>
            </div>
        </div>
    );
}

function WalletRow({ status }: { status: ImageCreditStatus }) {
    const badge = creditBadge(status);
    return (
        <div className="flex items-center justify-between gap-3 py-2.5 border-b border-white/5 last:border-0">
            <span className="text-xs font-semibold text-white">{displayNameForImageCreditProvider(status.provider)}</span>
            <span className={cn('text-[11px] font-bold text-right', TONE_TEXT[badge.tone])}>{badge.text}</span>
        </div>
    );
}

export function ImageWalletsPanel({
    snap,
    summary,
    onRefresh,
    refreshing,
}: {
    snap: ImageCreditSnapshot | null | undefined;
    summary: ImageCreditDashboardSummary;
    onRefresh: () => void;
    refreshing?: boolean;
}) {
    const rows = summary.rows.length
        ? summary.rows
        : [];
    return (
        <div className={cn('rounded-[2rem] border p-6 md:p-8 space-y-4 backdrop-blur-2xl', TONE_BORDER[summary.worst])}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <p className="font-display italic text-md text-white">Image engine wallets</p>
                    <p className="text-[10px] text-text-muted uppercase tracking-widest">
                        ModelsLab, fal, Gemini Imagen, and the other photo engines. Same probe as /admin/models.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <span className={cn('text-xs font-black uppercase tracking-wider', TONE_TEXT[summary.worst])}>
                        {summary.shortHeadline}
                    </span>
                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={refreshing}
                        className="text-text-muted hover:text-white transition-colors"
                        title="Probe wallets now"
                    >
                        <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>
            {rows.length === 0 ? (
                <p className="text-xs text-text-muted">Not checked yet. Recheck to probe balances, or open AI Models.</p>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
                    {rows.map((s) => <WalletRow key={s.provider} status={s} />)}
                </div>
            )}
            {summary.probedAt && (
                <p className="text-[10px] text-white/40">
                    Last check {new Date(summary.probedAt).toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })} PT
                    {snap ? ' · empty/low wallets also email the admin alert address (throttled)' : ''}
                </p>
            )}
        </div>
    );
}

export function imageWalletHint(snap: ImageCreditSnapshot | null | undefined, provider: string): {
    text: string;
    tone: ImageCreditLevel;
} {
    const status = snap?.providers[provider];
    return creditBadge(status);
}
