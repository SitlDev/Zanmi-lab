"use client";

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { REFERRAL_COOKIE, REFERRAL_COOKIE_DAYS, normalizeReferralCode } from '@/lib/referral-rules';

/**
 * Remembers an invite code from ?ref=CODE for 30 days, so it is still there when the visitor signs up.
 * The server checks the code again at signup; a made-up or malformed code is simply ignored.
 */
export function ReferralCapture() {
    const searchParams = useSearchParams();
    useEffect(() => {
        const code = normalizeReferralCode(searchParams?.get('ref'));
        if (!code) return;
        try {
            document.cookie = `${REFERRAL_COOKIE}=${code}; path=/; max-age=${REFERRAL_COOKIE_DAYS * 86400}; SameSite=Lax`;
        } catch {}
    }, [searchParams]);
    return null;
}
