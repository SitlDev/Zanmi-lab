/**
 * Zanmi+ billing interval helpers for upgrade and checkout UI.
 * Annual ($99/yr, Stripe price from STRIPE_PRICE_SOULMATE_ANNUAL) is the default offer.
 * Monthly stays available when the user explicitly picks it.
 */

export const CHECKOUT_ANNUAL = '/checkout?pack=zanmi_plus&interval=annual';
export const CHECKOUT_MONTHLY = '/checkout?pack=zanmi_plus&interval=monthly';

/** True unless the user explicitly asked for monthly billing. */
export function defaultIsAnnual(intervalParam?: string | null): boolean {
    const value = (intervalParam || '').trim().toLowerCase();
    return value !== 'monthly' && value !== 'month';
}
