'use client';

import { useState, useEffect } from 'react';
import { PricingCohort, CohortPricing, getPricingInfo, resolveCohort, PRICING_COHORT_COOKIE } from '@/lib/pricing-cohort';
import { useUserStore } from '@/hooks/useUserStore';

function getCookie(name: string): string | null {
    if (typeof document === 'undefined') return null;
    const match = document.cookie.match(new RegExp('(^|;\\s*)(' + name + ')=([^;]*)'));
    return match ? decodeURIComponent(match[3]) : null;
}

function setCookie(name: string, value: string, days: number = 30) {
    if (typeof document === 'undefined') return;
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

export function usePricingCohort(): CohortPricing & {
    pricing: CohortPricing;
    isCohortB: boolean;
    setCohort: (c: PricingCohort) => void;
} {
    const storeMetadata = useUserStore((s: any) => (s as any).metadata);
    const userCohort = storeMetadata?.pricing_cohort;

    const [cohort, setCohortState] = useState<PricingCohort>('A');

    useEffect(() => {
        let queryCohort: string | null = null;
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            queryCohort = params.get('cohort') || params.get('price_variant') || params.get('price');
        }
        const cookieCohort = getCookie(PRICING_COHORT_COOKIE);

        const resolved = resolveCohort(cookieCohort, queryCohort, userCohort);
        setCohortState(resolved);

        // Ensure cookie is consistently set on client if not present or overridden by query param
        if (queryCohort || !cookieCohort) {
            setCookie(PRICING_COHORT_COOKIE, resolved);
        }
    }, [userCohort]);

    const setCohort = (newCohort: PricingCohort) => {
        setCohortState(newCohort);
        setCookie(PRICING_COHORT_COOKIE, newCohort);
    };

    const pricing = getPricingInfo(cohort);

    return {
        ...pricing,
        pricing,
        isCohortB: cohort === 'B',
        setCohort,
    };
}
