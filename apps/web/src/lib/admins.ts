/**
 * ADMIN LIST
 * Users on this list have full apex access:
 *  - All phase gates and intimacy barriers disabled
 *  - Unlimited image generation (no quota)
 *  - Explicit/uncensored content enabled
 *  - Full system override active
 *
 * To add an admin: append their email to the array below.
 */
export const ADMIN_EMAILS: string[] = [
    'anacius@gmail.com',
    'ari.nacius@gmail.com',
    'knotstranded@gmail.com',
];

/**
 * Returns true if the given email belongs to an admin.
 * Comparison is case-insensitive and trims whitespace.
 */
export function isAdminEmail(email: string | null | undefined): boolean {
    if (!email) return false;
    const normalized = email.trim().toLowerCase();
    return ADMIN_EMAILS.some(e => e.toLowerCase() === normalized);
}
