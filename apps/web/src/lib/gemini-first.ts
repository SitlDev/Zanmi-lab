/**
 * Gemini-first for normal (non-explicit) photos.
 * Each user's first GEMINI_FIRST_PHOTO_LIMIT delivered companion photos (lifetime, never resets)
 * try Gemini (Imagen) first; after that the normal order is used unchanged.
 * "Delivered photos" = assistant messages for the user carrying metadata.imageUrl / image_url
 * (the same count the free lifetime limit uses), all engines, not just Gemini.
 */
export const GEMINI_FIRST_PHOTO_LIMIT = 20;

/** Returns the queue with 'gemini' prepended when the user is still within their first 20 photos. */
export function applyGeminiFirst<T extends string>(
    queue: T[],
    opts: { isExplicit: boolean; deliveredPhotoCount: number | null; geminiEnabled: boolean; geminiKeyConfigured: boolean }
): { queue: (T | 'gemini')[]; geminiFirst: boolean } {
    const { isExplicit, deliveredPhotoCount, geminiEnabled, geminiKeyConfigured } = opts;
    if (isExplicit || !geminiEnabled || !geminiKeyConfigured) return { queue, geminiFirst: false };
    // Count unknown (query failed) → skip Gemini and use the existing order.
    if (deliveredPhotoCount === null || !Number.isFinite(deliveredPhotoCount)) return { queue, geminiFirst: false };
    if (deliveredPhotoCount >= GEMINI_FIRST_PHOTO_LIMIT) return { queue, geminiFirst: false };
    return { queue: ['gemini', ...queue.filter(e => (e as string) !== 'gemini')], geminiFirst: true };
}
