/**
 * Zanmi+ Pricing Configuration
 *
 * Standard Monthly: $9.99 / month
 * Annual (Save 17%): $99 / year (~$8.25/mo)
 *
 * Note: Weekly A/B pricing test has been disabled. All users see the same $9.99/mo rate.
 * The cohort system is retained for backwards compatibility but both cohorts now return identical pricing.
 */

export type PricingCohort = 'A' | 'B';

export const PRICING_COHORT_COOKIE = 'zanmi_pricing_cohort';

export interface CohortPricing {
    cohort: PricingCohort;
    monthlyPrice: string;           // '$9.99'
    monthlyPriceNumeric: number;    // 9.99
    monthlyPeriod: string;          // '/mo'
    monthlyBilledText: string;      // 'Billed monthly ($9.99/mo)'
    annualMonthlyRate: string;      // '~$8.25'
    annualMonthlyFormatted: string; // '~$8.25/mo'
    annualTotalFormatted: string;   // '$99/yr'
    annualSavingsText: string;      // 'Save $20.88/year compared to monthly billing.'
    annualSavingsPercent: string;   // '17%'
    annualSavingsPercentage: string; // alias '17%'
    annualSavingsDollars: string;   // '$20.88/year'
    stripeMonthlyPriceId: string;
    stripeAnnualPriceId: string;
    // Legacy aliases for backwards compatibility during transition
    weeklyPrice: string;
    weeklyPriceNumeric: number;
    weeklyPeriod: string;
    weeklyBilledText: string;
    annualWeeklyRate: string;
    annualWeeklyFormatted: string;
}

/**
 * Returns unified pricing info. Cohort parameter is retained for backwards compatibility
 * but both cohorts now return identical $9.99/mo pricing.
 */
export function getPricingInfo(cohort: PricingCohort = 'A'): CohortPricing {
    const safeCohort: PricingCohort = cohort === 'B' ? 'B' : 'A';

    return {
        cohort: safeCohort,
        // New monthly pricing
        monthlyPrice: '$9.99',
        monthlyPriceNumeric: 9.99,
        monthlyPeriod: '/mo',
        monthlyBilledText: 'Billed monthly ($9.99/mo)',
        annualMonthlyRate: '~$8.25',
        annualMonthlyFormatted: '~$8.25/mo',
        annualTotalFormatted: '$99/yr',
        annualSavingsText: 'Save $20.88/year compared to monthly billing.',
        annualSavingsPercent: '17%',
        annualSavingsPercentage: '17%',
        annualSavingsDollars: '$20.88/year',
        stripeMonthlyPriceId: process.env.STRIPE_PRICE_SOULMATE_MONTHLY || '',
        stripeAnnualPriceId: process.env.STRIPE_PRICE_SOULMATE_ANNUAL || '',
        // Legacy aliases pointing to monthly values for backwards compatibility
        weeklyPrice: '$9.99',
        weeklyPriceNumeric: 9.99,
        weeklyPeriod: '/mo',
        weeklyBilledText: 'Billed monthly ($9.99/mo)',
        annualWeeklyRate: '~$8.25',
        annualWeeklyFormatted: '~$8.25/mo',
    };
}

/**
 * Resolves cohort from cookie string, query param, or user metadata.
 * Note: Both cohorts now return identical pricing, but the cohort is still
 * tracked for analytics and potential future testing.
 */
export function resolveCohort(
    cookieValue?: string | null,
    searchParamCohort?: string | null,
    userMetadataCohort?: string | null
): PricingCohort {
    if (searchParamCohort) {
        const clean = searchParamCohort.trim().toUpperCase();
        if (clean === 'B') return 'B';
        if (clean === 'A') return 'A';
    }
    if (userMetadataCohort === 'B' || userMetadataCohort === 'A') {
        return userMetadataCohort;
    }
    if (cookieValue === 'B' || cookieValue === 'A') {
        return cookieValue;
    }
    return 'A'; // default fallback
}
