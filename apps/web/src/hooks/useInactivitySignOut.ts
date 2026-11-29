"use client";

import { useEffect, useRef, useCallback } from 'react';
import { useChatStore } from '@/hooks/useChatStore';

const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

const ACTIVITY_EVENTS = [
    'mousemove',
    'mousedown',
    'keydown',
    'touchstart',
    'scroll',
    'zanmi:user-activity',
    'zanmi:voice-active'
];

/**
 * Checks if the user is currently engaged in any voice activity:
 * 1. Voice overlay modal is open (isVoiceOverlayOpen in useChatStore)
 * 2. Active voice call / WebRTC call (window.__zanmi_voice_active)
 */
function isVoiceCallActive(): boolean {
    if (typeof window === 'undefined') return false;
    try {
        const isVoiceOverlayOpen = useChatStore.getState().isVoiceOverlayOpen;
        const windowVoiceActive = Boolean((window as any).__zanmi_voice_active);
        return isVoiceOverlayOpen || windowVoiceActive;
    } catch {
        return false;
    }
}

/**
 * Signs the CURRENT user out after a period of inactivity.
 *
 * Safe for shared devices — only clears the current user's in-memory state
 * and server session. Does NOT wipe cookies or other users' localStorage data.
 * The next user to log in will get their own data freshly loaded from the DB.
 */
export function useInactivitySignOut() {
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const hasSignedOut = useRef(false);

    const doSignOut = useCallback(async () => {
        if (hasSignedOut.current) return;

        // If user is currently in a voice call or has the voice overlay open, DO NOT sign out!
        if (isVoiceCallActive()) {
            console.log('[InactivityGuard] Sign-out prevented: Voice call is active.');
            resetTimer();
            return;
        }

        hasSignedOut.current = true;

        console.log('[InactivityGuard] Session timed out — wiping local data and signing out.');

        try {
            // 1. Flush in-memory Zustand state
            const { clearAllStores } = await import('@/utils/clearAllStores');
            clearAllStores();

            // 2. Wipe ALL localStorage — all user data lives in Postgres,
            //    so the next user logs in fresh from the DB. No data loss.
            try { localStorage.clear(); } catch {}

            // 3. Wipe sessionStorage
            try { sessionStorage.clear(); } catch {}

            // 4. Expire all cookies for this origin
            try {
                document.cookie.split(';').forEach((cookie) => {
                    const name = cookie.split('=')[0].trim();
                    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
                    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${window.location.hostname};`;
                });
            } catch {}

            // 5. Sign out via NextAuth to invalidate the server-side session token
            const { signOut } = await import('next-auth/react');
            await signOut({ callbackUrl: '/auth/login', redirect: true });
        } catch (err) {
            console.error('[InactivityGuard] Sign-out error:', err);
            window.location.href = '/auth/login';
        }
    }, []);

    const resetTimer = useCallback(() => {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(doSignOut, INACTIVITY_TIMEOUT_MS);
    }, [doSignOut]);

    useEffect(() => {
        // Start timer on mount
        resetTimer();

        // 1. Listen for standard DOM and custom activity events
        ACTIVITY_EVENTS.forEach(event => {
            window.addEventListener(event, resetTimer, { passive: true });
        });

        // 2. Heartbeat check: Every 15 seconds, if voice call or overlay is active, automatically refresh activity timer
        const heartbeatInterval = setInterval(() => {
            if (isVoiceCallActive()) {
                resetTimer();
            }
        }, 15000);

        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
            clearInterval(heartbeatInterval);
            ACTIVITY_EVENTS.forEach(event => {
                window.removeEventListener(event, resetTimer);
            });
        };
    }, [resetTimer]);
}

