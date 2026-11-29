/**
 * Lifestyle photo latency: the base-image output scan (~2-4s) used to finish before the
 * face refine (~3-10s) even started. For NON-explicit photos the refine may start while the
 * scan runs; the scan gate still has to pass before the refined (or base) image is stored or
 * returned, and the post-swap scan still runs on the refined image.
 *
 * Explicit / NSFW photos keep the strict order: scan + age gate first, and nothing else
 * (no third-party face refine) touches the image until it has passed.
 */
export function canOverlapScanWithFaceRefine(opts: { isExplicit: boolean }): boolean {
    return !opts.isExplicit;
}
