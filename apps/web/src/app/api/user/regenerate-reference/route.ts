import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/session';
import { regenerateUserReferenceAvatar } from '@/actions/chat';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
    try {
        const user = await getAuthUser();
        if (!user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        let body = {};
        try {
            body = await req.json();
        } catch {
            body = {};
        }

        const result = await regenerateUserReferenceAvatar(body);
        if (!result.success) {
            return NextResponse.json(result, { status: 400 });
        }

        return NextResponse.json(result, { status: 200 });
    } catch (err: any) {
        console.error('[API /api/user/regenerate-reference] Error:', err);
        return NextResponse.json({ success: false, error: err.message || 'Internal error' }, { status: 500 });
    }
}
