import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBlockedInStoreApp } from '../store-app-client';

test('web-only pages are blocked in the store app; app pages are not', () => {
    for (const p of ['/checkout', '/checkout/success', '/pricing', '/landing']) assert.equal(isBlockedInStoreApp(p), true, p);
    for (const p of ['/app/chat', '/app/memories', '/app/companions', '/checkouts-guide', '/onboarding', '']) assert.equal(isBlockedInStoreApp(p), false, p);
});

test('the inline <head> script uses the same app signal as the server', async () => {
    const { surfaceFromSignals } = await import('../app-surface-signals');
    const fs = await import('node:fs');
    const layout = fs.readFileSync(new URL('../../app/layout.tsx', import.meta.url), 'utf8');
    const src = layout.match(/__html: "(.*?)",\n/)![1].replace(/\\\\/g, '\\');
    const uaRe = new RegExp(src.match(/if\(\/(.*?)\/i\.test\(navigator\.userAgent\)/)![1], 'i');
    for (const ua of ['Mozilla/5.0 (iPhone) ZanmiApp/1.0.0 (ios)', 'Mozilla/5.0 (Linux; Android) ZanmiApp/2.1 (android)', 'Mozilla/5.0 Safari']) {
        assert.equal(uaRe.test(ua), surfaceFromSignals({ userAgent: ua }) !== 'web', ua);
    }
});
