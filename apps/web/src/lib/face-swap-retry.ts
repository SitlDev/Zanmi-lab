/**
 * Face swap retry + fail-closed rules for the two-pass face refinement (applyDualTargetCoupleHarmonization).
 *
 * - Each head swap gets one retry with a slightly longer timeout (14s, then 16s).
 * - Companion face: required when refinement runs. If it still fails, the photo is NOT sent with the
 *   generic base face; the user gets FACE_SWAP_FAILED_NOTICE and an error alert fires
 *   (COMPANION_SWAP_FAILED_LOG_PREFIX is in CONSOLE_CAPTURE_PREFIXES).
 * - Partner (user) face: optional. It is only attempted when the user has a profile face; without one the
 *   partner is drawn from text alone by design. A failed partner swap keeps the companion swap and is logged.
 * - Unprocessable Entity (422) is logged (no secrets) and not retried with the same payload.
 */

import { classifyFalPhotoError, logFalUnprocessable, shouldRetryPhotoAttempt } from './reference-image';
import { REFERENCE_IMAGE_USER_MESSAGES } from './reference-image-requirements';

export const FACE_SWAP_ATTEMPT_TIMEOUTS_MS = [14_000, 16_000] as const;

export const FACE_SWAP_FAILED_NOTICE = REFERENCE_IMAGE_USER_MESSAGES.tryAgain;
export const REFERENCE_IMAGE_REJECTED_NOTICE = REFERENCE_IMAGE_USER_MESSAGES.rejected;

export const COMPANION_SWAP_FAILED_LOG_PREFIX = '[Face Swap] Companion swap failed';

export class CompanionFaceSwapError extends Error {
    constructor(public reason: string) {
        super(`companion face swap failed: ${reason}`);
        this.name = 'CompanionFaceSwapError';
    }
}

export function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const t = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} face swap timed out after ${ms}ms`)), ms);
    });
    return Promise.race([p, t]).finally(() => clearTimeout(timer));
}

/**
 * Runs one swap attempt per timeout in `timeouts` until one returns a URL.
 * An attempt that throws, times out or returns no URL counts as a failure.
 */
export async function runFaceSwapWithRetry(
    attempt: () => Promise<string | null | undefined>,
    label: string,
    timeouts: readonly number[] = FACE_SWAP_ATTEMPT_TIMEOUTS_MS,
    log: (msg: string) => void = (m) => console.warn(m),
): Promise<{ url: string | null; attempts: number; lastError?: string }> {
    let lastError: string | undefined;
    for (let i = 0; i < timeouts.length; i++) {
        try {
            const url = await withTimeout(attempt(), timeouts[i], label);
            if (url) return { url, attempts: i + 1 };
            lastError = 'no image URL returned';
        } catch (e: any) {
            lastError = e?.message || String(e);
            const info = classifyFalPhotoError(e);
            if (info.unprocessable) logFalUnprocessable(e, label);
            // 422 from the same payload is not retryable; only timeouts / 5xx get the second attempt.
            if (!shouldRetryPhotoAttempt(e)) {
                return { url: null, attempts: i + 1, lastError };
            }
        }
        if (i < timeouts.length - 1) log(`[Face Swap] [${label}] attempt ${i + 1} failed (${lastError}); retrying once`);
    }
    return { url: null, attempts: timeouts.length, lastError };
}

export type HarmonizationOutcome = 'composite' | 'fail_companion' | 'base';

/** Pure: what to do once both swap layers have settled. */
export function decideHarmonizationOutcome(o: {
    requireCompanion: boolean;
    companionRequested: boolean;
    companionOk: boolean;
    partnerOk: boolean;
}): HarmonizationOutcome {
    if (o.requireCompanion && o.companionRequested && !o.companionOk) return 'fail_companion';
    if (o.companionOk || o.partnerOk) return 'composite';
    return 'base';
}
