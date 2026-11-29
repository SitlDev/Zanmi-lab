/** Pure helpers for background video jobs (no database), so they can be unit-tested. */
import crypto from 'crypto';

export function webhookSecret(): string {
    const s = process.env.MEDIA_JOB_WEBHOOK_SECRET || process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
    if (!s) throw new Error('No secret available to sign media job webhooks (set AUTH_SECRET)');
    return s;
}

export function signJobToken(jobId: string): string {
    return crypto.createHmac('sha256', webhookSecret()).update(`media-job:${jobId}`).digest('hex');
}

export function verifyJobToken(jobId: string, token: string | null | undefined): boolean {
    if (!token) return false;
    const expected = Buffer.from(signJobToken(jobId));
    const given = Buffer.from(token);
    return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

export function siteUrl(): string {
    // No "www." — the middleware 301-redirects www to the bare domain, and fal won't re-POST after a redirect.
    return (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || '')
        .replace(/\/$/, '')
        .replace('://www.', '://');
}

/** Payload fal sends for a 10s clip of the given photo. */
export function buildFalVideoInput(imageUrl: string, prompt: string) {
    return {
        prompt,
        image_url: imageUrl,
        duration: '10',
        resolution: '768P',
        prompt_optimizer: false,
        enable_safety_checker: false,
    };
}

/** Pulls the clip URL out of any of fal's result shapes. */
export function extractFalVideoUrl(result: any): string | null {
    const url = result?.video?.url || result?.videos?.[0]?.url || result?.video_url || result?.file?.url
        || result?.payload?.video?.url || result?.payload?.videos?.[0]?.url;
    return typeof url === 'string' && url.length > 0 ? url : null;
}

