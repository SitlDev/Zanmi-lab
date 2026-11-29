import BroadcastForm from './BroadcastForm';

export const dynamic = 'force-dynamic';

/** Lightweight admin page (no images). Gated by app/admin/layout.tsx; the API also checks isAdminRequest. */
export default function AdminBroadcastPage() {
    return (
        <main style={{ maxWidth: 560, margin: '0 auto', padding: 16, fontFamily: 'system-ui, sans-serif' }}>
            <h1 style={{ fontSize: 22, marginBottom: 12 }}>Apology email</h1>
            <BroadcastForm />
        </main>
    );
}
