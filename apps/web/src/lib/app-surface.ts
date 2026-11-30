/**
 * Which surface a request comes from: the website, or the App Store / Play Store app.
 *
 * The store apps load Zanmi in a WebView whose user agent ends with "ZanmiApp/<version> (ios|android)"
 * and also send the header `x-zanmi-surface: ios|android`. The website is everything else.
 *
 * Store builds run in "store-safe" mode (see lib/store-safe.ts): companion/friend/confidant only, no explicit
 * content. Spoofing a store surface can only make a session MORE restricted, so these signals need no signature.
 */

export type AppSurface = 'web' | 'ios' | 'android';

export const SURFACE_HEADER = 'x-zanmi-surface';
export const SURFACE_COOKIE = 'zanmi_surface';
const UA_RE = /\bZanmiApp\/[\w.-]+\s*\((ios|android)\b/i;

export function surfaceFromSignals(s: { userAgent?: string | null; header?: string | null; cookie?: string | null }): AppSurface {
    const pick = (v?: string | null): AppSurface | null => {
        const x = (v || '').trim().toLowerCase();
        return x === 'ios' || x === 'android' ? x : null;
    };
    const ua = s.userAgent?.match(UA_RE)?.[1];
    return pick(s.header) || pick(ua) || pick(s.cookie) || 'web';
}

export function isStoreSurface(surface: AppSurface): boolean {
    return surface !== 'web';
}

/** Surface of the current server request (server actions and route handlers). Never throws; defaults to web. */
export async function getRequestSurface(): Promise<AppSurface> {
    try {
        const { headers, cookies } = await import('next/headers');
        const h = await headers();
        const c = await cookies();
        return surfaceFromSignals({
            userAgent: h.get('user-agent'),
            header: h.get(SURFACE_HEADER),
            cookie: c.get(SURFACE_COOKIE)?.value,
        });
    } catch {
        return 'web';
    }
}

/** True when this request must follow App Store rules. */
export async function isStoreSafeRequest(): Promise<boolean> {
    return isStoreSurface(await getRequestSurface());
}
