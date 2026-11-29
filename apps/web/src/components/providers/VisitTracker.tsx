"use client";

import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

const SESSION_KEY = 'zanmi_vid';
const ATTRIBUTION_KEY = 'zanmi_attribution';

function getOrCreateSessionId(): string {
    if (typeof window === 'undefined') return '';
    try {
        let vid = localStorage.getItem(SESSION_KEY);
        if (!vid) {
            // Also check cookie
            const match = document.cookie.match(new RegExp('(^| )' + SESSION_KEY + '=([^;]+)'));
            if (match) vid = match[2];
        }
        if (!vid) {
            vid = typeof crypto !== 'undefined' && crypto.randomUUID 
                ? crypto.randomUUID() 
                : `v_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
            localStorage.setItem(SESSION_KEY, vid);
        }
        document.cookie = `${SESSION_KEY}=${vid}; path=/; max-age=31536000; SameSite=Lax`;
        return vid;
    } catch {
        return `v_${Date.now()}`;
    }
}

function getStoredAttribution(): any {
    if (typeof window === 'undefined') return null;
    try {
        const item = localStorage.getItem(ATTRIBUTION_KEY);
        if (item) return JSON.parse(item);
        const match = document.cookie.match(new RegExp('(^| )' + ATTRIBUTION_KEY + '=([^;]+)'));
        if (match) return JSON.parse(decodeURIComponent(match[2]));
        return null;
    } catch {
        return null;
    }
}

function saveStoredAttribution(attr: any) {
    if (typeof window === 'undefined') return;
    try {
        const str = JSON.stringify(attr);
        localStorage.setItem(ATTRIBUTION_KEY, str);
        document.cookie = `${ATTRIBUTION_KEY}=${encodeURIComponent(str)}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {}
}

export function VisitTracker() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const lastTrackedPath = useRef<string>('');
    const lastTrackedTime = useRef<number>(0);

    useEffect(() => {
        // Skip tracking inside admin console itself to keep analytics clean
        if (pathname?.startsWith('/admin')) return;

        const now = Date.now();
        const currentPathWithSearch = pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : '');

        // Debounce exact duplicate visits within 3 seconds
        if (lastTrackedPath.current === currentPathWithSearch && (now - lastTrackedTime.current) < 3000) {
            return;
        }

        lastTrackedPath.current = currentPathWithSearch;
        lastTrackedTime.current = now;

        const sessionId = getOrCreateSessionId();
        const referrer = typeof document !== 'undefined' ? document.referrer : '';

        const paramsObj: Record<string, string> = {};
        if (searchParams) {
            searchParams.forEach((val, key) => {
                paramsObj[key] = val;
            });
        }

        let initialAttribution = getStoredAttribution();

        const hasUtms = Boolean(paramsObj.utm_source || paramsObj.utm_campaign || paramsObj.fbclid || paramsObj.gclid || paramsObj.ttclid);
        const isExternalReferrer = Boolean(referrer && !referrer.includes(window.location.hostname));

        if (!initialAttribution) {
            let derivedSource = 'Direct / Organic';
            if (paramsObj.utm_source) {
                derivedSource = paramsObj.utm_source;
            } else if (paramsObj.fbclid || (referrer && /(facebook|fb\.me)/i.test(referrer))) {
                derivedSource = 'Meta / Facebook';
            } else if (paramsObj.gclid || (referrer && /google\./i.test(referrer))) {
                derivedSource = 'Google Search / Ads';
            } else if (paramsObj.ttclid || (referrer && /tiktok\./i.test(referrer))) {
                derivedSource = 'TikTok';
            } else if (referrer && /(twitter|t\.co|x\.com)/i.test(referrer)) {
                derivedSource = 'X / Twitter';
            } else if (referrer && /reddit\./i.test(referrer)) {
                derivedSource = 'Reddit';
            } else if (isExternalReferrer) {
                try {
                    derivedSource = `Referral: ${new URL(referrer).hostname.replace(/^www\./, '')}`;
                } catch {
                    derivedSource = `Referral: ${referrer}`;
                }
            }

            initialAttribution = {
                referrer,
                path: pathname,
                source: derivedSource,
                utm_source: paramsObj.utm_source || derivedSource,
                utm_medium: paramsObj.utm_medium,
                utm_campaign: paramsObj.utm_campaign,
                utm_content: paramsObj.utm_content,
                utm_term: paramsObj.utm_term,
                fbclid: paramsObj.fbclid,
                gclid: paramsObj.gclid,
                ttclid: paramsObj.ttclid,
                recorded_at: new Date().toISOString()
            };
            saveStoredAttribution(initialAttribution);
        } else if (hasUtms || isExternalReferrer) {
            // Keep first touch intact, but record latest campaign/referrer touch
            initialAttribution.latest_referrer = referrer;
            initialAttribution.latest_campaign = paramsObj.utm_campaign || initialAttribution.latest_campaign;
            initialAttribution.latest_source = paramsObj.utm_source || initialAttribution.latest_source;
            saveStoredAttribution(initialAttribution);
        }

        try {
            fetch('/api/visit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                keepalive: true,
                body: JSON.stringify({
                    path: currentPathWithSearch,
                    referrer,
                    searchParams: paramsObj,
                    sessionId,
                    initialAttribution
                })
            }).catch(() => {});
        } catch {
            // Silently swallow any tracking transport errors
        }
    }, [pathname, searchParams]);

    return null;
}
