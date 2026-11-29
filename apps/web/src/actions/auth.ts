'use server';

import { signIn, signOut } from '@/auth';
import { sql } from '@/lib/db';
import { activePartnerIdSql } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';

export async function googleSignInAction(callbackUrl?: string) {
    // Route through post-login so new users are detected and sent to /onboarding
    await signIn('google', { redirectTo: callbackUrl || '/auth/post-login' });
}

export async function signOutAction() {
    await signOut({ redirectTo: '/' });
}

/**
 * Called after Google OAuth completes to determine where to send the user.
 * New users (no partner row) → /onboarding
 * Returning users → /app
 */
export async function getPostLoginRedirect(): Promise<string> {
    try {
        const user = await getAuthUser();
        if (!user) return '/auth/login';
        const partners = await sql`SELECT id FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;
        return partners.length === 0 ? '/onboarding' : '/app/chat';
    } catch {
        return '/app/chat';
    }
}
