import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { isAdminRequest } from '@/lib/admin-session';
import { sendEmail } from '@/lib/email';
import {
    ACTIVE_WINDOW_HOURS, APOLOGY_CAMPAIGN, renderBodyHtml, sampleMasked, selectRecipients, sendCampaign,
    type CandidateRow,
} from '@/lib/broadcast';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const FROM = 'Zanmi <noreply@zanmi.app>'; // same default as lib/email.ts

async function ensureTable() {
    await sql`
        CREATE TABLE IF NOT EXISTS broadcast_sends (
            campaign_id TEXT NOT NULL,
            email TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'sending',
            error TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            sent_at TIMESTAMPTZ,
            PRIMARY KEY (campaign_id, email)
        )`;
}

/** Active = last_seen_at in the window OR sent a chat message in the window; has an email; not opted out. */
async function loadRecipients(): Promise<string[]> {
    // mc:user-wide: admin broadcast, activity is per account
    const rows = await sql`
        SELECT u.email, COALESCE(u.marketing_opt_out, FALSE) AS opted_out
        FROM users u
        WHERE u.email IS NOT NULL AND u.email <> ''
          AND (
            u.last_seen_at >= NOW() - (${ACTIVE_WINDOW_HOURS} * INTERVAL '1 hour')
            OR EXISTS (
                SELECT 1 FROM messages m
                WHERE m.user_id::text = u.id::text AND m.role = 'user'
                  AND m.created_at >= NOW() - (${ACTIVE_WINDOW_HOURS} * INTERVAL '1 hour')
            )
          )`;
    return selectRecipients(rows.map((r: any) => ({ email: r.email, optedOut: r.opted_out }) as CandidateRow));
}

async function alreadySentCount(campaignId: string): Promise<number> {
    const r = await sql`SELECT COUNT(*)::int AS n FROM broadcast_sends WHERE campaign_id = ${campaignId} AND status = 'sent'`;
    return Number(r[0]?.n || 0);
}

export async function GET() {
    if (!(await isAdminRequest())) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    try {
        await ensureTable();
        const recipients = await loadRecipients();
        return NextResponse.json({
            success: true,
            campaignId: APOLOGY_CAMPAIGN.id,
            count: recipients.length,
            samples: sampleMasked(recipients),
            alreadySent: await alreadySentCount(APOLOGY_CAMPAIGN.id),
            from: FROM,
            subject: APOLOGY_CAMPAIGN.subject,
            body: APOLOGY_CAMPAIGN.body,
            activeWindowHours: ACTIVE_WINDOW_HOURS,
        });
    } catch (e: any) {
        return NextResponse.json({ success: false, error: e?.message || 'preview failed' }, { status: 500 });
    }
}

/** POST { campaignId, confirm: true } sends the next batch; call again while `remaining` > 0. */
export async function POST(req: Request) {
    if (!(await isAdminRequest())) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    let body: any = {};
    try { body = await req.json(); } catch { /* empty */ }
    if (body?.campaignId !== APOLOGY_CAMPAIGN.id || body?.confirm !== true) {
        return NextResponse.json({ success: false, error: 'campaignId and confirm:true required' }, { status: 400 });
    }
    try {
        await ensureTable();
        const campaignId = APOLOGY_CAMPAIGN.id;
        const recipients = await loadRecipients();
        const html = renderBodyHtml(APOLOGY_CAMPAIGN.body);
        const result = await sendCampaign(recipients, {
            async claim(email) {
                // Atomic: a row in 'sending' or 'sent' blocks a second send (double-tap / two tabs).
                const r = await sql`
                    INSERT INTO broadcast_sends (campaign_id, email) VALUES (${campaignId}, ${email})
                    ON CONFLICT (campaign_id, email) DO NOTHING RETURNING email`;
                return r.length > 0;
            },
            async markSent(email) {
                await sql`UPDATE broadcast_sends SET status = 'sent', sent_at = NOW() WHERE campaign_id = ${campaignId} AND email = ${email}`;
            },
            async release(email) {
                await sql`DELETE FROM broadcast_sends WHERE campaign_id = ${campaignId} AND email = ${email} AND status = 'sending'`;
            },
            async send(email) {
                const r: any = await sendEmail({
                    to: email,
                    from: FROM,
                    subject: APOLOGY_CAMPAIGN.subject,
                    html,
                    category: 'notification', // opt-out check + unsubscribe link + List-Unsubscribe headers
                    footerReason: APOLOGY_CAMPAIGN.footerReason,
                    isGroup: true,
                    skipAdminBcc: true,
                    skipTranslation: true,
                });
                if (r?.success) return { ok: true };
                if (r?.skipped) return { ok: false, skipped: true };
                return { ok: false, error: typeof r?.error === 'string' ? r.error : (r?.error?.message || 'send failed') };
            },
            sleep: (ms) => new Promise(res => setTimeout(res, ms)),
        });
        return NextResponse.json({ success: true, campaignId, total: recipients.length, ...result, alreadySent: await alreadySentCount(campaignId) });
    } catch (e: any) {
        return NextResponse.json({ success: false, error: e?.message || 'send failed' }, { status: 500 });
    }
}
