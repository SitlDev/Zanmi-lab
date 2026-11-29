import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/session';
import { getJob, publicJobView, refreshVideoJob } from '@/lib/media-jobs';

export const dynamic = 'force-dynamic';

/** Status of one of the signed-in user's video jobs. Also checks fal directly if a webhook was missed. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    const user = await getAuthUser();
    if (!user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const { id } = await params;
    const job = await getJob(id);
    if (!job || job.user_id !== String(user.id)) {
        return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }
    const fresh = await refreshVideoJob(job);
    return NextResponse.json({ success: true, job: publicJobView(fresh) });
}
