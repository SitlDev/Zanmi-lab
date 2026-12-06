"use client";

import { useEffect, useState } from 'react';
import { surfaceFromSignals, SURFACE_COOKIE, type AppSurface } from './app-surface-signals';

/**
 * Browser side of store-safe mode: is this page running inside the App Store / Play Store app?
 * Same signals as the server (lib/app-surface.ts): the app's user agent "ZanmiApp/x (ios|android)"
 * or the zanmi_surface cookie the app sets.
 */
export function getClientSurface(): AppSurface {
    if (typeof window === 'undefined') return 'web';
    const cookie = document.cookie.split(/;\s*/).find((c) => c.startsWith(`${SURFACE_COOKIE}=`))?.split('=')[1];
    return surfaceFromSignals({ userAgent: navigator.userAgent, cookie });
}

export function isStoreAppClient(): boolean {
    return getClientSurface() !== 'web';
}

/** false during server render and the first paint, then the real value. */
export function useIsStoreApp(): boolean {
    const [app, setApp] = useState(false);
    useEffect(() => {
        setApp(isStoreAppClient() || document.documentElement.hasAttribute('data-store-app'));
    }, []);
    return app;
}

/** Pages that sell or market web-only things; the app sends people back to the chat instead. */
export const STORE_APP_BLOCKED_PATHS = [/^\/checkout(\/|$)/, /^\/pricing(\/|$)/, /^\/landing(\/|$)/, /^\/hardware(\/|$)/];

export function isBlockedInStoreApp(pathname: string): boolean {
    return STORE_APP_BLOCKED_PATHS.some((re) => re.test(pathname || ''));
}
