'use server';

import { getAuthUser } from '@/lib/session';
import { sql } from '@/lib/db';
import { setEmailOptOut } from '@/lib/unsubscribe';

/** Email notifications preference for the signed-in user (true = receives marketing/notification emails). */
export async function getEmailNotificationsEnabled(): Promise<{ success: boolean; enabled?: boolean; error?: string }> {
    const user = await getAuthUser();
    if (!user?.email) return { success: false, error: 'Not signed in' };
    try {
        const rows = await sql`SELECT marketing_opt_out FROM users WHERE LOWER(email) = ${user.email.trim().toLowerCase()} LIMIT 1`;
        return { success: true, enabled: !(rows[0]?.marketing_opt_out === true) };
    } catch (err: any) {
        return { success: false, error: err?.message || 'Could not load email preferences' };
    }
}

export async function setEmailNotificationsEnabled(enabled: boolean): Promise<{ success: boolean; enabled?: boolean; error?: string }> {
    const user = await getAuthUser();
    if (!user?.email) return { success: false, error: 'Not signed in' };
    try {
        await setEmailOptOut(user.email, !enabled);
        return { success: true, enabled };
    } catch (err: any) {
        return { success: false, error: err?.message || 'Could not save email preferences' };
    }
}

/** "Let my companion message me" (in-app outreach after inactivity). Default on. Stored in users.metadata. */
export async function getCompanionOutreachEnabled(): Promise<{ success: boolean; enabled?: boolean; error?: string }> {
    const user = await getAuthUser();
    if (!user?.id) return { success: false, error: 'Not signed in' };
    try {
        const rows = await sql`SELECT metadata->>'companion_outreach_enabled' AS v FROM users WHERE id = ${user.id} LIMIT 1`;
        return { success: true, enabled: rows[0]?.v !== 'false' };
    } catch (err: any) {
        return { success: false, error: err?.message || 'Could not load setting' };
    }
}

export async function setCompanionOutreachEnabled(enabled: boolean): Promise<{ success: boolean; enabled?: boolean; error?: string }> {
    const user = await getAuthUser();
    if (!user?.id) return { success: false, error: 'Not signed in' };
    try {
        await sql`
            UPDATE users
            SET metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('companion_outreach_enabled', ${!!enabled})
            WHERE id = ${user.id}
        `;
        return { success: true, enabled: !!enabled };
    } catch (err: any) {
        return { success: false, error: err?.message || 'Could not save setting' };
    }
}
