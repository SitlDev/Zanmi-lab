import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { activePartnerIdForColumn } from '@/lib/active-companion';
import { getHourInTimezone, getPeriodFromHour, getTimezoneFromLocation, isValidTimezone } from '@/utils/timeContext';
import { dispatchCompanionEveningCheckin } from '@/actions/companion-checkin';
import { requireCronAuth } from '@/lib/cron-auth';
import { decideOutreach, formatOutreachSummary, isPlusPlan, nextOutreachState, normalizeUserMetadata, shouldEmail, stageSituation, summarizeOutreachRun } from '@/lib/companion-outreach';
import { readTemporaryPremiumConfig } from '@/lib/system-settings';
import { isAdminEmail } from '@/lib/admins';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Companion reaches out first (hourly). See lib/companion-outreach.ts for the rules:
 * stages at 1/3/7 days since the user's last message, one per stage, 10 AM–9 PM local,
 * saved into chat; email only at 3/7 days and only when not opted out.
 * Free: 3 and 7 days. Zanmi+: 1, 3 and 7 days. Text only.
 */
export async function GET(request: Request) {
    return handle(request);
}

export async function POST(request: Request) {
    return handle(request);
}

async function handle(request: Request) {
    const denied = requireCronAuth(request);
    if (denied) return denied;

    const url = new URL(request.url);
    const forceUserId = url.searchParams.get('forceUserId');
    const dryRun = url.searchParams.get('dryRun') === 'true';
    const startedAt = Date.now();

    try {
        const now = new Date();
        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app';
        let tempPremium = false;
        try { tempPremium = (await readTemporaryPremiumConfig()).enabled; } catch {}

        const candidates: any[] = await sql`
            SELECT DISTINCT ON (u.id)
                u.id, u.email, u.name AS user_name, u.bio AS user_bio, u.plan_id,
                u.timezone AS user_timezone, u.initial_timezone, u.metadata AS user_metadata,
                COALESCE(u.marketing_opt_out, FALSE) AS marketing_opt_out,
                s.notifs_enabled,
                lm.last_user_message_at,
                p.id AS partner_id, p.name AS partner_name, p.avatar_id, p.avatar_gender,
                p.temperament, p.humor, p.love_language, p.custom_traits, p.residence AS partner_residence
            FROM users u
            JOIN partners p ON p.id = ${activePartnerIdForColumn('u.id')}
            LEFT JOIN user_settings s ON s.user_id = u.id
            JOIN LATERAL (
                SELECT MAX(m.created_at) AS last_user_message_at
                FROM messages m WHERE m.user_id = u.id AND m.role = 'user'
            ) lm ON TRUE
            WHERE (${forceUserId}::text IS NULL OR u.id::text = ${forceUserId})
              AND lm.last_user_message_at IS NOT NULL
              AND lm.last_user_message_at <= NOW() - INTERVAL '1 day'
              AND lm.last_user_message_at >= NOW() - INTERVAL '30 days'
              AND COALESCE(u.metadata->>'companion_outreach_enabled', 'true') <> 'false'
            ORDER BY u.id, p.id
        `;
        // One row per user (a user with two partners must not get two messages), newest first, cap 200.
        candidates.sort((a, b) => new Date(b.last_user_message_at).getTime() - new Date(a.last_user_message_at).getTime());
        candidates.splice(200);

        const dispatched: any[] = [];
        const skipped: any[] = [];
        let sends = 0;

        for (const c of candidates) {
            if (sends >= 25) break; // per-run cap

            const meta = normalizeUserMetadata(c.user_metadata);
            let tz = c.user_timezone || c.initial_timezone || meta.last_timezone;
            if (!tz || !isValidTimezone(tz)) tz = getTimezoneFromLocation(c.partner_residence || '', 'America/New_York');
            if (!isValidTimezone(tz)) tz = 'America/New_York';
            const localHour = getHourInTimezone(now, tz);

            const isPlus = isPlusPlan(c.plan_id) || tempPremium || (c.email ? isAdminEmail(c.email) : false);
            const decision = decideOutreach({
                now,
                lastUserMessageAt: c.last_user_message_at ? new Date(c.last_user_message_at) : null,
                localHour,
                isPlus,
                outreachEnabled: meta.companion_outreach_enabled !== false && meta.companion_outreach_enabled !== 'false',
                state: meta.companion_outreach || null,
                lastOutreachAt: meta.last_outreach_at ? new Date(meta.last_outreach_at) : null,
            });
            if (!decision.send) {
                skipped.push({ userId: c.id, reason: decision.reason });
                continue;
            }

            const email = shouldEmail(decision.stage, {
                marketingOptOut: c.marketing_opt_out,
                notifsEnabled: c.notifs_enabled,
                hasEmail: !!c.email,
            });

            if (dryRun) {
                dispatched.push({ userId: c.id, stage: decision.stage, email, tz, localHour, dryRun: true });
                continue;
            }

            // Claim the stage first so a crash or overlapping run can't double-send.
            // Write a clean object (heals string/array metadata) and only claim if no outreach in the
            // last 20h, checked in the same statement. Objects are passed as-is: postgres.js
            // JSON-encodes jsonb params itself, so JSON.stringify here would double-encode.
            const state = nextOutreachState(meta.companion_outreach, decision.anchor, decision.stage);
            const claimed = await sql`
                UPDATE users
                SET metadata = ${sql.json({ ...meta, companion_outreach: state, last_outreach_at: new Date().toISOString() } as any)}
                WHERE id = ${c.id}
                  AND NOT (
                      jsonb_typeof(metadata) = 'object'
                      AND metadata ? 'last_outreach_at'
                      AND (metadata->>'last_outreach_at')::timestamptz > NOW() - INTERVAL '20 hours'
                  )
                RETURNING id
            `;
            if (claimed.length === 0) {
                skipped.push({ userId: c.id, reason: 'recent outreach (shared cooldown)' });
                continue;
            }
            sends++;

            const result = await dispatchCompanionEveningCheckin({
                user: { id: c.id, email: c.email, name: c.user_name, bio: c.user_bio, timezone: tz, metadata: meta },
                partner: {
                    id: c.partner_id, name: c.partner_name, avatar_id: c.avatar_id, avatar_gender: c.avatar_gender,
                    temperament: c.temperament, humor: c.humor, love_language: c.love_language, custom_traits: c.custom_traits,
                },
                siteUrl,
                sendEmailToo: email,
                stage: decision.stage,
                situation: stageSituation(decision.stage),
                timeOfDay: getPeriodFromHour(localHour),
            });

            (result.success ? dispatched : skipped).push({
                userId: c.id, stage: decision.stage, emailSent: result.emailSent, messageInserted: result.messageInserted,
                ...(result.success ? {} : { reason: result.error || 'dispatch failure' }),
            });
        }

        // One summary line per run for the Railway logs: counts only, no IDs, emails or message text.
        const summary = summarizeOutreachRun({ dryRun, scanned: candidates.length, dispatched, skipped, ms: Date.now() - startedAt });
        const summaryLine = formatOutreachSummary(summary);
        console.log(summaryLine);

        // Railway hosts this hourly job (vercel.json crons do not run there). Probe
        // image-engine wallets every 6h so admin is emailed before generation 402s.
        let imageCreditsProbedAt: string | null = null;
        if (!dryRun && now.getUTCHours() % 6 === 0) {
            try {
                const { refreshImageProviderCredits } = await import('@/lib/image-provider-credits');
                const snap = await refreshImageProviderCredits();
                imageCreditsProbedAt = snap.probedAt || null;
            } catch (creditErr: any) {
                console.warn('[Cron Companion Outreach] image credit probe skipped:', creditErr?.message);
            }
        }

        return NextResponse.json({
            success: true,
            timestamp: now.toISOString(),
            summary,
            summaryLine,
            scanned: candidates.length,
            dispatchedCount: dispatched.length,
            skippedCount: skipped.length,
            imageCreditsProbedAt,
            dispatched,
            skipped: skipped.slice(0, 50),
        });
    } catch (err: any) {
        console.error('[Cron Companion Outreach] Unhandled error:', err?.message);
        console.log(`[Outreach] run failed dryRun=${dryRun} ms=${Date.now() - startedAt}`);
        return NextResponse.json({ error: 'Companion outreach failed.' }, { status: 500 });
    }
}
