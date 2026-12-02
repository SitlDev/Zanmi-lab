/**
 * Which surface a request comes from: the website, or the App Store / Play Store app.
 *
 * The store apps load Zanmi in a WebView whose user agent ends with "ZanmiApp/<version> (ios|android)"
 * and also send the header `x-zanmi-surface: ios|android`. The website is everything else.
 *
 * Store builds run in "store-safe" mode (see lib/store-safe.ts): companion/friend/confidant only, no explicit
 * content. Spoofing a store surface can only make a session MORE restricted, so these signals need no signature.
 */

import { surfaceFromSignals, isStoreSurface, SURFACE_COOKIE, SURFACE_HEADER, type AppSurface } from './app-surface-signals';

export { surfaceFromSignals, isStoreSurface, SURFACE_COOKIE, SURFACE_HEADER, type AppSurface } from './app-surface-signals';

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
