/** Pure quota policy (no database). Used by image-quota.ts and unit tests. */

export const FREE_USER_MONTHLY_IMAGE_LIMIT = 5;

export function getCurrentMonthKey(now: Date = new Date()): string {
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Keep a generated photo only when the quota claim succeeded. */
export function decideDeliveredPhotoQuota(claimSucceeded: boolean): 'deliver' | 'discard' {
    return claimSucceeded ? 'deliver' : 'discard';
}

export function shouldReleaseReservedQuota(reserved: boolean, delivered: boolean): boolean {
    return reserved && !delivered;
}
