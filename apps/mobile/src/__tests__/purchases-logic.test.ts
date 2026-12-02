import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canShowWebCheckout, webCheckoutUrl, hasZanmiPlus } from '../paywall-logic';
import { parseWebMessage } from '../bridge';

test('web checkout link only on the US App Store storefront', () => {
    assert.equal(canShowWebCheckout('ios', 'USA'), true);
    assert.equal(canShowWebCheckout('ios', 'usa'), true);
    for (const c of ['GBR', 'CAN', 'FRA', '', null, undefined]) assert.equal(canShowWebCheckout('ios', c as any), false, String(c));
    assert.equal(canShowWebCheckout('android', 'USA'), false);
});

test('web checkout URL', () => {
    assert.equal(webCheckoutUrl('https://zanmi.app/', 'monthly'), 'https://zanmi.app/checkout?pack=zanmi_plus&interval=monthly&src=ios_app');
});

test('entitlement check', () => {
    assert.equal(hasZanmiPlus({ entitlements: { active: { zanmi_plus: {} } } }), true);
    assert.equal(hasZanmiPlus({ entitlements: { active: {} } }), false);
    assert.equal(hasZanmiPlus(null), false);
});

test('bridge messages are validated', () => {
    assert.deepEqual(parseWebMessage('{"type":"zanmi:identify","userId":"42"}'), { type: 'zanmi:identify', userId: '42' });
    assert.deepEqual(parseWebMessage('{"type":"zanmi:identify","userId":""}'), { type: 'zanmi:identify', userId: null });
    assert.deepEqual(parseWebMessage('{"type":"zanmi:open-paywall","reason":"voice"}'), { type: 'zanmi:open-paywall', reason: 'voice' });
    assert.equal(parseWebMessage('{"type":"evil"}'), null);
    assert.equal(parseWebMessage('not json'), null);
});
