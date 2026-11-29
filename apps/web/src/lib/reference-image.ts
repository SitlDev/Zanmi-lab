/**
 * Server-side inspect / normalize of reference (and source) photos before the
 * photo-refine provider is called. Fail closed if we cannot finish the check.
 *
 * Internal logs may name the provider. User-facing strings never mention
 * face-swap — they come from reference-image-requirements.ts.
 */

import {
    REFERENCE_IMAGE_MAX_BYTES,
    REFERENCE_IMAGE_MIN_BYTES,
    REFERENCE_IMAGE_PROVIDER_MIN_PX,
    REFERENCE_IMAGE_USER_MESSAGES,
    validateReferenceImageDimensions,
    type ReferenceImageCheck,
} from './reference-image-requirements';

export const PHOTO_REFINE_UNPROCESSABLE_LOG_PREFIX = '[PhotoRefine] Unprocessable Entity';

export type DetectedImageFormat = 'jpeg' | 'png' | 'webp' | 'gif' | 'tiff' | 'heic' | 'avif' | 'bmp' | 'unknown';

export function detectImageFormat(buf: Buffer): DetectedImageFormat {
    if (!buf || buf.length < 12) return 'unknown';
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
    if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
    if (buf.subarray(0, 3).toString('ascii') === 'GIF') return 'gif';
    if ((buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
        (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a)) {
        return 'tiff';
    }
    if (buf[0] === 0x42 && buf[1] === 0x4d) return 'bmp';
    const brand = buf.subarray(4, 8).toString('ascii');
    if (brand === 'ftyp') {
        const ftyp = buf.subarray(8, 12).toString('ascii').toLowerCase();
        if (ftyp.startsWith('hei') || ftyp === 'mif1') return 'heic';
        if (ftyp.startsWith('avi')) return 'avif';
    }
    return 'unknown';
}

export function isDecodableReferenceFormat(format: DetectedImageFormat): boolean {
    return format === 'jpeg' || format === 'png' || format === 'webp';
}

export interface InspectedReferenceImage {
    format: DetectedImageFormat;
    width: number;
    height: number;
    bytes: number;
}

export type ReferenceInspectResult =
    | { ok: true; image: InspectedReferenceImage }
    | { ok: false; reason: string; message: string };

export async function inspectReferenceImageBuffer(buf: Buffer): Promise<ReferenceInspectResult> {
    if (!buf || buf.length < 32) {
        return { ok: false, reason: 'too_small_file', message: REFERENCE_IMAGE_USER_MESSAGES.tooSmallFile };
    }
    if (buf.length > REFERENCE_IMAGE_MAX_BYTES) {
        return { ok: false, reason: 'too_large_file', message: REFERENCE_IMAGE_USER_MESSAGES.tooLargeFile };
    }
    const format = detectImageFormat(buf);
    if (!isDecodableReferenceFormat(format)) {
        return { ok: false, reason: 'unsupported_format', message: REFERENCE_IMAGE_USER_MESSAGES.format };
    }
    try {
        const sharp = (await import('sharp')).default;
        const meta = await sharp(buf).metadata();
        const width = meta.width || 0;
        const height = meta.height || 0;
        const dim = validateReferenceImageDimensions(width, height);
        if (!dim.ok) return dim;
        return { ok: true, image: { format, width, height, bytes: buf.length } };
    } catch {
        return { ok: false, reason: 'unreadable', message: REFERENCE_IMAGE_USER_MESSAGES.unreadable };
    }
}

export type NormalizeImageResult =
    | { ok: true; buffer: Buffer; mime: 'image/jpeg'; width: number; height: number; normalized: boolean }
    | { ok: false; reason: string; message: string };

/**
 * Decode, reject unsupported input, then emit a JPEG that meets the provider
 * floor (short side >= 512) and ceiling (long side <= 4096).
 * Fail closed if sharp cannot finish.
 */
export async function normalizeImageForProvider(
    buf: Buffer,
    opts: { allowUpscaleBelowMin?: boolean } = {}
): Promise<NormalizeImageResult> {
    const inspected = await inspectReferenceImageBuffer(buf);
    if (!inspected.ok) {
        // Companion presets are 160×160 — too small to pass the user-upload floor,
        // but safe to upscale when the caller opts in (app-owned source crops / presets).
        if (
            inspected.reason === 'too_small_px' &&
            opts.allowUpscaleBelowMin &&
            isDecodableReferenceFormat(detectImageFormat(buf))
        ) {
            // continue into normalize below
        } else {
            return inspected;
        }
    }

    try {
        const sharp = (await import('sharp')).default;
        const meta = await sharp(buf).metadata();
        const srcW = meta.width || 0;
        const srcH = meta.height || 0;
        if (!srcW || !srcH) {
            return { ok: false, reason: 'unreadable', message: REFERENCE_IMAGE_USER_MESSAGES.unreadable };
        }

        const shortSide = Math.min(srcW, srcH);
        const longSide = Math.max(srcW, srcH);
        let width = srcW;
        let height = srcH;
        let normalized = detectImageFormat(buf) !== 'jpeg';

        if (shortSide < REFERENCE_IMAGE_PROVIDER_MIN_PX) {
            const scale = REFERENCE_IMAGE_PROVIDER_MIN_PX / shortSide;
            width = Math.round(srcW * scale);
            height = Math.round(srcH * scale);
            normalized = true;
        }
        const newLong = Math.max(width, height);
        if (newLong > 4096) {
            const scale = 4096 / newLong;
            width = Math.round(width * scale);
            height = Math.round(height * scale);
            normalized = true;
        }

        const pipeline = sharp(buf).rotate(); // honor EXIF
        if (width !== srcW || height !== srcH) {
            pipeline.resize(width, height, { fit: 'fill' });
        }
        const out = await pipeline.jpeg({ quality: 90, mozjpeg: false }).toBuffer();
        if (out.length > REFERENCE_IMAGE_MAX_BYTES) {
            const smaller = await sharp(out).jpeg({ quality: 75, mozjpeg: false }).toBuffer();
            if (smaller.length > REFERENCE_IMAGE_MAX_BYTES) {
                return { ok: false, reason: 'too_large_file', message: REFERENCE_IMAGE_USER_MESSAGES.tooLargeFile };
            }
            return { ok: true, buffer: smaller, mime: 'image/jpeg', width, height, normalized: true };
        }
        return { ok: true, buffer: out, mime: 'image/jpeg', width, height, normalized };
    } catch {
        return { ok: false, reason: 'unreadable', message: REFERENCE_IMAGE_USER_MESSAGES.unreadable };
    }
}

export function validateDataUriReferenceImage(dataUri: string): ReferenceImageCheck {
    if (!dataUri || typeof dataUri !== 'string') {
        return { ok: false, reason: 'unreadable', message: REFERENCE_IMAGE_USER_MESSAGES.unreadable };
    }
    const match = dataUri.match(/^data:([^;]+);base64,(.*)$/s);
    if (!match) {
        // Remote / site URLs are inspected later when we fetch them.
        if (dataUri.startsWith('http://') || dataUri.startsWith('https://') || dataUri.startsWith('/')) {
            return { ok: true };
        }
        return { ok: false, reason: 'unreadable', message: REFERENCE_IMAGE_USER_MESSAGES.unreadable };
    }
    const mime = match[1].toLowerCase();
    if (!mime.startsWith('image/jpeg') && mime !== 'image/png' && mime !== 'image/webp' && mime !== 'image/jpg') {
        return { ok: false, reason: 'unsupported_format', message: REFERENCE_IMAGE_USER_MESSAGES.format };
    }
    try {
        const buf = Buffer.from(match[2], 'base64');
        if (buf.length < REFERENCE_IMAGE_MIN_BYTES) {
            return { ok: false, reason: 'too_small_file', message: REFERENCE_IMAGE_USER_MESSAGES.tooSmallFile };
        }
        if (buf.length > REFERENCE_IMAGE_MAX_BYTES) {
            return { ok: false, reason: 'too_large_file', message: REFERENCE_IMAGE_USER_MESSAGES.tooLargeFile };
        }
        return { ok: true };
    } catch {
        return { ok: false, reason: 'unreadable', message: REFERENCE_IMAGE_USER_MESSAGES.unreadable };
    }
}

export interface FalPhotoErrorInfo {
    status: number | null;
    unprocessable: boolean;
    /** Blind retry of the same payload is only safe for transient load/network, not 422 validation. */
    retrySamePayload: boolean;
    /** Safe to retry once after we normalize/re-encode the photo. */
    retryAfterNormalize: boolean;
    type: string | null;
    bodySummary: string;
}

const SECRET_KEY = /^(authorization|cookie|set-cookie|x-api-key|api[_-]?key|token|password|secret|credentials)$/i;
const SECRET_VALUE = /(?:bearer\s+[a-z0-9._\-]+|sk-[a-z0-9]+|fal_[a-z0-9]+)/ig;

function redactSecrets(value: unknown, depth = 0): unknown {
    if (depth > 6) return '[truncated]';
    if (typeof value === 'string') {
        const trimmed = value.length > 500 ? `${value.slice(0, 500)}…` : value;
        return trimmed.replace(SECRET_VALUE, '[redacted]').replace(/([?&](?:key|token|sig|signature)=)[^&]+/ig, '$1[redacted]');
    }
    if (Array.isArray(value)) return value.slice(0, 12).map((v) => redactSecrets(v, depth + 1));
    if (value && typeof value === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
            out[k] = SECRET_KEY.test(k) ? '[redacted]' : redactSecrets(v, depth + 1);
        }
        return out;
    }
    return value;
}

function collectErrorText(err: unknown): string {
    if (!err) return '';
    if (typeof err === 'string') return err;
    const e = err as any;
    const parts = [
        e?.message,
        e?.status,
        e?.statusCode,
        e?.body && typeof e.body === 'string' ? e.body : '',
        e?.body ? JSON.stringify(e.body) : '',
        e?.data ? JSON.stringify(e.data) : '',
        e?.response ? JSON.stringify(e.response) : '',
        e?.cause?.message,
    ];
    return parts.filter(Boolean).join(' ');
}

function pickStatus(err: unknown): number | null {
    const e = err as any;
    const n = e?.status ?? e?.statusCode ?? e?.response?.status ?? e?.cause?.status;
    return typeof n === 'number' ? n : null;
}

function pickBody(err: unknown): unknown {
    const e = err as any;
    return e?.body ?? e?.data ?? e?.response?.data ?? e?.response?.body ?? e?.detail ?? null;
}

function pickType(body: unknown, text: string): string | null {
    const fromBody = Array.isArray(body)
        ? (body[0] as any)?.type
        : (body as any)?.type || (body as any)?.detail?.[0]?.type;
    if (typeof fromBody === 'string') return fromBody;
    if (/image_too_small/i.test(text)) return 'image_too_small';
    if (/image_too_large/i.test(text)) return 'image_too_large';
    if (/unsupported_image_format/i.test(text)) return 'unsupported_image_format';
    if (/image_load_error/i.test(text)) return 'image_load_error';
    if (/face_detection_error|could not detect face/i.test(text)) return 'face_detection_error';
    return null;
}

export function classifyFalPhotoError(err: unknown): FalPhotoErrorInfo {
    const text = collectErrorText(err);
    const status = pickStatus(err);
    const body = pickBody(err);
    const unprocessable =
        status === 422 ||
        /unprocessable entity/i.test(text) ||
        /\b422\b/.test(text);
    const type = pickType(body, text);
    const retrySamePayload = !unprocessable; // timeouts / 5xx / network
    const retryAfterNormalize =
        unprocessable &&
        (type === 'image_too_small' ||
            type === 'image_too_large' ||
            type === 'unsupported_image_format' ||
            type === 'image_load_error' ||
            type === null);
    const bodySummary = JSON.stringify(redactSecrets(body ?? { message: (err as any)?.message || String(err) }));
    return { status, unprocessable, retrySamePayload, retryAfterNormalize, type, bodySummary };
}

export function logFalUnprocessable(err: unknown, label: string): FalPhotoErrorInfo {
    const info = classifyFalPhotoError(err);
    if (info.unprocessable) {
        console.error(`${PHOTO_REFINE_UNPROCESSABLE_LOG_PREFIX} [${label}] type=${info.type || 'unknown'} body=${info.bodySummary}`);
    }
    return info;
}

export function shouldRetryPhotoAttempt(err: unknown): boolean {
    return classifyFalPhotoError(err).retrySamePayload;
}
