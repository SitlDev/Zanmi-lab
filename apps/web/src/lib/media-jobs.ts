/**
 * Background video jobs.
 *
 * Flow: the app records a job, submits it to fal's queue with a webhook, and returns
 * right away. fal calls /api/webhooks/fal-video when the clip is done; the result is
 * copied into the media table and written onto the chat message. If a webhook is
 * missed, refreshVideoJob() asks fal directly (used by the status endpoint).
 * Nothing waits on an open request, so closing the app or a deploy doesn't lose work.
 */
import { sql } from '@/lib/db';
import { resolveCompanionIdForWrite } from '@/lib/active-companion';
import { buildFalVideoInput, extractFalVideoUrl, signJobToken, siteUrl, verifyJobToken } from '@/lib/media-jobs-core';

export { buildFalVideoInput, extractFalVideoUrl, signJobToken, verifyJobToken };
import { normalizeMessageMetadata } from '@/lib/utils/metadata';
import { persistVideoUrl } from '@/lib/video-storage';

export type VideoJobStatus = 'queued' | 'processing' | 'succeeded' | 'failed';

export interface VideoJob {
    id: string;
    user_id: string;
    message_id: string | null;
    status: VideoJobStatus;
    model: string | null;
    provider_request_id: string | null;
    status_url: string | null;
    response_url: string | null;
    input: { imageUrl: string; prompt: string };
    result_url: string | null;
    error: string | null;
    attempts: number;
    last_checked_at: string | null;
    created_at: string;
}

const MAX_ATTEMPTS = 2;
/** A job still open after this long is treated as failed. */
const JOB_TTL_MS = 20 * 60 * 1000;

export function falVideoModel(): string {
    return (process.env.FAL_VIDEO_MODEL || 'fal-ai/minimax/hailuo-02/standard/image-to-video').trim();
}

function falKey(): string | undefined {
    return process.env.FAL_KEY || process.env.FAL_AI_KEY;
}

async function mergeMessageMetadata(messageId: string | null, userId: string, patch: Record<string, any>) {
    if (!messageId) return;
    try {
        const rows = await sql`SELECT metadata FROM messages WHERE id::text = ${messageId} AND user_id::text = ${userId} LIMIT 1`;
        if (rows.length === 0) return;
        const merged = { ...normalizeMessageMetadata(rows[0].metadata), ...patch };
        await sql`UPDATE messages SET metadata = ${JSON.stringify(merged)}::jsonb WHERE id::text = ${messageId} AND user_id::text = ${userId}`;
    } catch (err: any) {
        console.warn('[Video Jobs] Could not update message metadata:', err?.message);
    }
}

async function submitToFal(job: VideoJob): Promise<void> {
    const key = falKey();
    if (!key) throw new Error('FAL_KEY is not configured');
    const model = job.model || falVideoModel();
    const base = siteUrl();
    if (!base) throw new Error('NEXT_PUBLIC_SITE_URL is not set, so fal cannot call back');
    const webhook = `${base}/api/webhooks/fal-video?job=${job.id}&token=${signJobToken(job.id)}`;

    const res = await fetch(`https://queue.fal.run/${model}?fal_webhook=${encodeURIComponent(webhook)}`, {
        method: 'POST',
        headers: { Authorization: `Key ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(buildFalVideoInput(job.input.imageUrl, job.input.prompt)),
    });
    if (!res.ok) {
        throw new Error(`fal submit HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    }
    const data = await res.json();
    const requestId = data.request_id;
    if (!requestId) throw new Error(`fal returned no request_id: ${JSON.stringify(data).slice(0, 200)}`);

    // mc:user-wide: updates one job by id
    await sql`
        UPDATE media_jobs
        SET status = 'processing', provider_request_id = ${requestId},
            status_url = ${data.status_url || `https://queue.fal.run/${model}/requests/${requestId}/status`},
            response_url = ${data.response_url || `https://queue.fal.run/${model}/requests/${requestId}`},
            attempts = attempts + 1, error = NULL, updated_at = NOW()
        WHERE id = ${job.id}
    `;
    console.log(`[Video Jobs] Job ${job.id} submitted to fal ${model} (request ${requestId}, attempt ${job.attempts + 1}, frame ${String(job.input.imageUrl).slice(0, 80)}, prompt ${job.input.prompt.length} chars)`);
}

/** Creates a job, submits it, and returns immediately. */
export async function createVideoJob(params: {
    userId: string;
    messageId?: string | null;
    imageUrl: string;
    prompt: string;
}): Promise<{ success: true; jobId: string } | { success: false; error: string }> {
    const rows = await sql`
        INSERT INTO media_jobs (user_id, message_id, kind, provider, model, input, partner_id)
        VALUES (${params.userId}, ${params.messageId || null}, 'video', 'fal', ${falVideoModel()},
                ${JSON.stringify({ imageUrl: params.imageUrl, prompt: params.prompt })}::jsonb,
                ${await resolveCompanionIdForWrite(params.userId)})
        RETURNING *
    `;
    const job = rows[0] as unknown as VideoJob;
    await mergeMessageMetadata(job.message_id, job.user_id, { videoJobId: job.id, videoStatus: 'processing' });
    try {
        await submitToFal(job);
        return { success: true, jobId: job.id };
    } catch (err: any) {
        await markFailed(job, err?.message || String(err));
        return { success: false, error: 'Could not start the video right now. Please try again.' };
    }
}

async function markFailed(job: VideoJob, error: string) {
    console.warn(`[Video Jobs] Job ${job.id} failed: ${error}`);
    await sql`UPDATE media_jobs SET status = 'failed', error = ${error.slice(0, 1000)}, updated_at = NOW() WHERE id = ${job.id} AND status <> 'succeeded'`;
    await mergeMessageMetadata(job.message_id, job.user_id, {
        videoStatus: 'failed',
        videoError: "I couldn't finish that video. Ask me again and I'll try once more.",
    });
}

/** Called with a finished clip URL (from the webhook or a status check). Idempotent. */
export async function completeVideoJob(jobId: string, providerVideoUrl: string): Promise<VideoJob | null> {
    // Claim the job so a webhook and a status check can't both save the video.
    const claimed = await sql`
        UPDATE media_jobs SET status = 'succeeded', updated_at = NOW()
        WHERE id = ${jobId} AND status IN ('queued', 'processing')
        RETURNING *
    `;
    if (claimed.length === 0) return getJob(jobId);
    const job = claimed[0] as unknown as VideoJob;
    const url = await persistVideoUrl(providerVideoUrl, job.user_id);
    await sql`UPDATE media_jobs SET result_url = ${url}, updated_at = NOW() WHERE id = ${jobId}`;
    await mergeMessageMetadata(job.message_id, job.user_id, { videoUrl: url, videoStatus: 'succeeded', videoError: null });
    console.log(`[Video Jobs] Job ${jobId} succeeded: ${url}`);
    return { ...job, result_url: url, status: 'succeeded' };
}

/** Provider reported an error: retry once on the same model, then give up. */
export async function handleVideoJobError(jobId: string, error: string): Promise<void> {
    const job = await getJob(jobId);
    if (!job || job.status === 'succeeded' || job.status === 'failed') return;
    if (job.attempts < MAX_ATTEMPTS) {
        console.warn(`[Video Jobs] Job ${jobId} attempt ${job.attempts} failed (${error.slice(0, 200)}); retrying`);
        try {
            await submitToFal(job);
            return;
        } catch (resubmitErr: any) {
            error = `${error} | retry failed: ${resubmitErr?.message}`;
        }
    }
    await markFailed(job, error);
}

export async function getJob(jobId: string): Promise<VideoJob | null> {
    const rows = await sql`SELECT * FROM media_jobs WHERE id::text = ${jobId} LIMIT 1`;
    return (rows[0] as unknown as VideoJob) || null;
}

/**
 * Backup for a missed webhook: if the job is still open, ask fal for its status
 * (at most every 10s per job) and finish it if fal is done.
 */
export async function refreshVideoJob(job: VideoJob): Promise<VideoJob> {
    if (job.status === 'succeeded' || job.status === 'failed') return job;

    if (Date.now() - new Date(job.created_at).getTime() > JOB_TTL_MS) {
        await markFailed(job, 'Timed out waiting for the video provider');
        return (await getJob(job.id)) || job;
    }
    if (job.last_checked_at && Date.now() - new Date(job.last_checked_at).getTime() < 10_000) return job;
    await sql`UPDATE media_jobs SET last_checked_at = NOW() WHERE id = ${job.id}`;

    const key = falKey();
    if (!key || !job.status_url || !job.response_url) return job;
    try {
        const statusRes = await fetch(job.status_url, { headers: { Authorization: `Key ${key}` } });
        if (!statusRes.ok) return job;
        const status = (await statusRes.json())?.status;
        if (status !== 'COMPLETED') return job;

        const resultRes = await fetch(job.response_url, { headers: { Authorization: `Key ${key}` } });
        const result = await resultRes.json().catch(() => ({}));
        const url = resultRes.ok ? extractFalVideoUrl(result) : null;
        if (url) return (await completeVideoJob(job.id, url)) || job;
        await handleVideoJobError(job.id, `fal finished without a video: ${JSON.stringify(result).slice(0, 300)}`);
    } catch (err: any) {
        console.warn(`[Video Jobs] Status check for ${job.id} failed:`, err?.message);
    }
    return (await getJob(job.id)) || job;
}

/** What the app needs to show for a job. */
export function publicJobView(job: VideoJob) {
    return {
        id: job.id,
        status: job.status,
        videoUrl: job.status === 'succeeded' ? job.result_url : null,
        error: job.status === 'failed' ? "I couldn't finish that video. Ask me again and I'll try once more." : null,
    };
}
