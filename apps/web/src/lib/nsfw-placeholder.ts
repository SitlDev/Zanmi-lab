/**
 * Detects the baked-in "NSFW Content Detected" overlay that ModelsLab / Fal / A1111
 * safety checkers stamp onto an image instead of returning the real photo.
 *
 * That overlay is a false-positive sink for fully-clothed lifestyle photos of adult
 * women (farmers market, jeans + tee, etc.). The pixels themselves are the overlay —
 * the chat UI does not add this label. We must never persist or show those images.
 *
 * True explicit requests are unchanged: they already run with the provider checker
 * off, and CSAM/minor output scanning still runs on every delivered photo.
 */

export const NSFW_PLACEHOLDER_LOG_PREFIX = '[Image AI] NSFW placeholder discarded';

export type PlaceholderRecovery = 'deliver' | 'retry_without_checker' | 'reject';

/** Provider JSON that means the URL is the overlay, not the generated photo. */
export function providerFlagsNsfwPlaceholder(payload: unknown): boolean {
    if (!payload || typeof payload !== 'object') return false;
    const p = payload as Record<string, any>;
    if (p.has_nsfw_concepts?.[0] === true) return true;
    if (p.images?.[0]?.has_nsfw_concept === true) return true;
    if (p.image?.has_nsfw_concept === true) return true;
    if (p.nsfw_content_detected === true || p.nsfw_content_detected === 'yes') return true;
    if (p.meta?.nsfw_content_detected === true || p.meta?.nsfw_content_detected === 'yes') return true;
    if (p.nsfw === true && (p.safety_checker === true || p.meta?.safety_checker === true)) return true;
    return false;
}

/**
 * When a lifestyle photo comes back as the overlay and the provider checker was on,
 * retry once with the checker off (the model almost certainly drew a clothed scene;
 * the checker misclassified it). Explicit requests already skip the checker, so an
 * overlay there is rejected and the next engine/model is tried. Never deliver the overlay.
 */
export function decidePlaceholderRecovery(opts: {
    flagged: boolean;
    isExplicitRequest: boolean;
    usedProviderSafetyChecker: boolean;
}): PlaceholderRecovery {
    if (!opts.flagged) return 'deliver';
    if (opts.usedProviderSafetyChecker && !opts.isExplicitRequest) return 'retry_without_checker';
    return 'reject';
}

function meanAbsGrad(gray: Uint8Array, w: number, h: number, x0: number, y0: number, x1: number, y1: number): number {
    let sum = 0;
    let n = 0;
    const xStart = Math.max(1, x0);
    const yStart = Math.max(1, y0);
    const xEnd = Math.min(w - 1, x1);
    const yEnd = Math.min(h - 1, y1);
    for (let y = yStart; y < yEnd; y++) {
        for (let x = xStart; x < xEnd; x++) {
            const i = y * w + x;
            sum += Math.abs(gray[i + 1] - gray[i - 1]) + Math.abs(gray[i + w] - gray[i - w]);
            n++;
        }
    }
    return n ? sum / n : 0;
}

function regionStats(gray: Uint8Array, w: number, x0: number, y0: number, x1: number, y1: number): { mean: number; brightOutlierRatio: number } {
    let sum = 0;
    let n = 0;
    for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
            sum += gray[y * w + x];
            n++;
        }
    }
    const mean = n ? sum / n : 0;
    let outliers = 0;
    for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
            if (gray[y * w + x] > mean + 45) outliers++;
        }
    }
    return { mean, brightOutlierRatio: n ? outliers / n : 0 };
}

/**
 * Visual signature of the CompVis / ModelsLab / Fal overlay:
 * the whole frame is a heavy gaussian blur, and the center band has faint light
 * lettering ("NSFW Content Detected"). Real photos have much higher edge energy
 * on the subject even with background bokeh.
 */
export function detectNsfwPlaceholderPixels(gray: Uint8Array, width: number, height: number): boolean {
    if (width < 24 || height < 24 || gray.length < width * height) return false;

    const globalEdge = meanAbsGrad(gray, width, height, 0, 0, width, height);
    // Overlay frames are almost edge-free except the small caption. Real photos
    // (even indoor, even mild bokeh) sit well above this.
    if (globalEdge > 14) return false;

    const cx0 = Math.floor(width * 0.18);
    const cx1 = Math.ceil(width * 0.82);
    const cy0 = Math.floor(height * 0.38);
    const cy1 = Math.ceil(height * 0.62);
    const { brightOutlierRatio } = regionStats(gray, width, cx0, cy0, cx1, cy1);
    // White caption on a darkened blur: a thin band of brighter glyphs, not a blown-out sky
    // (sky would light the whole region, so outliers vs local mean stay low) and not empty.
    if (brightOutlierRatio < 0.008 || brightOutlierRatio > 0.28) return false;

    const centerEdge = meanAbsGrad(gray, width, height, cx0, cy0, cx1, cy1);
    // Caption edges sit a bit above the mushy rest of the frame.
    return centerEdge >= globalEdge * 0.9;
}

export async function detectNsfwPlaceholderImage(image: Buffer | Uint8Array): Promise<boolean> {
    const sharp = (await import('sharp')).default;
    const buf = Buffer.isBuffer(image) ? image : Buffer.from(image);
    const { data, info } = await sharp(buf)
        .rotate()
        .resize({ width: 160, height: 160, fit: 'inside', withoutEnlargement: false })
        .greyscale()
        .raw()
        .toBuffer({ resolveWithObject: true });
    return detectNsfwPlaceholderPixels(data, info.width, info.height);
}

async function bufferFromUrl(url: string, fetchImpl: typeof fetch, timeoutMs: number): Promise<Buffer> {
    if (url.startsWith('data:')) {
        const comma = url.indexOf(',');
        return Buffer.from(url.slice(comma + 1), 'base64');
    }
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) throw new Error(`placeholder fetch ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
}

/** True when the provider said so, or the pixels are the overlay. Fetch errors are not a flag. */
export async function urlLooksLikeNsfwPlaceholder(
    url: string | null | undefined,
    opts: { payload?: unknown; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<boolean> {
    if (providerFlagsNsfwPlaceholder(opts.payload)) return true;
    if (!url || typeof url !== 'string') return false;
    try {
        const buf = await bufferFromUrl(url, opts.fetchImpl ?? fetch, opts.timeoutMs ?? 8000);
        return detectNsfwPlaceholderImage(buf);
    } catch {
        return false;
    }
}

export async function acceptGeneratedPhotoUrl(
    url: string | null | undefined,
    opts: {
        source: string;
        payload?: unknown;
        isExplicitRequest: boolean;
        usedProviderSafetyChecker: boolean;
        fetchImpl?: typeof fetch;
    },
): Promise<{ url: string | null; recovery: PlaceholderRecovery }> {
    if (!url) return { url: null, recovery: 'reject' };
    const flagged = await urlLooksLikeNsfwPlaceholder(url, { payload: opts.payload, fetchImpl: opts.fetchImpl });
    const recovery = decidePlaceholderRecovery({
        flagged,
        isExplicitRequest: opts.isExplicitRequest,
        usedProviderSafetyChecker: opts.usedProviderSafetyChecker,
    });
    if (recovery !== 'deliver') {
        console.warn(`${NSFW_PLACEHOLDER_LOG_PREFIX} (${opts.source}, ${recovery})`);
        return { url: null, recovery };
    }
    return { url, recovery: 'deliver' };
}
