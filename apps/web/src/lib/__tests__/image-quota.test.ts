/** Run: npx tsx --test src/lib/__tests__/image-quota.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    decideDeliveredPhotoQuota,
    FREE_USER_MONTHLY_IMAGE_LIMIT,
    getCurrentMonthKey,
    shouldReleaseReservedQuota,
} from '../image-quota-policy';

test('month key is UTC YYYY-MM', () => {
    assert.equal(getCurrentMonthKey(new Date('2026-11-05T08:00:00Z')), '2026-11');
    assert.equal(getCurrentMonthKey(new Date('2026-01-01T00:00:00Z')), '2026-01');
});

test('limit stays 5', () => {
    assert.equal(FREE_USER_MONTHLY_IMAGE_LIMIT, 5);
});

test('deliver only when the claim succeeded; otherwise discard the photo', () => {
    assert.equal(decideDeliveredPhotoQuota(true), 'deliver');
    assert.equal(decideDeliveredPhotoQuota(false), 'discard');
});

test('release a reservation when the photo is not delivered', () => {
    assert.equal(shouldReleaseReservedQuota(true, false), true);
    assert.equal(shouldReleaseReservedQuota(true, true), false);
    assert.equal(shouldReleaseReservedQuota(false, false), false);
});
