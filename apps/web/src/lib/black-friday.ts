/**
 * Black Friday 2026: an extra 10% off the first year of Zanmi+ annual.
 *
 * Pure functions and constants only (no DB, no Stripe), so the rules are easy to test.
 *   - code: BF10 (any letter case)
 *   - annual only: the checkout route attaches the coupon only when the annual price is being bought,
 *     so it never touches monthly even if the monthly and annual prices share one Stripe product
 *   - first year only: the Stripe coupon has duration "once", so the renewal goes back to $99/year
 *   - ends Friday, December 4, 2026 at 11:59 PM Pacific (UTC-8, so 07:59:59 UTC on December 5)
 *   - $119.88 (12 x $9.99) -> $99 (annual rate) -> $89.10 (annual with BF10) is 26% off in total
 */

export const BLACK_FRIDAY_CODE = 'BF10';
/** Stripe coupon id. Created on demand by the checkout route, never by hand. */
export const BLACK_FRIDAY_COUPON_ID = 'BF10_2026';
export const BLACK_FRIDAY_PERCENT_OFF = 10;
export const BLACK_FRIDAY_ENDS_AT = '2026-12-05T07:59:59Z'; // Dec 4, 2026 11:59:59 PM PST
export const BLACK_FRIDAY_END_LABEL = 'December 4';

export const MONTHLY_PRICE_CENTS = 999;
export const ANNUAL_PRICE_CENTS = 9900;

/** Returns "BF10" when the input is our code (any case, extra spaces ok), otherwise null. */
export function normalizeBlackFridayCode(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    return raw.trim().toUpperCase() === BLACK_FRIDAY_CODE ? BLACK_FRIDAY_CODE : null;
}

export function blackFridayEndsAtUnix(): number {
    return Math.floor(new Date(BLACK_FRIDAY_ENDS_AT).getTime() / 1000);
}

export function isBlackFridayActive(now: Date = new Date()): boolean {
    return now.getTime() <= new Date(BLACK_FRIDAY_ENDS_AT).getTime();
}

/** True only for the BF10 code, on the annual plan, before the end time. The server uses this as the single gate. */
export function blackFridayApplies(input: { code?: unknown; isAnnual: boolean; now?: Date }): boolean {
    return normalizeBlackFridayCode(input.code) !== null && input.isAnnual === true && isBlackFridayActive(input.now);
}

export function formatDollars(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
}

export interface BlackFridayPricing {
    /** 12 x $9.99 */
    monthlyYearCents: number;
    annualCents: number;
    blackFridayCents: number;
    /** $119.88 minus $89.10 */
    totalSavedCents: number;
    /** Whole-number percent off $119.88 */
    totalPercentOff: number;
    monthlyYear: string;
    annual: string;
    blackFriday: string;
    totalSaved: string;
}

export function blackFridayPricing(): BlackFridayPricing {
    const monthlyYearCents = MONTHLY_PRICE_CENTS * 12;
    const blackFridayCents = Math.round(ANNUAL_PRICE_CENTS * (100 - BLACK_FRIDAY_PERCENT_OFF) / 100);
    const totalSavedCents = monthlyYearCents - blackFridayCents;
    return {
        monthlyYearCents,
        annualCents: ANNUAL_PRICE_CENTS,
        blackFridayCents,
        totalSavedCents,
        totalPercentOff: Math.round((totalSavedCents / monthlyYearCents) * 100),
        monthlyYear: formatDollars(monthlyYearCents),
        annual: formatDollars(ANNUAL_PRICE_CENTS),
        blackFriday: formatDollars(blackFridayCents),
        totalSaved: formatDollars(totalSavedCents),
    };
}
