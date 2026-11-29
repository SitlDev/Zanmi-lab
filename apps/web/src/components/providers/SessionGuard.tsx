"use client";

import { useEffect } from 'react';
import { useSession } from 'next-auth/react';

/**
 * Handles session concerns. (Legacy placeholder, NextAuth handles via middleware)
 */
export function SessionGuard() {
    return null;
}

/**
 * Shows a dismissible low-credit banner when credits < 10.
 * Reads directly from useUserStore.
 */
export function LowCreditBanner() {
    const { data: session } = useSession();

    useEffect(() => {
        const check = async () => {
            const { isAdminEmail } = await import('@/lib/admins');
            const isAdmin = isAdminEmail(session?.user?.email);

            if (isAdmin) return;

            const { useUserStore } = await import('@/hooks/useUserStore');
            
            // Sync current credits from server
            try {
                await useUserStore.getState().syncAbundance();
            } catch {
                // Ignore sync failures
            }

            const { credits, planId } = useUserStore.getState();

            // Only warn Signal users — paid tiers and admins have unlimited message credits
            if (['connect', 'devoted'].includes(planId || '')) return;

            const currentCredits = credits ?? 0;
            if (currentCredits > 10) return;

            // Inject a subtle bottom toast — doesn't block interaction
            const existing = document.getElementById('zanmi-credit-warning');
            if (existing) return; // Already shown this session

            const toast = document.createElement('div');
            toast.id = 'zanmi-credit-warning';
            toast.style.cssText = `
                position: fixed;
                bottom: 80px;
                left: 50%;
                transform: translateX(-50%);
                z-index: 9999;
                background: rgba(196, 98, 106, 0.95);
                backdrop-filter: blur(16px);
                border: 1px solid rgba(255,255,255,0.15);
                border-radius: 999px;
                padding: 10px 20px;
                display: flex;
                align-items: center;
                gap: 12px;
                font-size: 11px;
                font-weight: 900;
                letter-spacing: 0.15em;
                text-transform: uppercase;
                color: white;
                box-shadow: 0 20px 60px rgba(196, 98, 106, 0.4);
                white-space: nowrap;
                cursor: pointer;
                animation: slideUp 0.4s ease-out;
            `;

            const style = document.createElement('style');
            style.textContent = `@keyframes slideUp { from { opacity: 0; transform: translateX(-50%) translateY(20px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }`;
            document.head.appendChild(style);

            toast.innerHTML = currentCredits === 0
                ? `⚠ No message credits remaining — <a href="/#pricing" style="text-decoration:underline;color:inherit">Top up</a> &nbsp;✕`
                : `⚠ ${currentCredits} credits left — <a href="/#pricing" style="text-decoration:underline;color:inherit">Top up</a> &nbsp;✕`;

            toast.addEventListener('click', (e) => {
                const target = e.target as HTMLElement;
                if (target.tagName !== 'A') toast.remove();
            });

            document.body.appendChild(toast);
        };

        // Delay slightly so store is resolved
        const timer = setTimeout(check, 2000);
        return () => clearTimeout(timer);
    }, [session]);

    return null;
}
