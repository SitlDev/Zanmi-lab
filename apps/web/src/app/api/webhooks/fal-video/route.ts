import { NextResponse } from 'next/server';
import { completeVideoJob, extractFalVideoUrl, getJob, handleVideoJobError, verifyJobToken } from '@/lib/media-jobs';

export const dynamic = 'force-dynamic';

/**
 * fal queue webhook. URL carries ?job=<id>&token=<hmac>, signed when the job was submitted.
 * Body: { request_id, status: "OK" | "ERROR", payload, error }.
 */
export async function POST(req: Request) {
    const url = new URL(req.url);
    const jobId = url.searchParams.get('job') || '';
    if (!jobId || !verifyJobToken(jobId, url.searchParams.get('token'))) {
        return NextResponse.json({ ok: false }, { status: 401 });
    }

    const body: any = await req.json().catch(() => ({}));
    const job = await getJob(jobId);
    if (!job) return NextResponse.json({ ok: true });

    // Ignore callbacks for an earlier attempt that has since been retried.
    if (body.request_id && job.provider_request_id && body.request_id !== job.provider_request_id) {
        return NextResponse.json({ ok: true, ignored: 'stale request' });
    }

    const videoUrl = body.status === 'OK' ? extractFalVideoUrl(body.payload) : null;
    if (videoUrl) {
        await completeVideoJob(jobId, videoUrl);
    } else {
        const reason = body.error || body.payload_error || (body.status === 'OK' ? 'no video in result' : 'provider error');
        // fal puts the actual validation message (e.g. which field was rejected) in payload.detail.
        const detail = body.payload ? ` | detail: ${JSON.stringify(body.payload).slice(0, 500)}` : '';
        await handleVideoJobError(jobId, `fal webhook: ${typeof reason === 'string' ? reason : JSON.stringify(reason)}${detail}`);
    }
    return NextResponse.json({ ok: true });
}
