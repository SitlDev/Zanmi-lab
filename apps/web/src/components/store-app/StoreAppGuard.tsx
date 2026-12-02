"use client";

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { isBlockedInStoreApp, isStoreAppClient } from '@/lib/store-app-client';
import { hasNativeBridge, postToNative, PURCHASE_COMPLETE_EVENT } from '@/lib/native-bridge';
import { getStoreIdentity } from '@/actions/store-identity';

/**
 * Mounted once in the root layout. Inside the store app it:
 *  - marks <html data-store-app> so CSS hides everything tagged data-web-only (an inline script in the root layout sets it before first paint too),
 *  - sends web-only pages (checkout, pricing, marketing landing) back to the chat,
 *  - tells the native app who is signed in (for in-app purchases) and reloads after a purchase so Zanmi+ shows up.
 */
export function StoreAppGuard() {
    const pathname = usePathname();
    const router = useRouter();

    useEffect(() => {
        if (!isStoreAppClient()) return;
        document.documentElement.setAttribute('data-store-app', '1');
        if (isBlockedInStoreApp(pathname || '')) router.replace('/app/chat');
    }, [pathname, router]);

    useEffect(() => {
        if (!hasNativeBridge()) return;
        let cancelled = false;
        getStoreIdentity()
            .then(({ userId }) => { if (!cancelled) postToNative({ type: 'zanmi:identify', userId }); })
            .catch(() => {});
        const onPurchase = () => window.location.reload();
        window.addEventListener(PURCHASE_COMPLETE_EVENT, onPurchase);
        return () => {
            cancelled = true;
            window.removeEventListener(PURCHASE_COMPLETE_EVENT, onPurchase);
        };
    }, [pathname]);

    return null;
}
