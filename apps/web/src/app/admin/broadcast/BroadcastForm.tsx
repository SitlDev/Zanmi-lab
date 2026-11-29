'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

const big: CSSProperties = { minHeight: 56, fontSize: 18, fontWeight: 600, borderRadius: 12, padding: '12px 14px', width: '100%', boxSizing: 'border-box', border: 'none', color: '#fff' };
const box: CSSProperties = { border: '1px solid #ddd', borderRadius: 10, padding: 12, marginBottom: 14, background: '#fafafa' };

type Preview = { campaignId: string; count: number; samples: string[]; alreadySent: number; from: string; subject: string; body: string; activeWindowHours: number };
type Totals = { sent: number; failed: number; skipped: number; errors: string[] };

export default function BroadcastForm() {
    const [preview, setPreview] = useState<Preview | null>(null);
    const [error, setError] = useState('');
    const [confirming, setConfirming] = useState(false);
    const [sending, setSending] = useState(false);
    const [totals, setTotals] = useState<Totals | null>(null);
    const [done, setDone] = useState(false);
    const busy = useRef(false); // blocks double-taps before React re-renders

    async function load() {
        setError('');
        try {
            const res = await fetch('/api/admin/broadcast', { cache: 'no-store' });
            const j = await res.json();
            if (!j.success) throw new Error(j.error || `HTTP ${res.status}`);
            setPreview(j);
        } catch (e: any) { setError(e?.message || 'Failed to load'); }
    }
    useEffect(() => { load(); }, []);

    async function send() {
        if (!preview || busy.current) return;
        busy.current = true;
        setSending(true);
        setConfirming(false);
        const t: Totals = { sent: 0, failed: 0, skipped: 0, errors: [] };
        setTotals({ ...t });
        try {
            for (let round = 0; round < 50; round++) {
                const res = await fetch('/api/admin/broadcast', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ campaignId: preview.campaignId, confirm: true }),
                });
                const j = await res.json();
                if (!j.success) throw new Error(j.error || `HTTP ${res.status}`);
                t.sent += j.sent; t.failed += j.failed;
                t.errors = [...t.errors, ...(j.errors || [])].slice(0, 5);
                // "skipped" in later rounds counts rows sent in earlier rounds, so report it from the first round only.
                if (round === 0) t.skipped = j.skipped;
                setTotals({ ...t });
                if (!j.remaining) break;
            }
            setDone(true);
        } catch (e: any) {
            setError(e?.message || 'Send failed');
        } finally {
            busy.current = false;
            setSending(false);
            load();
        }
    }

    if (error && !preview) return <p style={{ color: '#b00020' }}>{error}</p>;
    if (!preview) return <p>Loading recipients…</p>;

    const pending = Math.max(0, preview.count - preview.alreadySent);
    return (
        <div>
            <div style={box}>
                <div style={{ fontSize: 34, fontWeight: 700 }}>{preview.count}</div>
                <div style={{ color: '#555' }}>users active in the last {preview.activeWindowHours}h with a valid email (opted-out excluded)</div>
                {preview.alreadySent > 0 && <div style={{ marginTop: 6, color: '#0a7d32' }}>{preview.alreadySent} already sent for this campaign</div>}
                <div style={{ marginTop: 8, fontSize: 14, color: '#555' }}>Sample: {preview.samples.join(', ') || 'none'}</div>
            </div>

            <div style={box}>
                <div style={{ fontSize: 13, color: '#777' }}>From: {preview.from}</div>
                <div style={{ fontWeight: 600, margin: '6px 0 10px' }}>{preview.subject}</div>
                <div style={{ whiteSpace: 'pre-wrap', fontSize: 15, lineHeight: 1.5 }}>{preview.body}</div>
                <div style={{ fontSize: 12, color: '#777', marginTop: 10 }}>+ standard footer with an unsubscribe link</div>
            </div>

            {!confirming && !done && (
                <button style={{ ...big, background: pending ? '#c4626a' : '#999' }} disabled={sending || pending === 0} onClick={() => setConfirming(true)}>
                    {sending ? 'Sending…' : `Send to ${pending} users`}
                </button>
            )}
            {confirming && (
                <div style={box}>
                    <p style={{ marginTop: 0 }}>Send “{preview.subject}” to {pending} users now? This can’t be undone.</p>
                    <button style={{ ...big, background: '#b00020', marginBottom: 10 }} onClick={send}>Yes, send now</button>
                    <button style={{ ...big, background: '#666' }} onClick={() => setConfirming(false)}>Cancel</button>
                </div>
            )}

            {totals && (
                <div style={{ ...box, marginTop: 14 }}>
                    <div><b>Sent:</b> {totals.sent}</div>
                    <div><b>Failed:</b> {totals.failed}</div>
                    <div><b>Skipped</b> (already sent / opted out): {totals.skipped}</div>
                    {totals.errors.length > 0 && <div style={{ fontSize: 12, color: '#b00020', marginTop: 6 }}>{totals.errors.join(' | ')}</div>}
                    {done && <div style={{ marginTop: 6, color: '#0a7d32' }}>Done. Failed ones can be retried with the button.</div>}
                </div>
            )}
            {done && pending > 0 && (
                <button style={{ ...big, background: '#c4626a' }} onClick={() => { setDone(false); setTotals(null); }}>Retry remaining</button>
            )}
            {error && <p style={{ color: '#b00020' }}>{error}</p>}
        </div>
    );
}
