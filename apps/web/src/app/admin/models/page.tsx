import { redirect } from 'next/navigation';
import { isAdminRequest } from '@/lib/admin-session';
import { readSystemSetting } from '@/lib/system-settings';
import { getAiModelRegistry, type ModelEntry } from '@/lib/ai-model-registry';
import {
    creditBadge,
    normalizeImageCreditProvider,
    readImageProviderCredits,
    refreshImageProviderCredits,
    type ImageCreditSnapshot,
    type ImageCreditStatus,
} from '@/lib/image-provider-credits';

export const dynamic = 'force-dynamic';

const TONE: Record<string, string> = {
    ok: '#137333',
    low: '#b06000',
    empty: '#b3261e',
    unknown: '#666',
};

function creditForRow(r: ModelEntry, snap: ImageCreditSnapshot): ImageCreditStatus | undefined {
    if (r.group !== 'Image generation') return undefined;
    return snap.providers[normalizeImageCreditProvider(r.provider)];
}

/** Every AI model Zanmi uses, what it does, its fallback position, key set, and image-engine credit status. */
export default async function AdminModelsPage() {
    if (!(await isAdminRequest())) redirect('/');
    let elevenlabsModelId: string | undefined;
    try {
        elevenlabsModelId = String(await readSystemSetting('elevenlabs_model_id', 'eleven_turbo_v2_5'));
    } catch { /* default */ }
    const rows = getAiModelRegistry(process.env, { elevenlabsModelId });
    const groups = Array.from(new Set(rows.map(r => r.group)));
    let credits: ImageCreditSnapshot = { providers: {} };
    try {
        credits = await refreshImageProviderCredits();
    } catch {
        try { credits = await readImageProviderCredits(); } catch { /* first run */ }
    }
    const td: React.CSSProperties = { borderTop: '1px solid #ddd', padding: '6px 8px', verticalAlign: 'top', fontSize: 13 };
    const th: React.CSSProperties = { ...td, fontWeight: 600, textAlign: 'left', background: '#f5f5f5' };
    const yes = (r: ModelEntry) => r.keyConfigured
        ? <span style={{ color: '#137333', fontWeight: 600 }}>Yes</span>
        : <span style={{ color: '#b3261e', fontWeight: 600 }}>No</span>;
    const creditCell = (r: ModelEntry) => {
        if (r.group !== 'Image generation') return <span style={{ color: '#888' }}>—</span>;
        if (!r.keyConfigured) return <span style={{ color: '#888' }}>Key not set</span>;
        const badge = creditBadge(creditForRow(r, credits));
        return <span style={{ color: TONE[badge.tone], fontWeight: badge.tone === 'ok' ? 500 : 700 }}>{badge.text}</span>;
    };
    return (
        <main style={{ maxWidth: 1200, margin: '0 auto', padding: 16, fontFamily: 'system-ui, sans-serif' }}>
            <p><a href="/admin">← Admin</a></p>
            <h1 style={{ fontSize: 22 }}>AI models</h1>
            <p style={{ fontSize: 13, color: '#555' }}>
                Every model Zanmi calls, what it does, and its place in the fallback order (1 = tried first).
                Text order is read live from the chain config. &quot;Key set&quot; only says yes or no.
                Image engines also show last-known credit/balance. Empty or low wallets email {`ADMIN_ALERT_EMAIL`} (throttled).
                {credits.probedAt ? ` Last credit probe: ${credits.probedAt}.` : ''}
            </p>
            {groups.map(g => (
                <section key={g} style={{ marginTop: 20 }}>
                    <h2 style={{ fontSize: 16 }}>{g}</h2>
                    <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                        <thead><tr>
                            <th style={th}>Order</th><th style={th}>Provider</th><th style={th}>Model</th>
                            <th style={th}>What it does</th><th style={th}>Key set</th>
                            <th style={th}>Credits</th>
                            <th style={th}>Notes</th>
                        </tr></thead>
                        <tbody>
                            {rows.filter(r => r.group === g).map((r, i) => (
                                <tr key={`${r.provider}-${r.modelId}-${i}`} style={{ opacity: r.active && r.keyConfigured ? 1 : 0.55 }}>
                                    <td style={td}>{r.order ?? '—'}</td>
                                    <td style={td}>{r.provider}</td>
                                    <td style={td}><code>{r.modelId}</code></td>
                                    <td style={td}>{r.jobs.join(' · ')}</td>
                                    <td style={td}>{yes(r)} <span style={{ color: '#888', fontSize: 11 }}>({r.keyEnv.join(' or ')})</span></td>
                                    <td style={td}>{creditCell(r)}</td>
                                    <td style={td}>{[r.note, !r.active ? 'Off' : null, `Code: ${r.source}`].filter(Boolean).join('. ')}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>
            ))}
        </main>
    );
}
