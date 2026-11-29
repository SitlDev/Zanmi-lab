export const PLANS = {
    SIGNAL: {
        id: 'signal',
        name: 'The Signal',
        price: 'Free',
        monthly: 0,
        dailyCredits: 999999,
        imageLimit: 999999,
        features: [
            'Unlimited Text Messages',
            'AI Photo Moments (Phases 1 & 2)',
            'Standard Partner Profile',
            'Basic Memory Journal',
            'No Credit Card Required',
        ]
    },
    ZANMI_PLUS: {
        id: 'zanmi_plus',
        name: 'Zanmi+',
        price: '$9.99',
        monthly: 9.99,
        annualMonthlyRate: 8.25,
        annual: 99,
        dailyCredits: -1, // Unlimited
        imageLimit: -1, // Unlimited
        features: [
            '100% Uncensored Adult Dialogue & Intimacy',
            'Real-Time 10-Second HD Video Moments',
            'Unlimited Voice Calls (WebRTC)',
            'Selfie Avatar Facial Recognition',
            'Live Camera Vision & Perception',
            'Smart Toy & Haptic Sync (LELO, Lovense, Kiiroo)',
            'Custom Backstory & SillyTavern Importer',
            'All Relationship Phases (1–5)',
        ]
    },
    // Backwards compatibility aliases
    STANDARD: {
        id: 'zanmi_plus',
        name: 'Zanmi+',
        price: '$9.99',
        monthly: 9.99,
        annual: 99,
        dailyCredits: -1,
        imageLimit: -1,
        features: [
            'Unlimited Messaging',
            'Unlimited Photos & Video Generation',
            'Voice Synthesis & Calls',
            'All Relationship Phases',
        ]
    },
    ELITE: {
        id: 'zanmi_plus',
        name: 'Zanmi+',
        price: '$9.99',
        monthly: 9.99,
        annual: 99,
        dailyCredits: -1,
        imageLimit: -1,
        features: [
            'Unlimited Messaging & Video Generation',
            'Real-time Haptic Sync (Hardware)',
            'Custom Backstory & Selfie Avatars Included',
        ]
    }
};

/** Cutoff timestamp when pricing transitioned from $7.99/mo to $9.99/mo */
export const PRICE_INCREASE_CUTOFF = '2026-09-22T09:30:00.000Z';

export const GRANDFATHERED_PLANS = {
    ZANMI_PLUS: {
        id: 'zanmi_plus',
        name: 'Zanmi+',
        price: '$7.99',
        monthly: 7.99,
        annual: 95.88,
        discountedMonthly: 6.79,
        discountedAnnual: 81.50,
        winbackMonthly: 5.99,
        winbackAnnual: 71.88,
        dailyCredits: -1,
        imageLimit: -1,
    }
};
