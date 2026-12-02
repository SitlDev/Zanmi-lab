"use client";

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { isBlockedInStoreApp, isStoreAppClient } from '@/lib/store-app-client';

/**
 * Mounted once in the root layout. Inside the store app it:
 *  - marks <html data-store-app> so CSS hides everything tagged data-web-only (an inline script in the root layout sets it before first paint too),
 *  - sends web-only pages (checkout, pricing, marketing landing) back to the chat.
 */
export function StoreAppGuard() {
    const pathname = usePathname();
    const router = useRouter();

    useEffect(() => {
        if (!isStoreAppClient()) return;
        document.documentElement.setAttribute('data-store-app', '1');
        if (isBlockedInStoreApp(pathname || '')) router.replace('/app/chat');
    }, [pathname, router]);

    return null;
}
