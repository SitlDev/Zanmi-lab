import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/session';
import { executeUserProfileUpdate, UserProfileData } from '@/lib/user-profile';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
    try {
        const user = await getAuthUser();
        if (!user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const body: UserProfileData = await req.json();
        const result = await executeUserProfileUpdate(user.id, body);

        if (!result.success) {
            return NextResponse.json(result, { status: 400 });
        }

        return NextResponse.json(result, { status: 200 });
    } catch (err: any) {
        console.error('[API /api/user/profile] Error:', err);
        return NextResponse.json({ success: false, error: err.message || 'Internal error' }, { status: 500 });
    }
}
