/**
 * Two-way voice access on the client.
 *
 * The voice button decided from the cached plan in the browser store. That cache is empty ('signal') in a
 * private window, and stays stale if the first plan sync fails or is slow, so paying Zanmi+ users got the
 * upgrade modal. Ask the server again before saying no.
 */
import { isFreePlan } from './upgrade';

export interface VoiceGateState {
    featureGates?: Record<string, boolean> | null;
    planId?: string | null;
    is_admin?: boolean;
}

export function voiceAllowedFrom(state: VoiceGateState, isAdminEmailUser = false): boolean {
    return !!state.featureGates?.voice_calls || !isFreePlan(state.planId) || !!state.is_admin || isAdminEmailUser;
}

/** Cached answer first; if it says no, refresh from the server once and decide again. */
export async function resolveVoiceAccess(
    getState: () => VoiceGateState,
    refresh: () => Promise<unknown>,
    isAdminEmailUser = false,
): Promise<boolean> {
    if (voiceAllowedFrom(getState(), isAdminEmailUser)) return true;
    try {
        await refresh();
    } catch {
        // fall through with whatever the store has
    }
    return voiceAllowedFrom(getState(), isAdminEmailUser);
}

/**
 * Safari only shows the mic prompt / lets audio start reliably inside the click itself. The call setup awaits a
 * slow server request first, so ask for the mic right in the click handler and release it straight away;
 * the permission then sticks for the call. Returns a readable error, or null when the mic is available.
 */
export async function primeMicrophone(): Promise<string | null> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        return inAppBrowserWarning() || 'This browser cannot use the microphone here. Please use an up-to-date browser over https.';
    }
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        return null;
    } catch (e: any) {
        return micErrorMessage(e);
    }
}

/** Browsers built into other apps (Instagram, TikTok, Facebook...) often block the mic or drop audio. */
export function inAppBrowserName(ua: string): string | null {
    if (/Instagram/i.test(ua)) return 'Instagram';
    if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return 'Facebook';
    if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return 'TikTok';
    if (/Snapchat/i.test(ua)) return 'Snapchat';
    if (/Twitter/i.test(ua)) return 'X';
    if (/LinkedInApp/i.test(ua)) return 'LinkedIn';
    if (/Line\//i.test(ua)) return 'LINE';
    return null;
}

export function isIOS(ua: string): boolean {
    return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && /Mobile/i.test(ua));
}

function currentUA(): string {
    return typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
}

/** Shown before a call starts when the page is open inside another app's browser. */
export function inAppBrowserWarning(ua: string = currentUA()): string | null {
    const app = inAppBrowserName(ua);
    if (!app) return null;
    const browser = isIOS(ua) ? 'Safari' : 'Chrome';
    return `Calls don't work well inside ${app}. Tap the ••• menu and choose "Open in ${browser}", then start the call there.`;
}

export function micErrorMessage(e: any, ua: string = currentUA()): string {
    const name = String(e?.name || '');
    const inApp = inAppBrowserWarning(ua);
    if (name === 'NotAllowedError' || name === 'SecurityError') {
        if (inApp) return inApp;
        if (!isIOS(ua) && /Android/i.test(ua)) {
            return 'Microphone access is blocked. Tap the lock icon next to the address, allow Microphone, then try again.';
        }
        if (!isIOS(ua) && /Chrome|Edg|Firefox/i.test(ua)) {
            return 'Microphone access is blocked. Click the lock icon next to the address, allow Microphone, then try again.';
        }
        return 'Microphone access is blocked. In Safari, open Settings for This Website and allow the microphone, then try again.';
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        return 'No microphone was found. Connect one and try again.';
    }
    if (name === 'NotReadableError' || name === 'AbortError') {
        return 'Your microphone is being used by another app. Close it and try again.';
    }
    if (inApp) return inApp;
    return e?.message || 'Could not start the microphone.';
}
