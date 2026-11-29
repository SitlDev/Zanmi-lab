/**
 * Drop-in replacement for supabase.auth.getUser() across all server actions.
 * Returns { id, email } from the NextAuth JWT session.
 */
import { auth } from '@/auth';
import { sql } from '@/lib/db';

export interface AuthUser {
    id: string;
    email: string;
}

export async function getAuthUser(): Promise<AuthUser | null> {
    const session = await auth();
    if (!session?.user?.id || !session?.user?.email) return null;
    
    let id = session.user.id;
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    
    if (!isUUID) {
        const emailLower = session.user.email.trim().toLowerCase();
        try {
            const existing = await sql`SELECT id FROM users WHERE email = ${emailLower} LIMIT 1`;
            if (existing.length > 0) {
                id = existing[0].id;
            } else {
                return null;
            }
        } catch (err) {
            console.error("[Session] Failed to heal numeric ID:", err);
            return null;
        }
    }
    
    return { id, email: session.user.email };
}
