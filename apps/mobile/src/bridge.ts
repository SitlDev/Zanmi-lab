/**
 * Messages between the native app and the Zanmi web app. Keep in sync with apps/web/src/lib/native-bridge.ts.
 */
export type FromWeb =
    | { type: 'zanmi:identify'; userId: string | null }
    | { type: 'zanmi:open-paywall'; reason?: string };

/** Parses a WebView message; anything unknown or malformed is ignored (returns null). */
export function parseWebMessage(data: string): FromWeb | null {
    let msg: any;
    try { msg = JSON.parse(data); } catch { return null; }
    if (!msg || typeof msg !== 'object') return null;
    if (msg.type === 'zanmi:identify') {
        const id = typeof msg.userId === 'string' && msg.userId.length > 0 && msg.userId.length <= 128 ? msg.userId : null;
        return { type: 'zanmi:identify', userId: id };
    }
    if (msg.type === 'zanmi:open-paywall') {
        return { type: 'zanmi:open-paywall', reason: typeof msg.reason === 'string' ? msg.reason.slice(0, 40) : undefined };
    }
    return null;
}

/** Injected after a purchase/restore: the web app reloads so Zanmi+ appears. */
export const PURCHASE_COMPLETE_SCRIPT = `try{window.dispatchEvent(new Event('zanmi:purchase-complete'))}catch(e){};true;`;
