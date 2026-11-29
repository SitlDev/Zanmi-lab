import RepairCompanionForm from './RepairCompanionForm';

export const dynamic = 'force-dynamic';

/** Lightweight admin page (no images). Gated by app/admin/layout.tsx; the API also checks isAdminRequest. */
export default function AdminRepairPage() {
    return (
        <main style={{ maxWidth: 560, margin: '0 auto', padding: 16, fontFamily: 'system-ui, sans-serif' }}>
            <h1 style={{ fontSize: 22, marginBottom: 12 }}>Repair companion</h1>
            <RepairCompanionForm />
        </main>
    );
}
