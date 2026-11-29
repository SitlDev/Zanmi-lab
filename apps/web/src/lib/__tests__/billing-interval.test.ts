import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CHECKOUT_ANNUAL, CHECKOUT_MONTHLY, defaultIsAnnual } from '../billing-interval';

describe('defaultIsAnnual', () => {
    it('defaults to annual when no interval is provided', () => {
        assert.equal(defaultIsAnnual(), true);
        assert.equal(defaultIsAnnual(null), true);
        assert.equal(defaultIsAnnual(''), true);
        assert.equal(defaultIsAnnual('  '), true);
    });

    it('stays annual for annual aliases and unknown values', () => {
        assert.equal(defaultIsAnnual('annual'), true);
        assert.equal(defaultIsAnnual('year'), true);
        assert.equal(defaultIsAnnual('YEARLY'), true);
        assert.equal(defaultIsAnnual('weekly'), true);
    });

    it('selects monthly only when monthly is explicit', () => {
        assert.equal(defaultIsAnnual('monthly'), false);
        assert.equal(defaultIsAnnual('month'), false);
        assert.equal(defaultIsAnnual(' Monthly '), false);
        assert.equal(defaultIsAnnual('MONTH'), false);
    });

    it('keeps checkout URLs pointed at the existing Zanmi+ pack routes', () => {
        assert.equal(CHECKOUT_ANNUAL, '/checkout?pack=zanmi_plus&interval=annual');
        assert.equal(CHECKOUT_MONTHLY, '/checkout?pack=zanmi_plus&interval=monthly');
    });
});
