/**
 * What the app does with each URL the web app tries to open.
 *  - "allow":    Zanmi pages stay inside the app.
 *  - "purchase": web checkout/pricing. App Store rules don't allow steering to web payments, so the app
 *                handles these itself (in-app purchase, coming next) instead of opening them.
 *  - "external": anything else (other sites, mailto:, tel:) opens outside the app.
 */
export type NavDecision = 'allow' | 'purchase' | 'external';

const PURCHASE_PATHS = [/^\/checkout(\/|$)/i, /^\/pricing(\/|$)/i, /^\/api\/stripe(\/|$)/i, /^\/upgrade(\/|$)/i];
const INTERNAL_SCHEMES = /^(about:|data:|blob:|javascript:)/i;

export function decideNavigation(rawUrl: string, baseUrl: string): NavDecision {
    if (!rawUrl || INTERNAL_SCHEMES.test(rawUrl)) return 'allow';
    let url: URL;
    let base: URL;
    try {
        url = new URL(rawUrl, baseUrl);
        base = new URL(baseUrl);
    } catch {
        return 'external';
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'external';
    const sameSite = url.hostname === base.hostname || url.hostname.endsWith(`.${base.hostname}`);
    if (!sameSite) return 'external';
    if (PURCHASE_PATHS.some((re) => re.test(url.pathname))) return 'purchase';
    return 'allow';
}

/** User agent suffix the server uses to switch on store-safe mode (apps/web/src/lib/app-surface.ts). */
export function appUserAgentSuffix(version: string, platform: 'ios' | 'android'): string {
    return `ZanmiApp/${version || '1.0.0'} (${platform})`;
}

/** Runs in the page before it loads: marks the session as the store app (cookie fallback for the server). */
export function surfaceCookieScript(platform: 'ios' | 'android'): string {
    return `(function(){try{document.cookie="zanmi_surface=${platform}; path=/; max-age=31536000; secure; samesite=lax";}catch(e){}})();true;`;
}
