"use server";

import { sql } from '@/lib/db';
import { activePartnerIdSql } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';
import { isFreePlan } from '@/lib/upgrade';
import { COMPANION_LIMITS } from '@/lib/character-card-import';

/**
 * Multiple companions (Kindroid-style): list, switch, archive/restore.
 * Creating a companion goes through onboarding (`/onboarding?new=1`) → manifestPartner({ createOnly: true }),
 * which checks the limit below and makes the new companion active.
 */

export interface CompanionSummary {
    id: string;
    name: string;
    age: number | null;
    avatarId: string;
    avatarGender: string;
    avatarUrl: string | null;
    phaseId: number | null;
    lastMessageAt: string | null;
    archived: boolean;
    active: boolean;
}

/** Plan limit and how many non-archived companions the user has. Admins and paid plans get the Zanmi+ limit. */
export async function companionLimitForUser(userId: string): Promise<{ limit: number; count: number; isPaid: boolean }> {
    const [u] = await sql`SELECT plan_id, is_admin FROM users WHERE id = ${userId} LIMIT 1`;
    const isPaid = Boolean(u?.is_admin) || !isFreePlan(u?.plan_id);
    const limit = isPaid ? COMPANION_LIMITS.soulmate : COMPANION_LIMITS.signal;
    let count = 0;
    try {
        const [c] = await sql`SELECT COUNT(*)::int AS n FROM partners WHERE user_id = ${userId} AND archived_at IS NULL`;
        count = c?.n ?? 0;
    } catch (err: any) {
        if (err?.code !== '42703') throw err; // archived_at not migrated yet: count everything
        const [c] = await sql`SELECT COUNT(*)::int AS n FROM partners WHERE user_id = ${userId}`;
        count = c?.n ?? 0;
    }
    return { limit, count, isPaid };
}

export async function listCompanions(): Promise<{ success: boolean; companions: CompanionSummary[]; limit: number; count: number; isPaid: boolean }> {
    const user = await getAuthUser();
    if (!user) return { success: false, companions: [], limit: 1, count: 0, isPaid: false };
    try {
        const [activeRow] = await sql`SELECT ${activePartnerIdSql(user.id)} AS id`;
        const activeId = activeRow?.id == null ? null : String(activeRow.id);
        const rows = await sql`
            SELECT p.id, p.name, p.age, p.avatar_id, p.avatar_gender, p.custom_avatar_url, p.avatar_image_url, p.archived_at,
                   (SELECT rs.phase_id FROM relationship_state rs WHERE rs.user_id = p.user_id AND rs.partner_id = p.id LIMIT 1) AS phase_id,
                   (SELECT MAX(m.created_at) FROM messages m WHERE m.user_id = p.user_id AND m.partner_id = p.id) AS last_message_at
              FROM partners p
             WHERE p.user_id = ${user.id}
             ORDER BY (p.id = ${activeId}) DESC NULLS LAST, p.archived_at IS NOT NULL, last_message_at DESC NULLS LAST`;
        const lim = await companionLimitForUser(user.id);
        return {
            success: true,
            ...lim,
            companions: rows.map((r: any) => ({
                id: String(r.id),
                name: r.name || 'Companion',
                age: r.age ?? null,
                avatarId: r.avatar_id || '',
                avatarGender: r.avatar_gender || '',
                avatarUrl: r.custom_avatar_url || r.avatar_image_url || null,
                phaseId: r.phase_id ?? null,
                lastMessageAt: r.last_message_at ? new Date(r.last_message_at).toISOString() : null,
                archived: Boolean(r.archived_at),
                active: String(r.id) === activeId,
            })),
        };
    } catch (err: any) {
        console.warn('[companions] list failed:', err?.code ?? err?.message);
        return { success: false, companions: [], limit: 1, count: 0, isPaid: false };
    }
}

export async function switchCompanion(partnerId: string): Promise<{ success: boolean; error?: string }> {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Not signed in' };
    try {
        const rows = await sql`SELECT id, archived_at FROM partners WHERE id = ${partnerId} AND user_id = ${user.id} LIMIT 1`;
        if (!rows.length) return { success: false, error: 'Companion not found' };
        if (rows[0].archived_at) return { success: false, error: 'Restore this companion first.' };
        await sql`UPDATE users SET active_partner_id = ${rows[0].id} WHERE id = ${user.id}`;
        return { success: true };
    } catch (err: any) {
        if (err?.code === '42703') return { success: false, error: 'Run the multi-companion migration first.' };
        return { success: false, error: 'Could not switch. Try again.' };
    }
}

/** Archive keeps every message, memory and photo; the companion just leaves the list and the plan count. */
export async function archiveCompanion(partnerId: string): Promise<{ success: boolean; error?: string }> {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Not signed in' };
    try {
        const [activeRow] = await sql`SELECT ${activePartnerIdSql(user.id)} AS id`;
        if (String(activeRow?.id) === String(partnerId)) return { success: false, error: 'Switch to another companion before archiving this one.' };
        const rows = await sql`UPDATE partners SET archived_at = NOW() WHERE id = ${partnerId} AND user_id = ${user.id} AND archived_at IS NULL RETURNING id`;
        return rows.length ? { success: true } : { success: false, error: 'Companion not found' };
    } catch {
        return { success: false, error: 'Could not archive. Try again.' };
    }
}

export async function restoreCompanion(partnerId: string): Promise<{ success: boolean; error?: string }> {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Not signed in' };
    const { limit, count } = await companionLimitForUser(user.id);
    if (count >= limit) return { success: false, error: `Your plan includes ${limit} companion${limit === 1 ? '' : 's'}. Archive one first.` };
    try {
        const rows = await sql`UPDATE partners SET archived_at = NULL WHERE id = ${partnerId} AND user_id = ${user.id} RETURNING id`;
        return rows.length ? { success: true } : { success: false, error: 'Companion not found' };
    } catch {
        return { success: false, error: 'Could not restore. Try again.' };
    }
}
