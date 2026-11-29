/**
 * Zanmi age policy (single source of truth).
 * - Users must be 25 or older to use Zanmi.
 * - Companions must be 25 or older (onboarding age picker + server validation).
 * Existing accounts/companions created under the old 18+ rule are not changed or locked out.
 */

export const MIN_USER_AGE = 25;
export const MIN_COMPANION_AGE = 25;
export const MAX_COMPANION_AGE = 99;

/** Whole years between a YYYY-MM-DD date of birth and today. Returns null for invalid/future dates. */
export function calculateAgeFromDob(dob: string | null | undefined, today: Date = new Date()): number | null {
    if (!dob || typeof dob !== 'string') return null;
    const m = dob.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) return null;
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const birth = new Date(Date.UTC(year, month - 1, day));
    // Reject rollovers like Feb 31 → Mar 3
    if (birth.getUTCFullYear() !== year || birth.getUTCMonth() !== month - 1 || birth.getUTCDate() !== day) return null;
    if (birth.getTime() > today.getTime()) return null;
    let age = today.getFullYear() - year;
    const monthDiff = today.getMonth() + 1 - month;
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) age--;
    return age >= 0 && age < 130 ? age : null;
}

export function isValidCompanionAge(age: unknown): age is number {
    return typeof age === 'number' && Number.isInteger(age) && age >= MIN_COMPANION_AGE && age <= MAX_COMPANION_AGE;
}
