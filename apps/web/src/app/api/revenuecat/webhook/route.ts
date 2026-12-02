import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { sql } from '@/lib/db';
import { setPaySourceActive } from '@/lib/subscription-sync';
import { storeActiveForEvent } from '@/lib/subscription-sources';

/**
 * RevenueCat → Zanmi: App Store / Play Store subscription events for Zanmi+.
 * Set this URL in RevenueCat → Project → Integrations → Webhooks, with the Authorization header value
 * equal to REVENUECAT_WEBHOOK_AUTH. The app logs into RevenueCat with the Zanmi user id, so app_user_id is ours.
 */
export const runtime = 'nodejs';

function authorized(req: NextRequest): boolean {
    const expected = process.env.REVENUECAT_WEBHOOK_AUTH;
    if (!expected) return false;
    const got = req.headers.get('authorization') || '';
    const a = Buffer.from(got);
    const b = Buffer.from(expected);
    const b2 = Buffer.from(`Bearer ${expected}`);
    return (a.length === b.length && timingSafeEqual(a, b)) || (a.length === b2.length && timingSafeEqual(a, b2));
}

export async function POST(req: NextRequest) {
    if (!authorized(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

    let body: any;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: 'bad json' }, { status: 400 });
    }
    const ev = body?.event;
    if (!ev?.type) return NextResponse.json({ error: 'no event' }, { status: 400 });

    const active = storeActiveForEvent(ev.type);
    if (active === null) return NextResponse.json({ ok: true, ignored: ev.type });

    // Anonymous RevenueCat ids ($RCAnonymousID:…) can't be matched to an account; aliases may hold ours.
    const ids: string[] = [ev.app_user_id, ev.original_app_user_id, ...(ev.aliases || [])]
        .filter((x: unknown): x is string => typeof x === 'string' && !x.startsWith('$RCAnonymousID'));
    let userId: string | null = null;
    for (const id of ids) {
        try {
            const rows = await sql`SELECT id FROM users WHERE id::text = ${id} LIMIT 1`;
            if (rows.length) { userId = String(rows[0].id); break; }
        } catch { /* not a valid id for this column type */ }
    }
    if (!userId) {
        console.warn(`[RevenueCat] ${ev.type}: no Zanmi user for ${ids.join(', ') || 'anonymous'}`);
        // 200 so RevenueCat doesn't retry forever; the purchase re-syncs when the user logs in and restores.
        return NextResponse.json({ ok: true, unmatched: true });
    }

    try {
        const plan = await setPaySourceActive(userId, 'store', active, {
            store_platform: ev.store === 'PLAY_STORE' ? 'android' : ev.store === 'APP_STORE' ? 'ios' : ev.store || null,
            store_product_id: ev.product_id || null,
            store_expires_at: ev.expiration_at_ms ? new Date(ev.expiration_at_ms).toISOString() : null,
            store_environment: ev.environment || null,
        });
        console.log(`[RevenueCat] ${ev.type} user=${userId} store_active=${active} plan=${plan ?? 'unchanged'}`);
        return NextResponse.json({ ok: true });
    } catch (err: any) {
        console.error('[RevenueCat] update failed:', err?.message);
        return NextResponse.json({ error: 'update failed' }, { status: 500 }); // RevenueCat retries
    }
}
