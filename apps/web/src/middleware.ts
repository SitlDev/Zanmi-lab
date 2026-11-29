import { type NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';

// ── In-memory rate limiter (per-IP, per-path prefix) ─────────────────────────
const rateLimitStore = new Map<string, { count: number; windowStart: number }>();

const RATE_LIMIT_RULES: { prefix: string; max: number; windowMs: number }[] = [
    { prefix: '/api/sync',        max: 30, windowMs: 60_000 },
    { prefix: '/api/debug-image', max: 10, windowMs: 60_000 },
    { prefix: '/api/generate',    max: 10, windowMs: 60_000 },
    { prefix: '/api/auth',        max: 100, windowMs: 60_000 }, // NextAuth polls frequently
    { prefix: '/api/stripe',      max: 20, windowMs: 60_000 },
];

function checkRateLimit(ip: string, pathname: string): { limited: boolean; retryAfter?: number } {
    const rule = RATE_LIMIT_RULES.find(r => pathname.startsWith(r.prefix));
    if (!rule) return { limited: false };
    const key = `${ip}::${rule.prefix}`;
    const now = Date.now();
    const entry = rateLimitStore.get(key);
    if (!entry || now - entry.windowStart > rule.windowMs) {
        rateLimitStore.set(key, { count: 1, windowStart: now });
        return { limited: false };
    }
    if (entry.count >= rule.max) {
        return { limited: true, retryAfter: Math.ceil((rule.windowMs - (now - entry.windowStart)) / 1000) };
    }
    entry.count++;
    return { limited: false };
}

setInterval(() => {
    const now = Date.now();
    const maxWindow = Math.max(...RATE_LIMIT_RULES.map(r => r.windowMs));
    for (const [key, entry] of rateLimitStore.entries()) {
        if (now - entry.windowStart > maxWindow) rateLimitStore.delete(key);
    }
}, 5 * 60_000);

import { auth } from '@/auth';
import { BOT_NOISE_TAG, isBogusServerActionRequest } from '@/lib/bot-noise';

// Protected path prefixes — redirect to login if no session
const PROTECTED = ['/app', '/onboarding', '/checkout', '/auth/post-login'];

export async function middleware(request: NextRequest) {
    const host = request.headers.get('host') || '';
    if (host.startsWith('www.')) {
        const nonWwwHost = host.slice(4);
        const newUrl = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${nonWwwHost}`);
        return NextResponse.redirect(newUrl, 301);
    }

    const { pathname } = request.nextUrl;

    // Scanner noise: a POST with a made-up Server Action id (e.g. "cachefn") makes
    // Next's action handler throw a 500. Real clients always send the build's hex id.
    if (isBogusServerActionRequest(request.method, request.headers)) {
        console.warn(BOT_NOISE_TAG, 'rejected bogus server action', request.method, pathname.slice(0, 120));
        return new NextResponse('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    }

    // Rate limiting
    if (pathname.startsWith('/api/')) {
        const ip =
            request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
            request.headers.get('x-real-ip') ||
            '127.0.0.1';
        const { limited, retryAfter } = checkRateLimit(ip, pathname);
        if (limited) {
            return new NextResponse(
                JSON.stringify({ error: 'Too many requests. Please slow down.' }),
                {
                    status: 429,
                    headers: {
                        'Content-Type': 'application/json',
                        'Retry-After': String(retryAfter ?? 30),
                    },
                }
            );
        }
    }

    // Pricing cohort assignment (A/B test disabled - all users see $9.99/mo)
    let pricingCohort = request.cookies.get('zanmi_pricing_cohort')?.value;
    const queryCohort = request.nextUrl.searchParams.get('cohort')?.toUpperCase();

    let shouldSetCohortCookie = false;
    if (queryCohort === 'A' || queryCohort === 'B') {
        pricingCohort = queryCohort;
        shouldSetCohortCookie = true;
    } else if (!pricingCohort || (pricingCohort !== 'A' && pricingCohort !== 'B')) {
        pricingCohort = Math.random() < 0.5 ? 'A' : 'B';
        shouldSetCohortCookie = true;
    }

    // Helper to attach cohort cookie to any response
    const attachCohortCookie = (res: NextResponse) => {
        if (shouldSetCohortCookie && pricingCohort) {
            res.cookies.set('zanmi_pricing_cohort', pricingCohort, {
                maxAge: 30 * 24 * 60 * 60, // 30 days
                path: '/',
                sameSite: 'lax',
            });
        }
        return res;
    };

    // Auth guard
    const isProtected = PROTECTED.some(p => pathname.startsWith(p));
    if (isProtected) {
        try {
            const session = await auth();
            if (!session) {
                const loginUrl = new URL('/auth/login', request.url);
                const fullTarget = pathname + (request.nextUrl.search || '');
                loginUrl.searchParams.set('callbackUrl', fullTarget);
                if (pathname.startsWith('/checkout')) {
                    loginUrl.searchParams.set('mode', 'signup');
                }
                return attachCohortCookie(NextResponse.redirect(loginUrl));
            }
        } catch (err) {
            const loginUrl = new URL('/auth/login', request.url);
            const fullTarget = pathname + (request.nextUrl.search || '');
            loginUrl.searchParams.set('callbackUrl', fullTarget);
            if (pathname.startsWith('/checkout')) {
                loginUrl.searchParams.set('mode', 'signup');
            }
            return attachCohortCookie(NextResponse.redirect(loginUrl));
        }
    }

    return attachCohortCookie(NextResponse.next());
}

export const config = {
    matcher: [
        '/((?!api/health|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
};
