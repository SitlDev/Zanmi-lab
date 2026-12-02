"use client";

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';

/**
 * Meta (Facebook) Pixel. Does nothing until NEXT_PUBLIC_META_PIXEL_ID is set.
 * Server-side events for the same purchases go through the Conversions API in
 * lib/meta-capi.ts; both send the same event_id so Meta counts each purchase once.
 */
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '';

type Fbq = (...args: unknown[]) => void;

export function fbTrack(event: string, params?: Record<string, unknown>, eventId?: string) {
    if (!PIXEL_ID || typeof window === 'undefined') return;
    if (document.documentElement.hasAttribute('data-store-app')) return;
    const fbq = (window as unknown as { fbq?: Fbq }).fbq;
    if (!fbq) return;
    try {
        if (eventId) fbq('track', event, params || {}, { eventID: eventId });
        else fbq('track', event, params || {});
    } catch {
        // never break the page for analytics
    }
}

function hasAdConsent() {
    // Store app: no cross-app tracking without Apple's App Tracking Transparency prompt, so the pixel stays off.
    try { if (document.documentElement.hasAttribute('data-store-app')) return false; } catch {}
    try { return (localStorage.getItem('zanmi_privacy_consent') || '').startsWith('accepted'); } catch { return false; }
}

export function MetaPixel() {
    const pathname = usePathname();
    const first = useRef(true);
    const [consent, setConsent] = useState(false);

    // Loads only after the visitor taps "Accept" in the cookie banner.
    useEffect(() => {
        const check = () => setConsent(hasAdConsent());
        check();
        window.addEventListener('zanmi-consent', check);
        return () => window.removeEventListener('zanmi-consent', check);
    }, []);

    useEffect(() => {
        // The base code sends the first PageView; later client-side navigations send their own.
        if (first.current) { first.current = false; return; }
        fbTrack('PageView');
    }, [pathname]);

    if (!PIXEL_ID || !consent) return null;

    return (
        <Script id="meta-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${PIXEL_ID.replace(/[^0-9]/g, '')}');
fbq('track', 'PageView');`}
        </Script>
    );
}
