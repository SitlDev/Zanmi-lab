'use client';
import { useState, type CSSProperties } from 'react';

export const QUICK_PARTNER_IDS = [
    '87377111-f602-4d40-b82d-03090414f266',
    '213a1785-d99a-4487-bb3d-f1fe48b42732',
];

const big: CSSProperties = { minHeight: 48, fontSize: 16, borderRadius: 10, padding: '10px 14px', width: '100%', boxSizing: 'border-box' };

export default function RepairCompanionForm() {
    const [partnerId, setPartnerId] = useState('');
    const [force, setForce] = useState(false);
    const [loading, setLoading] = useState(false);
    const [startedAt, setStartedAt] = useState<number | null>(null);
    const [result, setResult] = useState<string>('');

    async function repair() {
        const id = partnerId.trim();
        if (!id || loading) return;
        setLoading(true);
        setStartedAt(Date.now());
        setResult('');
        try {
            const res = await fetch('/api/admin/repair-companion', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ partnerId: id, force }),
            });
            const text = await res.text();
            let body: unknown = text;
            try { body = JSON.parse(text); } catch { /* not JSON */ }
            setResult(`HTTP ${res.status}\n` + (typeof body === 'string' ? body : JSON.stringify(body, null, 2)));
        } catch (e: any) {
            setResult(`Request failed: ${e?.message || e}`);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {QUICK_PARTNER_IDS.map(id => (
                <button key={id} type="button" style={{ ...big, background: '#eee', border: '1px solid #ccc' }} onClick={() => setPartnerId(id)}>
                    Use {id.slice(0, 8)}…
                </button>
            ))}
            <input
                aria-label="Partner ID"
                placeholder="partnerId (uuid)"
                value={partnerId}
                onChange={e => setPartnerId(e.target.value)}
                autoCapitalize="off" autoCorrect="off" spellCheck={false}
                style={{ ...big, border: '1px solid #999', fontFamily: 'monospace', fontSize: 14 }}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, fontSize: 16 }}>
                <input type="checkbox" checked={force} onChange={e => setForce(e.target.checked)} style={{ width: 24, height: 24 }} />
                Force (regenerate sheet even if present)
            </label>
            <button
                type="button" onClick={repair} disabled={loading || !partnerId.trim()}
                style={{ ...big, background: loading ? '#888' : '#111', color: '#fff', border: 'none', fontWeight: 600 }}
            >
                {loading ? 'Repairing… (can take a few minutes)' : 'Repair'}
            </button>
            {loading && startedAt && <p style={{ fontSize: 14, color: '#555' }}>Started {new Date(startedAt).toLocaleTimeString()}. Keep this page open.</p>}
            {result && (
                <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 8, fontSize: 13, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{result}</pre>
            )}
        </div>
    );
}
