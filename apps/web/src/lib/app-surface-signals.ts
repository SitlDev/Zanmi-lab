/**
 * Pure store-app detection shared by server (lib/app-surface.ts) and browser (lib/store-app-client.ts).
 * The store apps' WebView user agent ends with "ZanmiApp/<version> (ios|android)"; they also send the
 * header `x-zanmi-surface` and set the cookie `zanmi_surface`.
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

