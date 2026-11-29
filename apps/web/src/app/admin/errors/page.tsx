import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { isAdminRequest } from '@/lib/admin-session';

export const dynamic = 'force-dynamic';

type Row = { id: string; created_at: string; fingerprint: string; source: string | null; route: string | null; message: string; emailed: boolean; n: number };

/** Image-free list of recent server errors (already scrubbed at capture time). */
export default async function AdminErrorsPage() {
    if (!(await isAdminRequest())) redirect('/');
    let rows: Row[] = [];
    let groups: Array<{ fingerprint: string; n: number; last: string; message: string }> = [];
    let missing = false;
    try {
        rows = (await sql`SELECT id, created_at, fingerprint, source, route, message, emailed FROM error_events ORDER BY created_at DESC LIMIT 200`) as any;
        groups = (await sql`SELECT fingerprint, COUNT(*)::int AS n, MAX(created_at) AS last, (ARRAY_AGG(message ORDER BY created_at DESC))[1] AS message
            FROM error_events WHERE created_at > NOW() - INTERVAL '24 hours' GROUP BY fingerprint ORDER BY n DESC LIMIT 30`) as any;
    } catch { missing = true; }
    const td: React.CSSProperties = { borderTop: '1px solid #ddd', padding: '4px 6px', verticalAlign: 'top', fontSize: 12 };
    return (
        <main style={{ maxWidth: 1100, margin: '0 auto', padding: 16, fontFamily: 'system-ui, sans-serif' }}>
            <h1 style={{ fontSize: 22 }}>Server errors</h1>
            {missing ? <p>No error_events table yet (it is created on the first captured error).</p> : (<>
                <h2 style={{ fontSize: 16 }}>Last 24h by fingerprint</h2>
                <table style={{ borderCollapse: 'collapse', width: '100%' }}><tbody>
                    {groups.map(g => (<tr key={g.fingerprint}><td style={td}>{g.n}×</td><td style={td}><code>{g.fingerprint}</code></td><td style={td}>{new Date(g.last).toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })}</td><td style={td}>{g.message.slice(0, 200)}</td></tr>))}
                </tbody></table>
                <h2 style={{ fontSize: 16 }}>Recent (200)</h2>
                <table style={{ borderCollapse: 'collapse', width: '100%' }}><tbody>
                    {rows.map(r => (<tr key={r.id}><td style={td}>{new Date(r.created_at).toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })}</td><td style={td}>{r.source}</td><td style={td}>{r.route}</td><td style={td}><code>{r.fingerprint}</code>{r.emailed ? ' ✉' : ''}</td><td style={td}>{r.message.slice(0, 300)}</td></tr>))}
                </tbody></table>
            </>)}
        </main>
    );
}
