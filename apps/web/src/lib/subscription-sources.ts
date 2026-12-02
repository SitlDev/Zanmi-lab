/**
 * Zanmi+ can now be paid two ways: Stripe (website) and the App Store / Play Store (RevenueCat).
 * A user keeps Zanmi+ while ANY source is active, so cancelling one never removes access paid by the other.
 *
 * State lives in users.metadata:
 *   stripe_active: boolean        — set by the Stripe webhook
 *   store_active: boolean          — set by the RevenueCat webhook
 *   store_expires_at, store_product_id, store_platform — informational
 * Accounts from before this change have no stripe_active flag; a stored stripe_subscription_id stands in for it.
 */

export type PaySource = 'stripe' | 'store';
export const PAID_PLAN_ID = 'soulmate';
export const FREE_PLAN_ID = 'signal';

export interface SourceState {
    metadata: Record<string, any> | null | undefined;
    stripeSubscriptionId?: string | null;
    planId?: string | null;
}

export function sourceIsActive(source: PaySource, s: SourceState): boolean {
    const md = s.metadata || {};
    if (source === 'store') return md.store_active === true;
    if (typeof md.stripe_active === 'boolean') return md.stripe_active;
    // Legacy Stripe subscribers: no flag yet → a subscription id on a paid plan counts as active.
    return Boolean(s.stripeSubscriptionId) && s.planId === PAID_PLAN_ID;
}

/**
 * New plan after one source turns on or off. Returns null when plan_id should not change
 * (e.g. the other source still pays, or the user wasn't on the paid plan).
 */
export function planAfterSourceChange(source: PaySource, active: boolean, s: SourceState): string | null {
    if (active) return s.planId === PAID_PLAN_ID ? null : PAID_PLAN_ID;
    const other: PaySource = source === 'stripe' ? 'store' : 'stripe';
    if (sourceIsActive(other, s)) return null;
    return s.planId === FREE_PLAN_ID ? null : FREE_PLAN_ID; // same as before: any paid/legacy plan drops to free
}

/** RevenueCat webhook event types → whether the store subscription is active afterwards (null = ignore). */
export function storeActiveForEvent(type: string): boolean | null {
    switch (type) {
        case 'INITIAL_PURCHASE':
        case 'RENEWAL':
        case 'UNCANCELLATION':
        case 'PRODUCT_CHANGE':
        case 'SUBSCRIPTION_EXTENDED':
        case 'TEMPORARY_ENTITLEMENT_GRANT':
            return true;
        case 'EXPIRATION':
            return false;
        default:
            // CANCELLATION (still active until expiry), BILLING_ISSUE (grace period), TEST, TRANSFER, etc.
            return null;
    }
}
