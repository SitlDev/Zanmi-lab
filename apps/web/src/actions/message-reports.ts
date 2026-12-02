"use server";

import { sql } from '@/lib/db';
import { getAuthUser } from '@/lib/session';
import { resolveCompanionIdForWrite } from '@/lib/active-companion';
import { getRequestSurface } from '@/lib/app-surface';
import { normalizeReport } from '@/lib/message-reports';
import { isAdminEmail } from '@/lib/admins';

/** User reports a companion message. The message is also hidden for them (metadata.hiddenByReport). */
export async function reportMessage(input: { reason: string; note?: string; content: string; messageId?: string; imageUrl?: string }) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Not signed in' };
    const r = normalizeReport(input);
    if (!r) return { success: false, error: 'Pick a reason first.' };
    try {
        const [{ n }] = await sql`SELECT COUNT(*)::int AS n FROM message_reports WHERE user_id = ${user.id} AND created_at > NOW() - INTERVAL '1 hour'`;
        if (n >= 30) return { success: false, error: 'Too many reports in a short time. Try again later.' };
        await sql`
            INSERT INTO message_reports (user_id, partner_id, message_id, reason, note, content, image_url, surface)
            VALUES (${user.id}, ${await resolveCompanionIdForWrite(user.id)}, ${r.messageId}, ${r.reason}, ${r.note}, ${r.content}, ${r.imageUrl}, ${await getRequestSurface()})`;
        if (r.messageId) {
            // mc:user-wide: the user's own assistant message with this id, whichever companion
            await sql`UPDATE messages SET metadata = COALESCE(metadata, '{}'::jsonb) || '{"hiddenByReport": true}'::jsonb
                      WHERE id::text = ${r.messageId} AND user_id = ${user.id} AND role = 'assistant'`;
        }
        return { success: true };
    } catch (err: any) {
        if (err?.code === '42P01') return { success: false, error: 'Reporting is being set up. Try again soon.' };
        console.error('[reports] insert failed:', err?.message);
        return { success: false, error: 'Could not send the report. Try again.' };
    }
}

/** Admin: recent reports. */
export async function listMessageReports(status: 'open' | 'all' = 'open') {
    const user = await getAuthUser();
    if (!user?.email || !isAdminEmail(user.email)) return { success: false, reports: [] as any[] };
    const rows = status === 'all'
        ? await sql`SELECT r.*, u.email FROM message_reports r LEFT JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC LIMIT 200`
        : await sql`SELECT r.*, u.email FROM message_reports r LEFT JOIN users u ON u.id = r.user_id WHERE r.status = 'open' ORDER BY r.created_at DESC LIMIT 200`;
    return { success: true, reports: rows.map((r: any) => ({ ...r, id: String(r.id), created_at: new Date(r.created_at).toISOString() })) };
}

export async function setMessageReportStatus(id: string, status: 'reviewed' | 'actioned' | 'dismissed') {
    const user = await getAuthUser();
    if (!user?.email || !isAdminEmail(user.email)) return { success: false };
    await sql`UPDATE message_reports SET status = ${status}, reviewed_at = NOW() WHERE id = ${id}`;
    return { success: true };
}
