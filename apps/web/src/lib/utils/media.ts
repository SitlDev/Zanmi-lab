import { adultizeAvatarUrl } from '@zanmi/core/constants/adult-avatars';

/**
 * Sanitizes and normalizes media URLs (images, video posters, video sources).
 * Prevents raw base64 strings from being treated as relative URL paths by the browser
 * (which causes massive HTTP GET requests like /app/iVBORw0... that trigger ERR_HTTP2_PROTOCOL_ERROR
 * and crash the HTTP/2 connection).
 */
export function sanitizeMediaUrl(url?: string | null): string {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';

    // Already a valid data URI, blob URL, or full HTTP URL
    if (
        trimmed.startsWith('data:') ||
        trimmed.startsWith('blob:') ||
        trimmed.startsWith('http://') ||
        trimmed.startsWith('https://')
    ) {
        return trimmed.startsWith('http') ? adultizeAvatarUrl(trimmed) : trimmed;
    }

    // Raw base64 PNG (magic bytes \x89PNG = iVBORw0)
    if (trimmed.startsWith('iVBORw0')) {
        return `data:image/png;base64,${trimmed}`;
    }

    // Raw base64 JPEG (magic bytes \xFF\xD8\xFF = /9j/)
    if (trimmed.startsWith('/9j/')) {
        return `data:image/jpeg;base64,${trimmed}`;
    }

    // Raw base64 WebP (magic bytes RIFF = UklGR)
    if (trimmed.startsWith('UklGR')) {
        return `data:image/webp;base64,${trimmed}`;
    }

    // Raw base64 MP4 (magic bytes ...ftyp = AAAA... or similar)
    if (trimmed.startsWith('AAAA') && trimmed.length > 500) {
        return `data:video/mp4;base64,${trimmed}`;
    }

    // Valid relative path (e.g. /avatars/f_30s_1.png, /api/media/123).
    // Under-25 preset avatar paths are shown as their 30s equivalent.
    if (trimmed.startsWith('/')) {
        return adultizeAvatarUrl(trimmed);
    }

    // Generic long base64 string fallback: if longer than 100 characters and valid base64
    if (trimmed.length > 100 && /^[A-Za-z0-9+/=]+$/.test(trimmed.slice(0, 100))) {
        return `data:image/png;base64,${trimmed}`;
    }

    return trimmed;
}
