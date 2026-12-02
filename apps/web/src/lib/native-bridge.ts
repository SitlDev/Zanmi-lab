"use client";

/**
 * Messages between the web app and the native store app (apps/mobile).
 * Web → app: window.ReactNativeWebView.postMessage(JSON). App → web: a DOM event on window.
 * Keep in sync with apps/mobile/src/bridge.ts.
 */
export type ToNative =
    | { type: 'zanmi:identify'; userId: string | null }
    | { type: 'zanmi:open-paywall'; reason?: string };

export const PURCHASE_COMPLETE_EVENT = 'zanmi:purchase-complete';

export function hasNativeBridge(): boolean {
    return typeof window !== 'undefined' && typeof (window as any).ReactNativeWebView?.postMessage === 'function';
}

export function postToNative(msg: ToNative): boolean {
    if (!hasNativeBridge()) return false;
    try {
        (window as any).ReactNativeWebView.postMessage(JSON.stringify(msg));
        return true;
    } catch {
        return false;
    }
}
