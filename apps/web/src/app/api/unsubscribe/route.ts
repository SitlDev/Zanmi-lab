import { NextResponse } from 'next/server';
import { setEmailOptOut, verifyUnsubscribeToken } from '@/lib/unsubscribe';

export const dynamic = 'force-dynamic';

function siteUrl(request: Request) {
    return (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/$/, '');
}

// RFC 8058 one-click unsubscribe: mail providers POST "List-Unsubscribe=One-Click" to the URL
// from the List-Unsubscribe header (token in the query string). The /unsubscribe page's confirm
// button posts here too (token in the form body) and is redirected back to the page.
export async function POST(request: Request) {
    const url = new URL(request.url);
    let token = url.searchParams.get('token');
    let fromPage = false;

    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
        try {
            const form = await request.formData();
            const formToken = form.get('token');
            if (typeof formToken === 'string' && formToken) {
                token = formToken;
                fromPage = form.get('source') === 'page';
            }
        } catch {
            // ignore malformed bodies; fall back to the query-string token
        }
    }

    const email = await verifyUnsubscribeToken(token);
    if (!email) {
        if (fromPage) return NextResponse.redirect(`${siteUrl(request)}/unsubscribe?status=invalid`, 303);
        return NextResponse.json({ ok: false, error: 'Invalid or expired unsubscribe link.' }, { status: 400 });
    }

    try {
        await setEmailOptOut(email, true);
    } catch (err: any) {
        console.error('[Unsubscribe] Failed to record opt-out:', err?.message);
        if (fromPage) return NextResponse.redirect(`${siteUrl(request)}/unsubscribe?status=error`, 303);
        return NextResponse.json({ ok: false, error: 'Could not update preferences. Please try again.' }, { status: 500 });
    }

    if (fromPage) return NextResponse.redirect(`${siteUrl(request)}/unsubscribe?status=done`, 303);
    return NextResponse.json({ ok: true });
}

// A plain GET (someone opening the header URL in a browser, or a link scanner) must not
// unsubscribe; send it to the confirmation page instead.
export async function GET(request: Request) {
    const token = new URL(request.url).searchParams.get('token') || '';
    return NextResponse.redirect(`${siteUrl(request)}/unsubscribe?token=${encodeURIComponent(token)}`, 303);
}
