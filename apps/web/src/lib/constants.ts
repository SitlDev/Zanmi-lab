export const PLAN_PRICING: Record<string, number> = {
    signal: 0.00,
    zanmi_plus: 9.99, // $9.99/month
    soulmate: 12.96,
};

export const GRANDFATHERED_PLAN_PRICING: Record<string, number> = {
    signal: 0.00,
    zanmi_plus: 7.99,
    soulmate: 7.99,
};

/** Cutoff timestamp when pricing transitioned to new rates ($9.99/mo) */
export const PRICE_INCREASE_CUTOFF = '2026-09-22T09:30:00.000Z';

/**
 * Returns true if the user registered or was grandfathered prior to the price adjustment cutoff.
 * Grandfathered accounts retain their locked-in rate ($7.99/mo).
 */
export function isGrandfatheredUser(createdAt?: string | Date | number | null, metadata?: any): boolean {
    if (metadata?.grandfathered_rate === true) return true;
    if (metadata?.grandfathered_rate === false) return false;
    if (!createdAt) return false;

    const time = new Date(createdAt).getTime();
    if (isNaN(time)) return false;
    return time < new Date(PRICE_INCREASE_CUTOFF).getTime();
}

