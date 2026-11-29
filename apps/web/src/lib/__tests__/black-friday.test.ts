/** Run: npx tsx --test --experimental-test-module-mocks src/lib/__tests__/black-friday.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import {
    BLACK_FRIDAY_CODE, BLACK_FRIDAY_COUPON_ID, BLACK_FRIDAY_ENDS_AT, blackFridayApplies, blackFridayEndsAtUnix,
    blackFridayPricing, isBlackFridayActive, normalizeBlackFridayCode,
} from '../black-friday';
import { COMPANY_POSTAL_ADDRESS } from '../email-footer';

const SRC = path.resolve(__dirname, '../..');
const read = (rel: string) => readFileSync(path.join(SRC, rel), 'utf8');

test('the math: $119.88 -> $99 -> $89.10, 26% off in total, $30.78 saved', () => {
    const p = blackFridayPricing();
    assert.equal(p.monthlyYearCents, 11988);
    assert.equal(p.annualCents, 9900);
    assert.equal(p.blackFridayCents, 8910);
    assert.equal(p.totalSavedCents, 3078);
    assert.equal(p.totalPercentOff, 26);
    assert.equal(p.monthlyYear, '$119.88');
    assert.equal(p.annual, '$99.00');
    assert.equal(p.blackFriday, '$89.10');
    assert.equal(p.totalSaved, '$30.78');
});

test('BF10 is accepted in any letter case and nothing else is', () => {
    assert.equal(normalizeBlackFridayCode('bf10'), BLACK_FRIDAY_CODE);
    assert.equal(normalizeBlackFridayCode(' BF10 '), BLACK_FRIDAY_CODE);
    assert.equal(normalizeBlackFridayCode('bf1'), null);
    assert.equal(normalizeBlackFridayCode('15off'), null);
    assert.equal(normalizeBlackFridayCode(undefined), null);
    assert.equal(normalizeBlackFridayCode(10), null);
});

test('it ends Friday Dec 4 2026 at 11:59 PM Pacific (07:59:59 UTC on Dec 5)', () => {
    assert.equal(BLACK_FRIDAY_ENDS_AT, '2026-12-05T07:59:59Z');
    assert.equal(blackFridayEndsAtUnix(), Date.UTC(2026, 11, 5, 7, 59, 59) / 1000);
    assert.equal(isBlackFridayActive(new Date('2026-11-27T12:00:00-08:00')), true);
    assert.equal(isBlackFridayActive(new Date('2026-12-04T23:59:00-08:00')), true);
    assert.equal(isBlackFridayActive(new Date('2026-12-05T00:00:01-08:00')), false);
    assert.equal(isBlackFridayActive(new Date('2027-01-01T00:00:00Z')), false);
});

test('it applies only to the annual plan, with the code, before the end', () => {
    const during = new Date('2026-12-01T10:00:00-08:00');
    const after = new Date('2026-12-05T10:00:00-08:00');
    assert.equal(blackFridayApplies({ code: 'bf10', isAnnual: true, now: during }), true);
    assert.equal(blackFridayApplies({ code: 'BF10', isAnnual: false, now: during }), false, 'monthly never gets it');
    assert.equal(blackFridayApplies({ code: 'BF10', isAnnual: true, now: after }), false, 'expired');
    assert.equal(blackFridayApplies({ code: 'zanmi', isAnnual: true, now: during }), false, 'wrong code');
    assert.equal(blackFridayApplies({ code: undefined, isAnnual: true, now: during }), false);
});

test('checkout route: BF10 has its own coupon (10%, once, annual only, expiring) and never uses the 15/25 forever coupons', () => {
    const src = read('app/api/stripe/checkout/route.ts');
    assert.ok(src.includes('BLACK_FRIDAY_CODE.toLowerCase()'), 'bf10 is in validDiscountCodes');
    assert.ok(src.includes('blackFridayApplies({ code, isAnnual })'));
    assert.ok(src.includes('id: BLACK_FRIDAY_COUPON_ID'));
    assert.ok(src.includes('percent_off: BLACK_FRIDAY_PERCENT_OFF'));
    const bf = src.slice(src.indexOf('id: BLACK_FRIDAY_COUPON_ID'), src.indexOf('id: BLACK_FRIDAY_COUPON_ID') + 400);
    assert.ok(bf.includes("duration: 'once'") && bf.includes('redeem_by: blackFridayEndsAtUnix()'));
    assert.ok(src.includes('!isBlackFridayCode'), 'the legacy 15/25 branch is skipped for BF10');
    assert.ok(src.includes("mode === 'subscription'"));
    assert.equal(BLACK_FRIDAY_COUPON_ID, 'BF10_2026');
    // a failed coupon must not silently charge full price
    assert.ok(src.includes('status: 503'));
});

test('checkout page: BF10 is a known code and shows $119.88 / $99 / $89.10 with the end date', () => {
    const src = read('app/checkout/page.tsx');
    assert.ok(src.includes('normalizeBlackFridayCode(discountParam)'));
    assert.ok(src.includes('bfRequested ||'), 'hasDiscountParam includes BF10');
    assert.ok(src.includes('bf.monthlyYear') && src.includes('bf.annual') && src.includes('bf.blackFriday'));
    assert.ok(src.includes("discountCode: BLACK_FRIDAY_CODE"));
    assert.ok(src.includes('BLACK_FRIDAY_END_LABEL'));
});

test('the email footer has the Camarillo address', () => {
    assert.equal(COMPANY_POSTAL_ADDRESS, 'KnotStranded LLC, 330 N Lantana St Suite 28, PMB 1045, Camarillo, CA 93010');
});

test('user-facing Black Friday copy never says face swap', () => {
    for (const f of ['lib/black-friday.ts', 'app/checkout/page.tsx', 'app/api/stripe/checkout/route.ts']) {
        assert.ok(!/face[\s-]?swap/i.test(read(f)), f);
    }
});
