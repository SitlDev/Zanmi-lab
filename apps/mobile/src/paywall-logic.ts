/**
 * Paywall rules for the store app.
 * - Apple / Google in-app purchase is always offered.
 * - The cheaper web checkout link is shown only on the US App Store storefront, where Apple's guidelines
 *   (3.1.1(a), since May 2025) allow buttons and links to other purchase methods. Elsewhere it is hidden.
 */
export const WEB_CHECKOUT_COUNTRIES = new Set(['USA', 'US']);

export function canShowWebCheckout(platform: 'ios' | 'android', storefrontCountry: string | null | undefined): boolean {
    if (platform !== 'ios') return false; // Google Play has its own (different) external-offer rules; not enabled.
    return WEB_CHECKOUT_COUNTRIES.has((storefrontCountry || '').toUpperCase());
}

export function webCheckoutUrl(baseUrl: string, interval: 'annual' | 'monthly' = 'annual'): string {
    return `${baseUrl.replace(/\/+$/, '')}/checkout?pack=zanmi_plus&interval=${interval}&src=ios_app`;
}

/** Entitlement id configured in RevenueCat for Zanmi+. */
export const ENTITLEMENT_ID = 'zanmi_plus';

export function hasZanmiPlus(info: { entitlements?: { active?: Record<string, unknown> } } | null | undefined): boolean {
    return Boolean(info?.entitlements?.active?.[ENTITLEMENT_ID]);
}
