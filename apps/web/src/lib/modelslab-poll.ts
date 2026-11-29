/**
 * Bounded polling for ModelsLab async results.
 *
 * Log trace (Ari's bikini request): Juggernaut sat in "processing" for ~60s with
 * backoff up to 8s between polls before we gave up. Now each ModelsLab model gets
 * at most MODELSLAB_MODEL_WAIT_MS of polling, checked every MODELSLAB_POLL_INTERVAL_MS,
 * then the caller falls through to the next model in the existing order
 * (Juggernaut -> CyberRealistic Pony -> ... -> Flux / Fal backups).
 */

export const MODELSLAB_MODEL_WAIT_MS = 20_000;
/** First ModelsLab model (often Juggernaut) gives up sooner so the next model still gets a turn. */
export const MODELSLAB_FIRST_MODEL_WAIT_MS = 12_000;
export const MODELSLAB_POLL_INTERVAL_MS = 2_500;
/** Polling time an accepted job always gets, even when the submit call used up the model's cap. */
export const MODELSLAB_MIN_POLL_AFTER_SUBMIT_MS = 6_000;
/**
 * Start the next engine (usually fal) this long after ModelsLab begins, without
 * abandoning ModelsLab. Cascade still prefers a ModelsLab URL if it arrives.
 */
export const MODELSLAB_HEDGE_AFTER_MS = 8_000;

export type PollOutcome = { kind: 'ready'; url: string } | { kind: 'error' } | { kind: 'pending' };

export type PollDeps = {
    now?: () => number;
    sleep?: (ms: number) => Promise<void>;
};

/**
 * Call `check` every `intervalMs` until it returns ready/error or the wait cap
 * (or the outer `hardStopAt` deadline, whichever is sooner) would be exceeded.
 * Returns the URL, or null on error / timeout. Never throws for a failed check.
 */
export async function pollWithCap(
    check: (attempt: number) => Promise<PollOutcome>,
    opts: { maxWaitMs?: number; intervalMs?: number; hardStopAt?: number } & PollDeps = {}
): Promise<string | null> {
    const now = opts.now ?? Date.now;
    const sleep = opts.sleep ?? ((ms: number) => new Promise<void>(r => setTimeout(r, ms)));
    const intervalMs = opts.intervalMs ?? MODELSLAB_POLL_INTERVAL_MS;
    const start = now();
    let stopAt = start + (opts.maxWaitMs ?? MODELSLAB_MODEL_WAIT_MS);
    if (opts.hardStopAt !== undefined) stopAt = Math.min(stopAt, opts.hardStopAt);
    let attempt = 0;
    while (now() + intervalMs <= stopAt) {
        await sleep(intervalMs);
        attempt++;
        let out: PollOutcome;
        try {
            out = await check(attempt);
        } catch {
            out = { kind: 'pending' };
        }
        if (out.kind === 'ready') return out.url;
        if (out.kind === 'error') return null;
    }
    return null;
}

/** One log line for the final image: prompt truncated, no user identifiers. */
export function formatImageGenLog(prompt: string, model: string, totalMs: number, maxChars = 500): string {
    const clean = (prompt || '').replace(/\s+/g, ' ').trim();
    const p = clean.length > maxChars ? `${clean.slice(0, maxChars)}…` : clean;
    return `[ImageGen] final model=${model} totalMs=${Math.round(totalMs)} prompt="${p}"`;
}

export type HedgeSource = 'primary' | 'hedge' | 'none';

export type HedgeMode = 'prefer-primary' | 'race';

/**
 * Run `primary` and, if it is still pending after `hedgeAfterMs`, start `hedge`
 * in parallel.
 *
 * Mode 'prefer-primary' (default, legacy behavior): wait for primary to complete
 * before accepting the hedge result, so a late primary success beats an earlier hedge.
 *
 * Mode 'race': use the first result that's ready (hedge or primary), discarding
 * the slower one. This is faster when speed matters more than engine preference.
 */
export async function withDelayedHedge<T>(
    primary: () => Promise<T | null | undefined>,
    startHedge: () => Promise<T | null | undefined>,
    opts: { hedgeAfterMs?: number; mode?: HedgeMode } & PollDeps = {}
): Promise<{ value: T | null; source: HedgeSource }> {
    const sleep = opts.sleep ?? ((ms: number) => new Promise<void>(r => setTimeout(r, ms)));
    const hedgeAfterMs = opts.hedgeAfterMs ?? MODELSLAB_HEDGE_AFTER_MS;
    const mode = opts.mode ?? 'prefer-primary';

    let primarySettled = false;
    const primaryP = Promise.resolve()
        .then(primary)
        .then((value) => {
            primarySettled = true;
            return { source: 'primary' as const, value: value ?? null };
        })
        .catch(() => {
            primarySettled = true;
            return { source: 'primary' as const, value: null };
        });

    const hedgeP = (async () => {
        await sleep(hedgeAfterMs);
        if (primarySettled) return { source: 'hedge' as const, value: null };
        try {
            const value = await startHedge();
            return { source: 'hedge' as const, value: value ?? null };
        } catch {
            return { source: 'hedge' as const, value: null };
        }
    })();

    if (mode === 'race') {
        const pending: Promise<{ source: HedgeSource; value: T | null }>[] = [primaryP, hedgeP];
        while (pending.length > 0) {
            const winner = await Promise.race(pending);
            if (winner.value) return { value: winner.value, source: winner.source };
            const idx = pending.findIndex(p => p === (winner.source === 'primary' ? primaryP : hedgeP));
            if (idx >= 0) pending.splice(idx, 1);
            if (pending.length === 0) break;
        }
        return { value: null, source: 'none' };
    }

    const first = await Promise.race([primaryP, hedgeP]);
    const primaryResult = first.source === 'primary' ? first : await primaryP;
    if (primaryResult.value) return { value: primaryResult.value, source: 'primary' };

    const hedgeResult = first.source === 'hedge' ? first : await hedgeP;
    if (hedgeResult.value) return { value: hedgeResult.value, source: 'hedge' };
    return { value: null, source: 'none' };
}
