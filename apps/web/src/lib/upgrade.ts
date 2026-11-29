/**
 * Shared Zanmi+ upgrade helpers (chat paywall UX).
 * One place for: "is this user free?", the checkout URL, and the upgrade reasons
 * that drive the tailored copy inside UpgradeModal.
 */

import { hasExplicitImageKeywords } from './explicit-intent';

export type UpgradeReason = 'general' | 'stage' | 'voice' | 'vision' | 'explicit' | 'photo_limit';

const UPGRADE_REASONS: UpgradeReason[] = ['general', 'stage', 'voice', 'vision', 'explicit', 'photo_limit'];

export function toUpgradeReason(value: unknown): UpgradeReason | null {
    return typeof value === 'string' && (UPGRADE_REASONS as string[]).includes(value) ? (value as UpgradeReason) : null;
}

/** Free = no plan yet (null/empty) or the free 'signal' tier. */
export function isFreePlan(planId?: string | null): boolean {
    return !planId || planId === 'signal';
}

export const UPGRADE_CHECKOUT_URL = '/checkout?pack=zanmi_plus&interval=annual';

/**
 * Older saved messages (and older LLM prompts) used `/checkout?pack=zanmi_plus&interval=annual`,
 * which is not a real route (404). Normalize any such link to the real checkout URL.
 */
export function normalizeCheckoutHref(href?: string | null): string {
    if (!href) return UPGRADE_CHECKOUT_URL;
    if (/^\/checkout&/i.test(href)) return UPGRADE_CHECKOUT_URL;
    return href;
}

/**
 * Explicit photo wording in a user's message (used only to surface a UI note, never to change generation).
 * Built from lib/explicit-intent (single source of truth).
 */
export const EXPLICIT_PHOTO_REQUEST = { test: (text: string): boolean => hasExplicitImageKeywords(text) };
