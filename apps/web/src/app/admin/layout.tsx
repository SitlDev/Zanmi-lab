import { redirect } from 'next/navigation';
import { isAdminEmail } from '@/lib/admins';
import { getAuthUser } from '@/lib/session';
import { sql } from '@/lib/db';
import { hasValidAdminSession } from '@/lib/admin-session';
import AdminLoginForm from '@/components/admin/AdminLoginForm';
import type { Metadata } from 'next';
import './admin-light.css';

export const metadata: Metadata = {
    title: 'Admin',
    robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    const user = await getAuthUser();
    const hasAdminSession = await hasValidAdminSession();

    let isDbAdmin = false;
    if (user) {
        try {
            const rows = await sql`SELECT is_admin FROM users WHERE id = ${user.id} LIMIT 1`;
            if (rows.length > 0 && rows[0].is_admin) {
                isDbAdmin = true;
            }
        } catch (e) {
            console.error('Failed to check is_admin in AdminLayout:', e);
        }
    }

    const isEmailAdmin = user ? isAdminEmail(user.email) : false;

    if (!isEmailAdmin && !isDbAdmin && !hasAdminSession) {
        return <div className="admin-light min-h-screen"><AdminLoginForm /></div>;
    }

    return <div className="admin-light min-h-screen">{children}</div>;
}
