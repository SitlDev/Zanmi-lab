'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

const big: CSSProperties = { minHeight: 48, fontSize: 16, fontWeight: 600, borderRadius: 12, padding: '12px 14px', width: '100%', boxSizing: 'border-box', border: 'none', color: '#fff' };
const box: CSSProperties = { border: '1px solid #ddd', borderRadius: 10, padding: 12, marginBottom: 14, background: '#fafafa' };
const input: CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 8, border: '1px solid #ccc', fontSize: 15 };

type CampaignPreview = {
    campaignId: string;
    audience: 'free' | 'paid';
    from: string;
    subject: string;
    eligible: number;
    alreadySent: number;
    remaining: number;
    samples: string[];
};

type SendResult = {
    sent?: number;
    failed?: number;
    skipped?: number;
    remaining?: number;
    stoppedEarly?: boolean;
    errors?: string[];
    mode?: string;
    to?: string;
    error?: string;
};

export default function BlackFridayForm() {
    const [campaigns, setCampaigns] = useState<CampaignPreview[] | null>(null);
    const [error, setError] = useState('');
    const [testEmail, setTestEmail] = useState('');
    const [confirming, setConfirming] = useState<'free' | 'paid' | null>(null);
    const [busy, setBusy] = useState(false);
    const [last, setLast] = useState<{ audience: string; result: SendResult } | null>(null);
    const lock = useRef(false);

    async function load() {
        setError('');
        try {
            const res = await fetch('/api/admin/black-friday', { cache: 'no-store' });
            const j = await res.json();
            if (!j.success) throw new Error(j.error || `HTTP ${res.status}`);
            setCampaigns(j.campaigns);
        } catch (e: any) {
            setError(e?.message || 'Failed to load dry run');
        }
    }
    useEffect(() => { load(); }, []);

    async function post(body: Record<string, unknown>) {
        const res = await fetch('/api/admin/black-friday', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        const j = await res.json();
        if (!j.success) throw new Error(j.error || `HTTP ${res.status}`);
        return j as SendResult;
    }

    async function runTest(audience: 'free' | 'paid') {
        if (lock.current) return;
        const email = testEmail.trim();
        if (!email) { setError('Enter one address for a test send.'); return; }
        lock.current = true;
        setBusy(true);
        setError('');
        try {
            const result = await post({ campaign: audience, testEmail: email });
            setLast({ audience, result });
        } catch (e: any) {
            setError(e?.message || 'Test send failed');
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    async function runLive(audience: 'free' | 'paid') {
        if (lock.current) return;
        lock.current = true;
        setBusy(true);
        setConfirming(null);
        setError('');
        try {
            const result = await post({ campaign: audience, confirm: true });
            setLast({ audience, result });
            await load();
        } catch (e: any) {
            setError(e?.message || 'Send failed');
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    if (error && !campaigns) return <p style={{ color: '#b00020' }}>{error}</p>;
    if (!campaigns) return <p>Loading dry-run counts…</p>;

    return (
        <div>
            {campaigns.map((c) => (
                <div key={c.campaignId} style={box}>
                    <div style={{ fontSize: 13, color: '#777', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                        {c.audience} · {c.campaignId}
                    </div>
                    <div style={{ fontWeight: 600, margin: '6px 0 8px' }}>{c.subject}</div>
                    <div style={{ fontSize: 13, color: '#555' }}>From: {c.from}</div>
                    <div style={{ marginTop: 8, fontSize: 28, fontWeight: 700 }}>{c.remaining}</div>
                    <div style={{ color: '#555' }}>
                        remaining · {c.eligible} eligible · {c.alreadySent} already sent
                    </div>
                    <div style={{ marginTop: 6, fontSize: 14, color: '#555' }}>Sample: {c.samples.join(', ') || 'none'}</div>

                    <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {confirming !== c.audience && (
                            <button
                                style={{ ...big, background: c.remaining ? '#c4626a' : '#999' }}
                                disabled={busy || c.remaining === 0}
                                onClick={() => setConfirming(c.audience)}
                            >
                                {busy ? 'Working…' : `Prepare live send to ${c.remaining} remaining`}
                            </button>
                        )}
                        {confirming === c.audience && (
                            <div>
                                <p style={{ marginTop: 0 }}>
                                    Send “{c.subject}” to {c.remaining} remaining {c.audience} users now? This cannot be undone.
                                </p>
                                <button style={{ ...big, background: '#b00020', marginBottom: 8 }} disabled={busy} onClick={() => runLive(c.audience)}>
                                    Yes, send now
                                </button>
                                <button style={{ ...big, background: '#666' }} disabled={busy} onClick={() => setConfirming(null)}>
                                    Cancel
                                </button>
                            </div>
                        )}
                        <button style={{ ...big, background: '#333' }} disabled={busy || !testEmail.trim()} onClick={() => runTest(c.audience)}>
                            Send a test of the {c.audience} email to the address below
                        </button>
                    </div>
                </div>
            ))}

            <div style={box}>
                <label style={{ display: 'block', fontSize: 13, color: '#555', marginBottom: 6 }}>Test send address (one person only)</label>
                <input
                    style={input}
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="off"
                />
            </div>

            <button style={{ ...big, background: '#555', marginBottom: 14 }} disabled={busy} onClick={() => load()}>
                Refresh dry-run counts
            </button>

            {last && (
                <div style={box}>
                    <div><b>Last result</b> ({last.audience}, {last.result.mode || 'send'})</div>
                    {last.result.to && <div>Sent a test to {last.result.to}</div>}
                    {last.result.sent != null && <div>Sent: {last.result.sent}</div>}
                    {last.result.failed != null && <div>Failed: {last.result.failed}</div>}
                    {last.result.skipped != null && <div>Skipped: {last.result.skipped}</div>}
                    {last.result.remaining != null && <div>Remaining: {last.result.remaining}</div>}
                    {last.result.stoppedEarly && <div style={{ color: '#b00020' }}>Stopped early after repeated errors.</div>}
                    {last.result.errors && last.result.errors.length > 0 && (
                        <div style={{ fontSize: 12, color: '#b00020', marginTop: 6 }}>{last.result.errors.join(' | ')}</div>
                    )}
                </div>
            )}
            {error && <p style={{ color: '#b00020' }}>{error}</p>}
        </div>
    );
}
