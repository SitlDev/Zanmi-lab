/**
 * Zanmi Subscription Tiers & Add-On Products
 *
 * Tier overview:
 *   Free Signal (free) — Unlimited text messages, unlimited Phase 1 & Phase 2 photos
 *   Zanmi+ ($9.99/mo or $99/yr) — 100% uncensored adult content, voice calls, live vision, haptic toy sync
 */

export type PackId =
    | 'signal'
    | 'connect'
    | 'connect_annual'
    | 'resonate'
    | 'resonate_annual'
    | 'soulmate'
    | 'soulmate_annual'
    | 'zanmi_plus'
    | 'zanmi_plus_annual'
    | 'toy_sync'
    | 'voice_45'
    | 'voice_90'
    | 'voice_190';

export interface StripeProduct {
    name: string;
    description: string;
    priceEnvKey: string;           // .env.local key for the Stripe Price ID
    mode: 'subscription' | 'payment';
    billingPeriod?: 'week' | 'month' | 'year';
    formattingPrice?: string;
    grant: {
        plan_id?: string;          // upgrade user plan
        credits?: number;          // add message/call credits
        bonus_images?: number;     // add bonus image quota
        metadata_flag?: string;    // set a boolean metadata flag
    };
}

export const STRIPE_PRODUCTS: Record<PackId, StripeProduct> = {
    // ── Subscription Plans ────────────────────────────────────────────────────

    signal: {
        name: 'Signal',
        description: 'Unlimited messages · Unlimited photos · Phase 1 & Phase 2 aesthetic',
        priceEnvKey: 'STRIPE_PRICE_SIGNAL',
        mode: 'subscription',
        formattingPrice: 'Free',
        billingPeriod: 'month',
        grant: { plan_id: 'signal' },
    },

    zanmi_plus: {
        name: 'Zanmi+',
        description: 'Unlimited messages · Voice calls · Image generation · Haptic Toy Sync · Custom Backstories · Includes everything!',
        priceEnvKey: 'STRIPE_PRICE_SOULMATE_MONTHLY',
        mode: 'subscription',
        formattingPrice: '$9.99/mo',
        billingPeriod: 'month',
        grant: { plan_id: 'soulmate' }, // Grants highest tier plan_id
    },

    zanmi_plus_annual: {
        name: 'Zanmi+',
        description: 'Unlimited messages · Voice calls · Image generation · Haptic Toy Sync · Custom Backstories · Save 17%: ~$8.25/mo (Billed Annually $99/yr)',
        priceEnvKey: 'STRIPE_PRICE_SOULMATE_ANNUAL',
        mode: 'subscription',
        formattingPrice: '~$8.25/mo ($99/yr)',
        billingPeriod: 'year',
        grant: { plan_id: 'soulmate' },
    },

    // Legacy fallback keys to prevent runtime crash or missing key TS compiler issues
    connect: {
        name: 'Zanmi+',
        description: 'Includes everything!',
        priceEnvKey: 'STRIPE_PRICE_SOULMATE_MONTHLY',
        mode: 'subscription',
        formattingPrice: '$9.99/mo',
        grant: { plan_id: 'soulmate' },
    },
    connect_annual: {
        name: 'Zanmi+',
        description: 'Includes everything!',
        priceEnvKey: 'STRIPE_PRICE_SOULMATE_ANNUAL',
        mode: 'subscription',
        formattingPrice: '$99/yr',
        grant: { plan_id: 'soulmate' },
    },
    resonate: {
        name: 'Zanmi+',
        description: 'Includes everything!',
        priceEnvKey: 'STRIPE_PRICE_SOULMATE_MONTHLY',
        mode: 'subscription',
        formattingPrice: '$9.99/mo',
        grant: { plan_id: 'soulmate' },
    },
    resonate_annual: {
        name: 'Zanmi+',
        description: 'Includes everything!',
        priceEnvKey: 'STRIPE_PRICE_SOULMATE_ANNUAL',
        mode: 'subscription',
        formattingPrice: '$99/yr',
        grant: { plan_id: 'soulmate' },
    },
    soulmate: {
        name: 'Zanmi+',
        description: 'Includes everything!',
        priceEnvKey: 'STRIPE_PRICE_SOULMATE_MONTHLY',
        mode: 'subscription',
        formattingPrice: '$9.99/mo',
        grant: { plan_id: 'soulmate' },
    },
    soulmate_annual: {
        name: 'Zanmi+',
        description: 'Includes everything!',
        priceEnvKey: 'STRIPE_PRICE_SOULMATE_ANNUAL',
        mode: 'subscription',
        formattingPrice: '$99/yr',
        grant: { plan_id: 'soulmate' },
    },

    toy_sync: {
        name: 'Zanmi+',
        description: 'Includes everything!',
        priceEnvKey: 'STRIPE_PRICE_SOULMATE_MONTHLY',
        mode: 'subscription',
        formattingPrice: '$9.99/mo',
        grant: { plan_id: 'soulmate' },
    },

    voice_45: {
        name: 'Zanmi+',
        description: 'Includes everything!',
        priceEnvKey: 'STRIPE_PRICE_SOULMATE_MONTHLY',
        mode: 'subscription',
        formattingPrice: '$9.99/mo',
        grant: { plan_id: 'soulmate' },
    },

    voice_90: {
        name: 'Zanmi+',
        description: 'Includes everything!',
        priceEnvKey: 'STRIPE_PRICE_SOULMATE_MONTHLY',
        mode: 'subscription',
        formattingPrice: '$9.99/mo',
        grant: { plan_id: 'soulmate' },
    },

    voice_190: {
        name: 'Zanmi+',
        description: 'Includes everything!',
        priceEnvKey: 'STRIPE_PRICE_SOULMATE_MONTHLY',
        mode: 'subscription',
        formattingPrice: '$9.99/mo',
        grant: { plan_id: 'soulmate' },
    },
};

// ── Plan capability matrix ────────────────────────────────────────────────────
// Used across the app to gate features by plan_id.
export const PLAN_CAPS: Record<string, {
    dailyImages: number;
    phaseCap: number;
    voiceFromDay1: boolean;
    voiceAtPhase3: boolean;
    haptic: boolean;
}> = {
    signal:       { dailyImages: 9999,phaseCap: 4,  voiceFromDay1: false, voiceAtPhase3: false, haptic: false },
    connect:      { dailyImages: 50,  phaseCap: 4,  voiceFromDay1: false, voiceAtPhase3: false, haptic: false },
    resonate:     { dailyImages: 100, phaseCap: 4,  voiceFromDay1: true,  voiceAtPhase3: true,  haptic: false },
    soulmate:     { dailyImages: 9999,phaseCap: 4,  voiceFromDay1: true,  voiceAtPhase3: true,  haptic: true  },
};

export function getPriceId(packId: PackId): string {
    const product = STRIPE_PRODUCTS[packId];
    if (!product) throw new Error(`Unknown pack: ${packId}`);

    const priceId = process.env[product.priceEnvKey];

    if (!priceId) {
        throw new Error(
            `Stripe Price ID not configured. Set ${product.priceEnvKey} in .env.local.\n` +
            `Create the product at https://dashboard.stripe.com/products first.`
        );
    }
    return priceId;
}

/** Check if a plan_id grants voice access given the current phase */
export function hasVoiceAccess(planId: string, phaseId: number): boolean {
    const caps = PLAN_CAPS[planId] ?? PLAN_CAPS['signal'];
    if (caps.voiceFromDay1) return true;
    if (caps.voiceAtPhase3 && phaseId >= 3) return true;
    return false;
}

/**
 * Grandfathered Stripe Price IDs for existing users who registered prior to price adjustment.
 * These prices remain permanently active in Stripe to guarantee zero renewal disruptions.
 */
export const LEGACY_STRIPE_PRICES = {
    zanmi_plus_monthly: 'price_1U0cLnEBFFLXmPshCD586Z7x',          // $7.99/mo
    zanmi_plus_annual: 'price_1U0cLoEBFFLXmPshxYHg2urA',            // $95.88/yr
    zanmi_plus_annual_discount: 'price_1UIQ8NEBFFLXmPshE7ydS5JK',   // $81.50/yr (15% OFF)
    zanmi_plus_annual_winback: 'price_1UIQ8REBFFLXmPshAy0IQolX',    // $71.88/yr (25% OFF)
};

export function getLegacyPriceId(isAnnual: boolean, isDiscount: boolean, discountCode?: string): string {
    const code = (discountCode || '').toLowerCase();
    if (isDiscount) {
        if (code.includes('25')) {
            return process.env.STRIPE_PRICE_ZANMI_PLUS_LEGACY_25_DISCOUNT || LEGACY_STRIPE_PRICES.zanmi_plus_annual_winback;
        }
        return process.env.STRIPE_PRICE_ZANMI_PLUS_LEGACY_DISCOUNT || LEGACY_STRIPE_PRICES.zanmi_plus_annual_discount;
    }
    if (isAnnual) {
        return process.env.STRIPE_PRICE_ZANMI_PLUS_LEGACY_ANNUAL || LEGACY_STRIPE_PRICES.zanmi_plus_annual;
    }
    return process.env.STRIPE_PRICE_ZANMI_PLUS_LEGACY || LEGACY_STRIPE_PRICES.zanmi_plus_monthly;
}

