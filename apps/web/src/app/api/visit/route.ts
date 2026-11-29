import { NextRequest, NextResponse } from 'next/server';
import { recordSiteVisit } from '@/actions/admin';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json().catch(() => ({}));
        const path = body.path || '/';
        const referrer = body.referrer || req.headers.get('referer') || req.headers.get('referrer') || undefined;
        const searchParams = body.searchParams || {};
        const sessionId = body.sessionId || undefined;
        const initialAttribution = body.initialAttribution || undefined;

        const result = await recordSiteVisit({
            path,
            referrer,
            searchParams,
            sessionId,
            initialAttribution,
        });

        return NextResponse.json(result);
    } catch (err: any) {
        console.error("[/api/visit] Error recording site visit:", err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const path = searchParams.get('path') || '/';
        const referrer = req.headers.get('referer') || req.headers.get('referrer') || undefined;
        
        const paramsObj: Record<string, string> = {};
        searchParams.forEach((value, key) => {
            if (key !== 'path') paramsObj[key] = value;
        });

        const result = await recordSiteVisit({
            path,
            referrer,
            searchParams: paramsObj,
        });

        return NextResponse.json(result);
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
