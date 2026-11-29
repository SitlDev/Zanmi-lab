import 'server-only';
import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'crypto';

/**
 * Shared guard for /api/cron/* routes.
 *
 * Accepts `Authorization: Bearer <CRON_SECRET>` or `x-cron-secret: <CRON_SECRET>`.
 * Fails closed: if CRON_SECRET is not configured every request is rejected (503),
 * a missing/wrong secret gets 401. Query-string secrets are not accepted (they end
 * up in proxy/access logs).
 *
 * Usage:
 *   const denied = requireCronAuth(request);
 *   if (denied) return denied;
 */
export function requireCronAuth(request: Request): NextResponse | null {
    const expected = process.env.CRON_SECRET;
    if (!expected || expected.length < 16) {
        console.error('[Cron Auth] CRON_SECRET is not configured (or too short) - rejecting cron request');
        return NextResponse.json({ error: 'Cron is not configured.' }, { status: 503 });
    }

    const auth = request.headers.get('authorization') || '';
    const bearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
    const provided = bearer || request.headers.get('x-cron-secret')?.trim() || '';

    if (!provided || !safeEqual(provided, expected)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return null;
}

function safeEqual(a: string, b: string): boolean {
    // Hash both sides so lengths always match and the compare is constant-time.
    const ha = createHash('sha256').update(a).digest();
    const hb = createHash('sha256').update(b).digest();
    return timingSafeEqual(ha, hb);
}
