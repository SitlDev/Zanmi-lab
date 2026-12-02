/**
 * Video calls, step 1 (lab plan #13): the moment a call opens, the companion is already on screen in a looping
 * idle clip (blinking, breathing, small head movement), made once per portrait with fal. Live lip sync, when a
 * provider is added, fades in on top. Pure decision logic here; the server action lives in actions/chat.ts.
 */
export const IDLE_CLIP_PROMPT =
    'The same person stays in frame looking warmly at the camera as if on a video call: natural blinking, gentle breathing, ' +
    'tiny head movements and a soft smile. Mouth closed, not talking. Same face, outfit, background and lighting. ' +
    'Static camera, no cuts, no zoom, nothing else moves. Seamless and calm so it can loop.';

/** A pending job older than this is treated as stuck and may be retried. */
export const IDLE_PENDING_TIMEOUT_MS = 10 * 60_000;
/** After a failure, wait this long before trying again. */
export const IDLE_RETRY_AFTER_FAIL_MS = 6 * 3600_000;

export type IdleClipState = {
    portrait: string | null;
    url: string | null;
    sourceImage: string | null;
    status: string | null;
    requestedAt: Date | string | null;
};

export type IdleClipDecision =
    | { action: 'ready'; url: string }
    | { action: 'wait' }
    | { action: 'generate' }
    | { action: 'unavailable'; reason: 'no_portrait' | 'failed_recently' };

export function decideIdleClip(s: IdleClipState, now = Date.now()): IdleClipDecision {
    if (!s.portrait) return { action: 'unavailable', reason: 'no_portrait' };
    const fresh = s.sourceImage === s.portrait;
    if (fresh && s.url && s.status !== 'pending') return { action: 'ready', url: s.url };
    const age = s.requestedAt ? now - new Date(s.requestedAt).getTime() : Infinity;
    if (fresh && s.status === 'pending' && age < IDLE_PENDING_TIMEOUT_MS) return { action: 'wait' };
    if (fresh && s.status === 'failed' && age < IDLE_RETRY_AFTER_FAIL_MS) return { action: 'unavailable', reason: 'failed_recently' };
    // Portrait changed, never made, stuck, or failed long ago → (re)make it. An older clip keeps playing meanwhile.
    return { action: 'generate' };
}
