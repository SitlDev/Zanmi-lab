import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planAfterSourceChange, sourceIsActive, storeActiveForEvent } from '../subscription-sources';

test('buying on either side grants Zanmi+', () => {
    assert.equal(planAfterSourceChange('store', true, { metadata: {}, planId: 'signal' }), 'soulmate');
    assert.equal(planAfterSourceChange('stripe', true, { metadata: {}, planId: 'signal' }), 'soulmate');
    assert.equal(planAfterSourceChange('store', true, { metadata: {}, planId: 'soulmate' }), null);
});

test('cancelling one side keeps Zanmi+ while the other still pays', () => {
    assert.equal(planAfterSourceChange('stripe', false, { metadata: { store_active: true }, planId: 'soulmate' }), null);
    assert.equal(planAfterSourceChange('store', false, { metadata: { stripe_active: true }, planId: 'soulmate' }), null);
});

test('legacy Stripe subscriber (no flag) is protected from an App Store expiry', () => {
    const legacy = { metadata: {}, stripeSubscriptionId: 'sub_123', planId: 'soulmate' };
    assert.equal(sourceIsActive('stripe', legacy), true);
    assert.equal(planAfterSourceChange('store', false, legacy), null);
    // …but once Stripe itself says inactive, the flag wins.
    assert.equal(planAfterSourceChange('store', false, { ...legacy, metadata: { stripe_active: false } }), 'signal');
});

test('last source ending drops to the free plan', () => {
    assert.equal(planAfterSourceChange('store', false, { metadata: { stripe_active: false }, planId: 'soulmate' }), 'signal');
    assert.equal(planAfterSourceChange('stripe', false, { metadata: {}, planId: 'soulmate' }), 'signal');
    assert.equal(planAfterSourceChange('stripe', false, { metadata: {}, planId: 'signal' }), null);
});

test('RevenueCat events', () => {
    for (const t of ['INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'PRODUCT_CHANGE']) assert.equal(storeActiveForEvent(t), true, t);
    assert.equal(storeActiveForEvent('EXPIRATION'), false);
    for (const t of ['CANCELLATION', 'BILLING_ISSUE', 'TEST', 'TRANSFER']) assert.equal(storeActiveForEvent(t), null, t);
});
