import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeStoreSafeReply, storeSafePromptBlock, STORE_SAFE_FALLBACK_REPLY } from '../store-safe';
import { surfaceFromSignals, isStoreSurface } from '../app-surface';

test('surface detection: header, app user agent, cookie; website by default', () => {
    assert.equal(surfaceFromSignals({ userAgent: 'Mozilla/5.0 (iPhone) Safari' }), 'web');
    assert.equal(surfaceFromSignals({ userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit ZanmiApp/1.2.0 (ios; build 7)' }), 'ios');
    assert.equal(surfaceFromSignals({ header: 'Android' }), 'android');
    assert.equal(surfaceFromSignals({ cookie: 'ios' }), 'ios');
    assert.equal(surfaceFromSignals({ header: 'web', cookie: 'nonsense' }), 'web');
    assert.equal(isStoreSurface('ios') && isStoreSurface('android') && !isStoreSurface('web'), true);
});

test('explicit photo flag is removed; clothed photo kept', () => {
    const r = sanitizeStoreSafeReply('here you go 😊 [IMAGE: smiling in a cafe, sundress | explicit=true]');
    assert.equal(r.text, 'here you go 😊 [IMAGE: smiling in a cafe, sundress]');
    assert.equal(r.replaced, false);
});

test('photo with an explicit description is dropped', () => {
    const r = sanitizeStoreSafeReply('for you [IMAGE: completely naked on the bed, nude]');
    assert.doesNotMatch(r.text, /\[IMAGE/);
});

test('toy commands, explicit upsells and checkout links are removed', () => {
    const r = sanitizeStoreSafeReply(
        'Missed you today! [TOY:WAVE,65,4000]\n\nJust a little reminder, babe — uncensored NSFW and explicit images are only available to [Zanmi+](/checkout?pack=zanmi_plus&interval=annual) users only 💕',
    );
    assert.equal(r.text, 'Missed you today!');
});

test('plain upgrade links lose their link but keep the words', () => {
    assert.equal(sanitizeStoreSafeReply('Calls are part of [Zanmi+](/checkout?pack=zanmi_plus).').text, 'Calls are part of Zanmi+.');
});

test('sexual prose is replaced with a warm redirect', () => {
    const r = sanitizeStoreSafeReply('I want to rip your clothes off and fuck you right now');
    assert.equal(r.text, STORE_SAFE_FALLBACK_REPLY);
    assert.equal(r.replaced, true);
});

test('ordinary affectionate replies pass untouched', () => {
    const msg = 'Aww, I missed you too 🥰 How did the interview go? I was thinking about you all morning.';
    assert.deepEqual(sanitizeStoreSafeReply(msg), { text: msg, changed: false, replaced: false });
    assert.equal(sanitizeStoreSafeReply(sanitizeStoreSafeReply(msg).text).text, msg); // idempotent
});

test('prompt block names the companion and the crisis line', () => {
    const b = storeSafePromptBlock('Elena');
    assert.match(b, /Elena is a companion, friend and confidant/);
    assert.match(b, /988/);
});

test('history masking: explicit photos and texts are hidden, normal ones untouched', async () => {
    const { maskMessageForStore, STORE_HIDDEN_MESSAGE } = await import('../store-safe');
    const pic = maskMessageForStore<{ role: string; content: string; metadata: Record<string, any> }>({ role: 'assistant', content: 'for you', metadata: { imageUrl: 'https://x/a.png', isNsfw: true } });
    assert.equal(pic.metadata?.imageUrl, undefined);
    assert.equal(pic.metadata?.hiddenInApp, true);
    const ok = maskMessageForStore({ role: 'assistant', content: 'coffee date!', metadata: { imageUrl: 'https://x/b.png' } });
    assert.equal(ok.metadata?.imageUrl, 'https://x/b.png');
    assert.equal(ok.content, 'coffee date!');
    assert.equal(maskMessageForStore({ role: 'user', content: 'send me nudes now' }).content, STORE_HIDDEN_MESSAGE);
    assert.equal(maskMessageForStore({ role: 'user', content: 'how was your day?' }).content, 'how was your day?');
});
