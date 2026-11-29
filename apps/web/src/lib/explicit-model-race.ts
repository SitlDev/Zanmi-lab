/**
 * Explicit photos: hedged race across the uncensored ModelsLab models (Flux NSFW Unlocked v2 > CyberRealistic Pony
 * > Juggernaut XL Ragnarok). fal is never part of this race (explicit photos never call fal).
 *
 * - The first model starts alone. If it has not been accepted by ModelsLab within `hedgeAfterMs` (default 5s),
 *   the next model also starts and both keep running. Only one such hedge launch happens per photo.
 * - Whichever model delivers an image first wins; the other result is ignored (`isSettled()` turns true so the
 *   loser skips its post-processing). Nothing is ever cancelled: ModelsLab has no cancel API, an accepted job
 *   bills anyway, and an in-flight submit may already have been accepted.
 * - A model that fails (returns null) hands off to the next unstarted model once nothing else is still running,
 *   the same as the old sequential cascade.
 * - `canLaunch()` (time budget) is checked before every launch.
 *
 * With `hedgeAfterMs: null` this is exactly the old sequential loop (used for lifestyle photos).
 */

export const EXPLICIT_MODEL_HEDGE_AFTER_MS = 5_000;

/** Setting: env EXPLICIT_MODEL_HEDGE_AFTER_MS (milliseconds), default 5000. */
export function explicitModelHedgeAfterMs(env: Record<string, string | undefined> = process.env): number {
    const raw = env.EXPLICIT_MODEL_HEDGE_AFTER_MS;
    if (raw === undefined || raw.trim() === '') return EXPLICIT_MODEL_HEDGE_AFTER_MS;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : EXPLICIT_MODEL_HEDGE_AFTER_MS;
}

export interface ModelRunHandle {
    /** Call once the provider accepted the job (queued with an id, future links, or an immediate image). */
    markAccepted: () => void;
    /** True once another model has delivered: skip post-processing and stop polling (the job is not cancelled). */
    isSettled: () => boolean;
    /** True when this run was started as the hedge (second model in flight). */
    isHedge: boolean;
}

export interface HedgedCascadeOptions {
    /** null = never hedge (sequential). */
    hedgeAfterMs: number | null;
    /** Checked before every launch (e.g. ModelsLab time budget). */
    canLaunch?: () => boolean;
    setTimer?: (fn: () => void, ms: number) => unknown;
    clearTimer?: (handle: unknown) => void;
}

export interface HedgedCascadeResult<T> {
    value: T | null;
    /** Index of the model that delivered, or null. */
    winner: number | null;
    /** Indexes started, in launch order. */
    launched: number[];
    /** Index started as the hedge, or null when no hedge was needed. */
    hedged: number | null;
    /** True when models were left unstarted because canLaunch() said no. */
    stoppedByBudget: boolean;
}

export async function runHedgedModelCascade<T>(
    count: number,
    start: (index: number, handle: ModelRunHandle) => Promise<T | null | undefined>,
    opts: HedgedCascadeOptions,
): Promise<HedgedCascadeResult<T>> {
    const setTimer = opts.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
    const clearTimer = opts.clearTimer ?? ((h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>));
    const canLaunch = opts.canLaunch ?? (() => true);

    const launched: number[] = [];
    let next = 0;
    let inFlight = 0;
    let hedgeUsed = false;
    let hedged: number | null = null;
    let settled = false;
    let stoppedByBudget = false;
    let timer: unknown = null;

    return new Promise<HedgedCascadeResult<T>>((resolve) => {
        const finish = (value: T | null, winner: number | null) => {
            if (settled) return;
            settled = true;
            if (timer !== null) { clearTimer(timer); timer = null; }
            resolve({ value, winner, launched: [...launched], hedged, stoppedByBudget });
        };

        const launch = (isHedge: boolean): boolean => {
            if (settled || next >= count) return false;
            if (!canLaunch()) { stoppedByBudget = true; return false; }
            const idx = next++;
            launched.push(idx);
            inFlight++;
            if (isHedge) { hedgeUsed = true; hedged = idx; }
            let accepted = false;
            const handle: ModelRunHandle = {
                markAccepted: () => { accepted = true; },
                isSettled: () => settled,
                isHedge,
            };
            // Arm the one-time hedge: only when this model runs alone and no hedge has been used yet.
            if (!isHedge && !hedgeUsed && opts.hedgeAfterMs !== null && inFlight === 1 && next < count) {
                if (timer !== null) clearTimer(timer);
                timer = setTimer(() => {
                    timer = null;
                    if (settled || accepted || hedgeUsed) return;
                    launch(true);
                }, opts.hedgeAfterMs);
            }
            Promise.resolve()
                .then(() => start(idx, handle))
                .then((v) => v ?? null, () => null)
                .then((v) => {
                    inFlight--;
                    if (settled) return; // a faster model already delivered; ignore this result
                    if (v) { finish(v, idx); return; }
                    if (inFlight > 0) return; // the other model is still running; wait for it
                    if (timer !== null) { clearTimer(timer); timer = null; }
                    if (!launch(false)) finish(null, null);
                });
            return true;
        };

        if (!launch(false)) finish(null, null);
    });
}
