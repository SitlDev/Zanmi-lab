import BlackFridayForm from './BlackFridayForm';

export const dynamic = 'force-dynamic';

/** Admin-only Black Friday email send. Also gated by app/admin/layout.tsx; the API checks isAdminRequest. */
export default function AdminBlackFridayPage() {
    return (
        <main style={{ maxWidth: 640, margin: '0 auto', padding: 16, fontFamily: 'system-ui, sans-serif' }}>
            <h1 style={{ fontSize: 22, marginBottom: 8 }}>Black Friday emails</h1>
            <p style={{ color: '#555', lineHeight: 1.5 }}>
                Default is a dry run: counts only, nothing is sent. A test send goes to one address you type.
                A real send requires an explicit confirm step. Re-runs skip addresses already sent for that campaign.
            </p>
            <BlackFridayForm />
        </main>
    );
}
