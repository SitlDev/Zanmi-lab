import { NextResponse } from 'next/server';
import { adminGetLiveChatFeed, adminGetLiveChatStats } from '@/actions/admin';
import { isAdminRequest } from '@/lib/admin-session';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: Request) {
    if (!(await isAdminRequest())) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    try {
        const { searchParams } = new URL(req.url);
        const since = searchParams.get('since') || undefined;
        const limitStr = searchParams.get('limit');
        const limit = limitStr ? parseInt(limitStr, 10) : undefined;
        const userId = searchParams.get('userId') || undefined;
        const getStats = searchParams.get('stats') === 'true';

        if (getStats) {
            const statsRes = await adminGetLiveChatStats();
            return NextResponse.json(statsRes);
        }

        const feedRes = await adminGetLiveChatFeed({ since, limit, userId });
        return NextResponse.json(feedRes);
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
    }
}
