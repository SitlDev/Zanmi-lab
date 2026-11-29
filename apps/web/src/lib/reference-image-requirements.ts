/**
 * Requirements for the user/companion reference photo used when composing a
 * generated picture that should look like a real person.
 *
 * These limits match what the downstream photo-refine endpoint will accept
 * (JPEG/PNG/WebP, min ~512px after normalize, no exotic formats). We reject
 * unsupported files here so the user gets a clear photo message instead of a
 * raw provider 422.
 *
 * USER-FACING COPY MUST NEVER mention face-swap / faceswap / "swapped into".
 */

export const REFERENCE_IMAGE_ACCEPT =
    'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';

export const REFERENCE_IMAGE_ALLOWED_MIME = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
] as const;

export const REFERENCE_IMAGE_MIN_PX = 256;
/** After normalize we upscale so the short side is at least this (provider floor). */
export const REFERENCE_IMAGE_PROVIDER_MIN_PX = 512;
export const REFERENCE_IMAGE_MAX_PX = 4096;
export const REFERENCE_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const REFERENCE_IMAGE_MIN_BYTES = 2 * 1024;
/** Reject extremely wide/tall strips that are not portraits. */
export const REFERENCE_IMAGE_MAX_ASPECT = 3;

export const REFERENCE_IMAGE_REQUIREMENTS_HEADING = 'Photo requirements';

export const REFERENCE_IMAGE_REQUIREMENTS_ITEMS = [
    'JPEG, PNG, or WebP only (not HEIC, GIF, TIFF, or BMP).',
    'At least 256×256 pixels. 512×512 or larger works best.',
    'Under 10 MB, and no wider or taller than 4096 pixels.',
    'A regular portrait or square photo — not a very wide or very tall crop.',
    'One adult (21 or older) with their face clearly visible, looking toward the camera.',
    'Well lit and in focus. No sunglasses, masks, or heavy filters that hide the face.',
    'Not a group photo, screenshot, meme, or illustration.',
] as const;

export const REFERENCE_IMAGE_USER_MESSAGES = {
    format: 'Please upload a JPEG, PNG, or WebP photo.',
    tooSmallFile: 'That file is too small or empty. Please choose a real photo.',
    tooLargeFile: 'That photo is too large. Please use a file under 10 MB.',
    tooSmallPx:
        'That photo is too small. Use a photo at least 256×256 pixels, with a face clearly visible.',
    tooLargePx:
        'That photo is too large. Please use a photo no bigger than 4096×4096 pixels.',
    aspect:
        'Please use a regular portrait or square photo, not a very wide or very tall crop.',
    unreadable:
        'We could not read that photo. Please try a different JPEG, PNG, or WebP file.',
    rejected:
        'That photo could not be used. Please upload a clear, well-lit portrait (JPEG, PNG, or WebP, at least 256×256) and try again.',
    tryAgain:
        "I couldn't finish that photo just now. Please try again in a minute (this one didn't count).",
} as const;

const FORBIDDEN_USER_JARGON = /face[\s_-]*swap|faceswap|swapped into/i;

/** True when a string would leak internal photo-refine jargon to the user. */
export function containsForbiddenPhotoJargon(text: string | null | undefined): boolean {
    return !!text && FORBIDDEN_USER_JARGON.test(text);
}

export function isAllowedReferenceImageMime(mime: string | null | undefined): boolean {
    if (!mime) return false;
    const normalized = mime.toLowerCase().split(';')[0].trim();
    return (REFERENCE_IMAGE_ALLOWED_MIME as readonly string[]).includes(normalized);
}

export function isAllowedReferenceImageFilename(name: string | null | undefined): boolean {
    if (!name) return false;
    return /\.(jpe?g|png|webp)$/i.test(name.trim());
}

export type ReferenceImageCheck =
    | { ok: true }
    | { ok: false; reason: string; message: string };

export function validateReferenceImageFileMeta(file: {
    type?: string | null;
    size?: number | null;
    name?: string | null;
}): ReferenceImageCheck {
    const size = typeof file.size === 'number' ? file.size : 0;
    if (size > 0 && size < REFERENCE_IMAGE_MIN_BYTES) {
        return { ok: false, reason: 'too_small_file', message: REFERENCE_IMAGE_USER_MESSAGES.tooSmallFile };
    }
    if (size > REFERENCE_IMAGE_MAX_BYTES) {
        return { ok: false, reason: 'too_large_file', message: REFERENCE_IMAGE_USER_MESSAGES.tooLargeFile };
    }
    const mimeOk = isAllowedReferenceImageMime(file.type);
    const nameOk = isAllowedReferenceImageFilename(file.name);
    if (!mimeOk && !nameOk) {
        return { ok: false, reason: 'unsupported_format', message: REFERENCE_IMAGE_USER_MESSAGES.format };
    }
    return { ok: true };
}

export function validateReferenceImageDimensions(width: number, height: number): ReferenceImageCheck {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
        return { ok: false, reason: 'unreadable', message: REFERENCE_IMAGE_USER_MESSAGES.unreadable };
    }
    if (width < REFERENCE_IMAGE_MIN_PX || height < REFERENCE_IMAGE_MIN_PX) {
        return { ok: false, reason: 'too_small_px', message: REFERENCE_IMAGE_USER_MESSAGES.tooSmallPx };
    }
    if (width > REFERENCE_IMAGE_MAX_PX || height > REFERENCE_IMAGE_MAX_PX) {
        return { ok: false, reason: 'too_large_px', message: REFERENCE_IMAGE_USER_MESSAGES.tooLargePx };
    }
    const aspect = width >= height ? width / height : height / width;
    if (aspect > REFERENCE_IMAGE_MAX_ASPECT) {
        return { ok: false, reason: 'aspect', message: REFERENCE_IMAGE_USER_MESSAGES.aspect };
    }
    return { ok: true };
}

export function allUserFacingReferenceCopy(): string[] {
    return [
        REFERENCE_IMAGE_REQUIREMENTS_HEADING,
        ...REFERENCE_IMAGE_REQUIREMENTS_ITEMS,
        ...Object.values(REFERENCE_IMAGE_USER_MESSAGES),
    ];
}
