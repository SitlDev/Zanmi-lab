import Stripe from 'stripe';

// Lazy singleton — only throws at runtime when actually used, not at build time
let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
    if (!_stripe) {
        const key = process.env.STRIPE_SECRET_KEY;
        if (!key) throw new Error('STRIPE_SECRET_KEY is not set in environment variables.');
        _stripe = new Stripe(key, { apiVersion: '2025-01-27.acacia' as any });
    }
    return _stripe;
}

// Keep named export for any existing direct usages
export const stripe = new Proxy({} as Stripe, {
    get(_target, prop) {
        return (getStripe() as any)[prop];
    },
});
