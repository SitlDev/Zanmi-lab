import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'crypto';
import { sql } from '@/lib/db';
import { stripe } from '@/lib/stripe';

/**
 * KSDB stats feed for admin.knotstranded.com (Zanmi project page).
 *
 * GET /api/ksdb-stats with `Authorization: Bearer <KSDB_STATS_TOKEN>`.
 * Read-only aggregates: users, plans, activity, photos/videos (with engine mix), voice minutes, revenue from Stripe,
 * and recent errors. No emails, names, messages, prompts or media leave the app. Admin accounts are excluded.
 * The token is separate from CRON_SECRET on purpose: KSDB can read stats but can't trigger cron jobs.
 */
export const dynamic = 'force-dynamic';
export const revalidate = 0;

function sameToken(a: string, b: string) {
    const h = (s: string) => createHash('sha256').update(s).digest();
    return timingSafeEqual(h(a), h(b));
}

const num = (v: unknown) => Number(v) || 0;

async function stripeRevenue() {
    // Active and trialing subscriptions, normalized to a monthly amount (MRR), plus last-30-day charges.
    let mrrCents = 0, active = 0, trialing = 0, pastDue = 0;
    const byPrice: Record<string, { label: string; n: number; mrr: number }> = {};
    for (const status of ['active', 'trialing', 'past_due'] as const) {
        for await (const sub of stripe.subscriptions.list({ status, limit: 100, expand: ['data.items.data.price'] })) {
            if (status === 'active') active++; else if (status === 'trialing') trialing++; else pastDue++;
            if (status === 'trialing') continue;
            for (const it of sub.items.data) {
                const p = it.price;
                const unit = (p.unit_amount || 0) * (it.quantity || 1);
                const iv = p.recurring?.interval, n = p.recurring?.interval_count || 1;
                const monthly = iv === 'year' ? unit / (12 * n) : iv === 'week' ? (unit * 52) / (12 * n) : iv === 'day' ? (unit * 365) / (12 * n) : unit / n;
                mrrCents += monthly;
                const label = (p.nickname || p.id) + (iv ? ` (${iv})` : '');
                byPrice[label] = byPrice[label] || { label, n: 0, mrr: 0 };
                byPrice[label].n++; byPrice[label].mrr += monthly / 100;
            }
        }
    }
    let charged30 = 0, refunded30 = 0, charges30 = 0;
    const since = Math.floor(Date.now() / 1000) - 30 * 86400;
    for await (const ch of stripe.charges.list({ created: { gte: since }, limit: 100 })) {
        if (ch.paid && ch.status === 'succeeded') { charged30 += ch.amount; charges30++; }
        refunded30 += ch.amount_refunded || 0;
    }
    return {
        mrr: Math.round(mrrCents) / 100, activeSubscriptions: active, trialing, pastDue,
        byPrice: Object.values(byPrice).sort((a, b) => b.mrr - a.mrr).map((x) => ({ ...x, mrr: Math.round(x.mrr * 100) / 100 })),
        last30: { charged: charged30 / 100, refunded: refunded30 / 100, net: (charged30 - refunded30) / 100, charges: charges30 },
    };
}

export async function GET(request: Request) {
    const expected = process.env.KSDB_STATS_TOKEN || '';
    if (expected.length < 16) return NextResponse.json({ error: 'KSDB_STATS_TOKEN is not set on Zanmi.' }, { status: 503 });
    const auth = request.headers.get('authorization') || '';
    const provided = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
    if (!provided || !sameToken(provided, expected)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const safe = async <T,>(label: string, fn: () => Promise<T>): Promise<T | { error: string }> => {
        try { return await fn(); } catch (e: any) { console.warn(`[KSDB stats] ${label} failed:`, e?.message); return { error: String(e?.message || e).slice(0, 160) }; }
    };
    const NOT_ADMIN = sql`COALESCE(u.is_admin, false) = false`;

    const [users, plans, signups, activity, media, voice, quota, errors, revenue] = await Promise.all([
        safe('users', async () => {
            const [r] = await sql`
                SELECT COUNT(*) AS total,
                       COUNT(*) FILTER (WHERE u.created_at >= NOW() - INTERVAL '1 day') AS new1,
                       COUNT(*) FILTER (WHERE u.created_at >= NOW() - INTERVAL '7 days') AS new7,
                       COUNT(*) FILTER (WHERE u.created_at >= NOW() - INTERVAL '30 days') AS new30,
                       COUNT(*) FILTER (WHERE u.last_seen_at >= NOW() - INTERVAL '1 day') AS active1,
                       COUNT(*) FILTER (WHERE u.last_seen_at >= NOW() - INTERVAL '7 days') AS active7,
                       COUNT(*) FILTER (WHERE u.last_seen_at >= NOW() - INTERVAL '30 days') AS active30,
                       COUNT(*) FILTER (WHERE u.stripe_subscription_id IS NOT NULL AND COALESCE(u.plan_id, 'signal') <> 'signal') AS paying
                FROM users u WHERE ${NOT_ADMIN}`;
            return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, num(v)]));
        }),
        safe('plans', async () => (await sql`
            SELECT COALESCE(u.plan_id, 'signal') AS plan, COUNT(*) AS n,
                   COUNT(*) FILTER (WHERE u.stripe_subscription_id IS NOT NULL) AS with_subscription
            FROM users u WHERE ${NOT_ADMIN} GROUP BY 1 ORDER BY n DESC`).map((r: any) => ({ plan: r.plan, users: num(r.n), withSubscription: num(r.with_subscription) }))),
        safe('signups', async () => (await sql`
            SELECT to_char(date_trunc('day', u.created_at), 'YYYY-MM-DD') AS day, COUNT(*) AS n
            FROM users u WHERE ${NOT_ADMIN} AND u.created_at >= NOW() - INTERVAL '30 days' GROUP BY 1 ORDER BY 1`).map((r: any) => ({ day: r.day, n: num(r.n) }))),
        safe('activity', async () => {
            const [r] = await sql`
                SELECT COUNT(*) FILTER (WHERE m.role = 'user' AND m.created_at >= NOW() - INTERVAL '1 day') AS user_msgs1,
                       COUNT(*) FILTER (WHERE m.role = 'user' AND m.created_at >= NOW() - INTERVAL '7 days') AS user_msgs7,
                       COUNT(DISTINCT m.user_id) FILTER (WHERE m.role = 'user' AND m.created_at >= NOW() - INTERVAL '7 days') AS chatters7,
                       COUNT(*) FILTER (WHERE m.metadata->>'imageUrl' IS NOT NULL AND m.created_at >= NOW() - INTERVAL '1 day') AS photos1,
                       COUNT(*) FILTER (WHERE m.metadata->>'imageUrl' IS NOT NULL AND m.created_at >= NOW() - INTERVAL '7 days') AS photos7,
                       COUNT(*) FILTER (WHERE m.metadata->>'videoUrl' IS NOT NULL AND m.created_at >= NOW() - INTERVAL '7 days') AS videos7
                FROM messages m JOIN users u ON u.id = m.user_id
                WHERE m.created_at >= NOW() - INTERVAL '7 days' AND ${NOT_ADMIN}`;
            return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, num(v)]));
        }),
        safe('media', async () => (await sql`
            SELECT COALESCE(substring(md.metadata::text from '"engine"\\s*:\\s*"([^"]+)"'), 'unknown') AS engine, COUNT(*) AS n
            FROM media md WHERE md.created_at >= NOW() - INTERVAL '7 days' AND md.content_type LIKE 'image/%'
            GROUP BY 1 ORDER BY n DESC LIMIT 12`).map((r: any) => ({ engine: r.engine, photos: num(r.n) }))),
        safe('voice', async () => {
            const [r] = await sql`
                SELECT COUNT(*) FILTER (WHERE c.created_at >= NOW() - INTERVAL '7 days') AS calls7,
                       COALESCE(SUM(c.duration_secs) FILTER (WHERE c.created_at >= NOW() - INTERVAL '7 days'), 0) AS secs7,
                       COUNT(*) FILTER (WHERE c.created_at >= NOW() - INTERVAL '30 days') AS calls30,
                       COALESCE(SUM(c.duration_secs) FILTER (WHERE c.created_at >= NOW() - INTERVAL '30 days'), 0) AS secs30,
                       COUNT(DISTINCT c.user_id) FILTER (WHERE c.created_at >= NOW() - INTERVAL '30 days') AS callers30
                FROM calls c JOIN users u ON u.id = c.user_id WHERE c.created_at >= NOW() - INTERVAL '30 days' AND ${NOT_ADMIN}`;
            return { calls7: num(r.calls7), minutes7: Math.round(num(r.secs7) / 60), calls30: num(r.calls30), minutes30: Math.round(num(r.secs30) / 60), callers30: num(r.callers30) };
        }),
        safe('quota', async () => {
            const [r] = await sql`SELECT COALESCE(SUM(used), 0) AS used, COUNT(*) AS users FROM image_quota WHERE month_key = to_char(NOW(), 'YYYY-MM')`;
            return { freeImagesUsedThisMonth: num(r.used), usersWithFreeImages: num(r.users) };
        }),
        safe('errors', async () => {
            const [c] = await sql`SELECT COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '1 day') AS d1, COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days') AS d7 FROM error_events WHERE created_at >= NOW() - INTERVAL '7 days'`;
            const top = await sql`
                SELECT fingerprint, MAX(source) AS source, MAX(route) AS route, left(MAX(message), 160) AS message, COUNT(*) AS n, MAX(created_at) AS last
                FROM error_events WHERE created_at >= NOW() - INTERVAL '7 days' GROUP BY fingerprint ORDER BY n DESC LIMIT 8`;
            return { last24h: num(c.d1), last7d: num(c.d7), top: top.map((r: any) => ({ source: r.source, route: r.route, message: r.message, n: num(r.n), last: r.last })) };
        }),
        safe('revenue', stripeRevenue),
    ]);

    return NextResponse.json(
        { app: 'Zanmi', site: 'https://zanmi.app', generatedAt: new Date().toISOString(), users, plans, signups, activity, photoEngines7d: media, voice, quota, errors, revenue },
        { headers: { 'Cache-Control': 'no-store' } },
    );
}
