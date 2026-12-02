"use client";

import React, { useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import { REPORT_REASONS, REPORT_NOTE_MAX, type ReportReason } from '@/lib/message-reports';
import { reportMessage } from '@/actions/message-reports';

/** Sheet for reporting one companion message. On success the message is hidden from the thread. */
export function ReportMessageSheet({
    open,
    onClose,
    content,
    messageId,
    imageUrl,
    onReported,
}: {
    open: boolean;
    onClose: () => void;
    content: string;
    messageId?: string;
    imageUrl?: string;
    onReported: () => void;
}) {
    const [reason, setReason] = useState<ReportReason | null>(null);
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState('');

    if (!open) return null;

    const close = () => {
        if (done) onReported();
        setReason(null); setNote(''); setDone(false); setError('');
        onClose();
    };

    const submit = async () => {
        if (!reason) return;
        setBusy(true);
        setError('');
        const r = await reportMessage({ reason, note, content, messageId, imageUrl });
        setBusy(false);
        if (r.success) setDone(true); else setError(r.error || 'Could not send the report.');
    };

    return (
        <div className="fixed inset-0 z-[9600] flex items-end sm:items-center justify-center bg-black/60" onClick={close} role="dialog" aria-modal="true" aria-label="Report message">
            <div className="w-full sm:max-w-md rounded-t-xl sm:rounded-lg border border-border bg-bg-elevated p-5 shadow-modal" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-text-primary">{done ? 'Thanks for telling us' : 'Report this message'}</h2>
                    <button onClick={close} aria-label="Close" className="p-1.5 text-text-muted hover:text-text-primary"><X size={18} /></button>
                </div>

                {done ? (
                    <div className="py-6 text-center">
                        <CheckCircle2 className="mx-auto text-success" size={32} />
                        <p className="mt-3 text-sm text-text-secondary">We'll review it. The message has been hidden from your chat.</p>
                        <button onClick={close} className="mt-5 w-full rounded-md bg-accent-primary py-2.5 text-sm font-semibold text-white">Done</button>
                    </div>
                ) : (
                    <>
                        <p className="mt-1 text-xs text-text-secondary">Why are you reporting it?</p>
                        <div className="mt-3 space-y-1.5">
                            {REPORT_REASONS.map((r) => (
                                <label key={r.id} className={`flex items-center gap-3 rounded-md border px-3 py-2.5 text-sm cursor-pointer ${reason === r.id ? 'border-accent-primary bg-surface' : 'border-border'}`}>
                                    <input type="radio" name="report-reason" className="accent-[var(--color-accent-primary)]" checked={reason === r.id} onChange={() => setReason(r.id)} />
                                    <span className="text-text-primary">{r.label}</span>
                                </label>
                            ))}
                        </div>
                        <textarea
                            className="mt-3 w-full rounded-md border border-border bg-bg-secondary p-2.5 text-sm text-text-primary placeholder:text-text-muted"
                            rows={2}
                            maxLength={REPORT_NOTE_MAX}
                            placeholder="Anything else we should know? (optional)"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                        />
                        {reason === 'self_harm' && (
                            <p className="mt-2 text-xs text-text-secondary">If you're going through a hard time, you can call or text 988 (US) any time to talk to someone.</p>
                        )}
                        {error && <p className="mt-2 text-xs text-danger">{error}</p>}
                        <button onClick={submit} disabled={!reason || busy} className="mt-4 w-full rounded-md bg-accent-primary py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                            {busy ? 'Sending…' : 'Send report'}
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
