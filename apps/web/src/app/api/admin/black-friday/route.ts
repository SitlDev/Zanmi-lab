import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { isAdminRequest } from '@/lib/admin-session';
import { sendEmail } from '@/lib/email';
import { buildUnsubscribeUrls } from '@/lib/unsubscribe';
import {
    BF_CAMPAIGNS, BF_FROM, BF_SETTINGS_UNSUBSCRIBE, BF_STOP_AFTER_CONSECUTIVE_ERRORS,
    buildDryRun, fillUnsubscribe, isValidEmail, parseAudience, selectBlackFridayRecipients,
    sendBlackFridayBatch, subjectForMode, type AudienceRow, type BlackFridayAudience, type BlackFridayMode,
} from '@/lib/black-friday-campaign';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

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

async function loadAudience(audience: BlackFridayAudience): Promise<string[]> {
    const rows = await sql`
        SELECT email, plan_id, COALESCE(is_admin, FALSE) AS is_admin,
               COALESCE(marketing_opt_out, FALSE) AS marketing_opt_out
        FROM users
        WHERE email IS NOT NULL AND email <> ''
    `;
    return selectBlackFridayRecipients(rows as AudienceRow[], audience);
}

async function sentEmails(campaignId: string): Promise<Set<string>> {
    const rows = await sql`
        SELECT email FROM broadcast_sends
        WHERE campaign_id = ${campaignId} AND status = 'sent'
    `;
    return new Set(rows.map((r: any) => String(r.email).toLowerCase()));
}

function unauthorized() {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
}

function dryRunPayload(audience: BlackFridayAudience, recipients: string[], already: Set<string>) {
    const campaign = BF_CAMPAIGNS[audience];
    const alreadySent = recipients.filter((e) => already.has(e)).length;
    return { success: true, ...buildDryRun(campaign, recipients, alreadySent) };
}

export async function GET(req: Request) {
    if (!(await isAdminRequest())) return unauthorized();
    const url = new URL(req.url);
    const audience = parseAudience(url.searchParams.get('campaign'));
    try {
        await ensureTable();
        const audiences: BlackFridayAudience[] = audience ? [audience] : ['free', 'paid'];
        const campaigns = [];
        for (const a of audiences) {
            const recipients = await loadAudience(a);
            const already = await sentEmails(BF_CAMPAIGNS[a].id);
            campaigns.push(dryRunPayload(a, recipients, already));
        }
        return NextResponse.json(audience ? campaigns[0] : { success: true, mode: 'dry_run', campaigns: campaigns.map((c) => {
            const { success: _s, ...rest } = c;
            return rest;
        }) });
    } catch (e: any) {
        return NextResponse.json({ success: false, error: e?.message || 'preview failed' }, { status: 500 });
    }
}

export async function POST(req: Request) {
    if (!(await isAdminRequest())) return unauthorized();
    let body: any = {};
    try { body = await req.json(); } catch { /* empty */ }

    const audience = parseAudience(body?.campaign);
    if (!audience) {
        return NextResponse.json({ success: false, error: 'campaign must be "free" or "paid"' }, { status: 400 });
    }
    const campaign = BF_CAMPAIGNS[audience];
    const testEmail = typeof body?.testEmail === 'string' ? body.testEmail.trim().toLowerCase() : '';
    const confirm = body?.confirm === true;
    const mode: BlackFridayMode = testEmail ? 'test' : confirm ? 'send' : 'dry_run';

    try {
        await ensureTable();

        if (mode === 'dry_run') {
            const recipients = await loadAudience(audience);
            const already = await sentEmails(campaign.id);
            return NextResponse.json(dryRunPayload(audience, recipients, already));
        }

        if (mode === 'test') {
            if (!isValidEmail(testEmail)) {
                return NextResponse.json({ success: false, error: 'testEmail must be a single valid address' }, { status: 400 });
            }
            const sent = await deliverOne(campaign, testEmail, 'test');
            if (!sent.ok) {
                return NextResponse.json({ success: false, mode, campaignId: campaign.id, error: sent.error || 'test send failed' }, { status: 502 });
            }
            return NextResponse.json({
                success: true,
                mode,
                campaignId: campaign.id,
                subject: subjectForMode(campaign.subject, 'test'),
                sent: 1,
                to: testEmail,
            });
        }

        // Live send: explicit confirm already required to reach this branch.
        const recipients = await loadAudience(audience);
        const already = await sentEmails(campaign.id);
        const pending = recipients.filter((e) => !already.has(e));
        const result = await sendBlackFridayBatch(pending, {
            async claim(email) {
                const r = await sql`
                    INSERT INTO broadcast_sends (campaign_id, email) VALUES (${campaign.id}, ${email})
                    ON CONFLICT (campaign_id, email) DO NOTHING RETURNING email`;
                return r.length > 0;
            },
            async markSent(email) {
                await sql`UPDATE broadcast_sends SET status = 'sent', sent_at = NOW(), error = NULL WHERE campaign_id = ${campaign.id} AND email = ${email}`;
            },
            async release(email, error) {
                await sql`DELETE FROM broadcast_sends WHERE campaign_id = ${campaign.id} AND email = ${email} AND status = 'sending'`;
                void error;
            },
            async send(email) {
                return deliverOne(campaign, email, 'send');
            },
            sleep: (ms) => new Promise((res) => setTimeout(res, ms)),
        }, { stopAfterConsecutiveErrors: BF_STOP_AFTER_CONSECUTIVE_ERRORS });

        const alreadySent = already.size + result.sent + result.skipped;
        return NextResponse.json({
            success: true,
            mode,
            campaignId: campaign.id,
            audience,
            from: BF_FROM,
            subject: campaign.subject,
            eligible: recipients.length,
            alreadySent,
            ...result,
        });
    } catch (e: any) {
        return NextResponse.json({ success: false, error: e?.message || 'request failed' }, { status: 500 });
    }
}

async function deliverOne(
    campaign: (typeof BF_CAMPAIGNS)[BlackFridayAudience],
    email: string,
    mode: BlackFridayMode,
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
    let unsubscribeUrl = BF_SETTINGS_UNSUBSCRIBE;
    try {
        const urls = await buildUnsubscribeUrls(email);
        if (urls?.pageUrl) unsubscribeUrl = urls.pageUrl;
    } catch (e: any) {
        console.warn('[Black Friday] unsubscribe URL failed, using settings link:', e?.message);
    }
    const r: any = await sendEmail({
        to: email,
        from: BF_FROM,
        subject: subjectForMode(campaign.subject, mode),
        html: fillUnsubscribe(campaign.html, unsubscribeUrl),
        text: fillUnsubscribe(campaign.text, unsubscribeUrl),
        category: 'marketing',
        isGroup: true,
        skipAdminBcc: true,
        skipTranslation: true,
    });
    if (r?.success) return { ok: true };
    if (r?.skipped) return { ok: false, skipped: true };
    const err = typeof r?.error === 'string' ? r.error : (r?.error?.message || 'send failed');
    return { ok: false, error: err };
}
