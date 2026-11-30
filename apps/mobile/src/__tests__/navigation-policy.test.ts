import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appUserAgentSuffix, decideNavigation, surfaceCookieScript } from '../navigation-policy';

const BASE = 'https://zanmi.app';

test('Zanmi pages stay in the app', () => {
    assert.equal(decideNavigation('https://zanmi.app/app/chat', BASE), 'allow');
    assert.equal(decideNavigation('/app/memories', BASE), 'allow');
    assert.equal(decideNavigation('https://cdn.zanmi.app/x.png', BASE), 'allow');
    assert.equal(decideNavigation('about:blank', BASE), 'allow');
    assert.equal(decideNavigation('blob:https://zanmi.app/123', BASE), 'allow');
});

test('web purchases are kept out of the store app', () => {
    for (const u of ['/checkout?pack=zanmi_plus&interval=annual', 'https://zanmi.app/pricing', '/api/stripe/create-session', '/checkout/success'])
        assert.equal(decideNavigation(u, BASE), 'purchase', u);
    assert.equal(decideNavigation('/checkoutish', BASE), 'allow');
});

test('other sites and schemes open outside', () => {
    assert.equal(decideNavigation('https://zanmi.app.evil.com/app', BASE), 'external');
    assert.equal(decideNavigation('https://checkout.stripe.com/c/pay', BASE), 'external');
    assert.equal(decideNavigation('mailto:engage@zanmi.app', BASE), 'external');
    assert.equal(decideNavigation('tel:988', BASE), 'external');
});

test('user agent suffix matches what the server detects', async () => {
    const ua = `Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 ${appUserAgentSuffix('1.0.0', 'ios')}`;
    const { surfaceFromSignals } = await import('../../../web/src/lib/app-surface');
    assert.equal(surfaceFromSignals({ userAgent: ua }), 'ios');
    assert.equal(surfaceFromSignals({ userAgent: `x ${appUserAgentSuffix('2.3.1', 'android')}` }), 'android');
});

test('cookie fallback sets the same surface name', () => {
    assert.match(surfaceCookieScript('ios'), /zanmi_surface=ios; path=\//);
});
