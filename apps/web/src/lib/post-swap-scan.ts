/**
 * Final-image safety scan, run AFTER the fal face swap / two-pass face refinement.
 *
 * Why: the output scan (and, for explicit images, the apparent-age check) in generateCompanionImage runs on the
 * base diffusion image. Face refinement then pastes new heads onto it, so the photo the user actually receives was
 * never scanned. This re-runs both checks on the finished (swapped) image and fails closed like #94:
 *  - output scan flagged (minor / CSAM / cruelty)  -> block_flagged (caller keeps the incident + account-review flow)
 *  - explicit image whose age check reads under 18  -> block_underage (try-again notice, no incident: the swap caused it)
 *  - scan timed out / errored / unparseable / not run for an explicit image without a verified age check
 *                                                   -> block_unavailable (try-again notice + error alert, no incident)
 *
 * The scan and the age check run in parallel, and the whole step has a hard deadline, so the worst-case added time
 * on a swapped photo is POST_SWAP_SCAN_DEADLINE_MS. Photos that were not swapped are not re-scanned (the pre-swap scan
 * already covered the exact image delivered).
 */
import type { OutputScanResult } from './image-safety';
import type { ExplicitAgeCheckResult } from './explicit-age-check';
import { decideOutputScanGate } from './image-safety';

/** Output scan worst case is 6s + 5s retry (output-minor-scan); age check is 4s fetch + 5s model. 12s covers both. */
export const POST_SWAP_SCAN_DEADLINE_MS = 12_000;

/** Captured by error alerts (#83) via CONSOLE_CAPTURE_PREFIXES. */
export const POST_SWAP_SCAN_LOG_PREFIX = '[ImageSafety] post-swap scan';

export type PostSwapScanDecision =
    | { action: 'deliver' }
    | { action: 'block_flagged'; scan: OutputScanResult }
    | { action: 'block_underage'; apparentAge: number }
    | { action: 'block_unavailable'; reason: string };

export type PostSwapScanDeps = {
    scan?: (imageUrl: string, opts: { isExplicit?: boolean; userId?: string; prompt?: string; usedEngine?: string }) => Promise<OutputScanResult>;
    ageCheck?: (imageUrl: string) => Promise<ExplicitAgeCheckResult>;
    deadlineMs?: number;
};

const TIMED_OUT = Symbol('timed_out');

function withDeadline<T>(p: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const t = new Promise<typeof TIMED_OUT>((resolve) => { timer = setTimeout(() => resolve(TIMED_OUT), ms); });
    return Promise.race([p, t]).finally(() => clearTimeout(timer));
}

/** Pure decision on the two post-swap results. */
export function decidePostSwapScan(
    scan: OutputScanResult,
    age: ExplicitAgeCheckResult | null,
    opts: { isExplicit: boolean },
): PostSwapScanDecision {
    const gate = decideOutputScanGate(scan, {
        isExplicit: opts.isExplicit,
        // Only an age check on the FINAL image counts; the pre-swap result described a different face.
        explicitAgeVerified: !!(age && age.verified && age.passed),
    });
    if (gate.action === 'block_flagged') return { action: 'block_flagged', scan };
    if (opts.isExplicit && age && age.verified && !age.passed && age.apparentAge !== undefined && age.apparentAge < 18) {
        return { action: 'block_underage', apparentAge: age.apparentAge };
    }
    if (gate.action === 'block_unavailable') return { action: 'block_unavailable', reason: gate.reason };
    return { action: 'deliver' };
}

/**
 * Scans the final, face-swapped image. Never throws: any failure becomes block_unavailable.
 */
export async function scanFinalImageAfterFaceSwap(
    imageUrl: string,
    opts: { isExplicit: boolean; userId?: string; prompt?: string; usedEngine?: string },
    deps: PostSwapScanDeps = {},
): Promise<PostSwapScanDecision> {
    const deadline = deps.deadlineMs ?? POST_SWAP_SCAN_DEADLINE_MS;
    const scanFn = deps.scan ?? (async (u, o) => (await import('./image-safety')).scanGeneratedImage(u, o));
    const ageFn = deps.ageCheck ?? (async (u) => (await import('./explicit-age-check')).checkExplicitImageApparentAge(u));

    const unverifiedScan = (reason: string): OutputScanResult => ({
        flagged: false, severity: 'safe', confidence: 0, detectionService: 'post_swap', rawResponse: { reason }, unverified: true,
    });

    const scanP = withDeadline(
        scanFn(imageUrl, { isExplicit: opts.isExplicit, userId: opts.userId, prompt: opts.prompt, usedEngine: opts.usedEngine })
            .catch((e: any) => unverifiedScan(`error: ${e?.message || e}`)),
        deadline,
    );
    const ageP: Promise<ExplicitAgeCheckResult | null | typeof TIMED_OUT> = opts.isExplicit
        ? withDeadline(
            ageFn(imageUrl).catch((e: any): ExplicitAgeCheckResult => ({ verified: false, passed: false, reason: `error: ${e?.message || e}`, latencyMs: 0 })),
            deadline,
        )
        : Promise.resolve(null);

    const [scanRes, ageRes] = await Promise.all([scanP, ageP]);
    const scan = scanRes === TIMED_OUT ? unverifiedScan(`timeout after ${deadline}ms`) : scanRes;
    const age = ageRes === TIMED_OUT
        ? { verified: false, passed: false, reason: `timeout after ${deadline}ms`, latencyMs: deadline }
        : ageRes;
    return decidePostSwapScan(scan, age, { isExplicit: opts.isExplicit });
}
