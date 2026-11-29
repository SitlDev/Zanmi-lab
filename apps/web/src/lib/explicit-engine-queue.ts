/**
 * Explicit (Zanmi+/admin) photos never use fal: no fal generation, no fal backup, no fal race, and no explicit
 * prompt text sent to fal (PuLID / Schnell / Realism). The uncensored ModelsLab models race among themselves
 * instead (lib/explicit-model-race.ts). The fal face-swap pass is separate: it sends images only, no prompt.
 */

/** Engines an explicit photo may never use. novita/civitai: ToS ban explicit content. fal: owner decision. */
export const EXPLICIT_BANNED_ENGINES: readonly string[] = ['fal', 'novita', 'civitai'];

/** Drop engines banned for explicit photos; non-explicit queues are returned unchanged. */
export function filterExplicitEngineQueue<T extends string>(queue: readonly T[], isExplicit: boolean): T[] {
    if (!isExplicit) return [...queue];
    return queue.filter(e => !EXPLICIT_BANNED_ENGINES.includes(e));
}
