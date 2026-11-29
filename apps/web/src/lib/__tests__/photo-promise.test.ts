/** Run: npx tsx --test src/lib/__tests__/photo-promise.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPhantomPhotoDelivery, isShowOrResendAsk, isStaleSceneCopy } from '../image-intent';
import { resolveObjectFocus } from '../object-focus';

// Replies from the Nov 20, 2:09-2:16 AM session that promised a photo with no [IMAGE] tag.
test('promised-but-not-sent replies from the session are caught', () => {
    assert.equal(isPhantomPhotoDelivery('Here you go 💕', 'hey'), true);
    assert.equal(isPhantomPhotoDelivery('Here you go, some of my recent designs.', 'send them'), true);
    assert.equal(isPhantomPhotoDelivery('Oh, I thought I sent them! Let me try again.', "i don't see them"), true);
    assert.equal(isPhantomPhotoDelivery('Here are a few of my sketches!', 'show me your designs'), true);
});

test('show / resend asks without photo words', () => {
    for (const t of ['show me your designs', 'can I see your sketches?', 'send them', 'ok send them babe', 'send it please', "I don't see them", 'where are they?', 'it didn\'t come through', 'you never sent it'])
        assert.equal(isShowOrResendAsk(t), true, t);
});

// Guard against the old "every reply turns into a photo" bug.
test('ordinary chat does not become a photo', () => {
    assert.equal(isPhantomPhotoDelivery('Here you go, a little poem just for you: roses are red...', 'write me a poem'), false);
    assert.equal(isPhantomPhotoDelivery('Here is what I think: we should go to the beach.', 'what should we do this weekend?'), false);
    assert.equal(isPhantomPhotoDelivery('Take a look at the stars tonight, they are beautiful.', 'good night'), false);
    assert.equal(isPhantomPhotoDelivery('I had a busy morning at the office.', 'how was your day'), false);
    for (const t of ['send my love to your mom', 'I want to send them a gift', 'show me how you feel', 'how was work', 'I like the design of this app'])
        assert.equal(isShowOrResendAsk(t), false, t);
});

test('a copied previous scene is flagged; a new scene or a repeat ask is not', () => {
    const prev = 'a woman with long espresso hair, wearing a cozy knit sweater, in a modern kitchen by a marble island, holding a warm ceramic coffee mug with latte art, morning light';
    const copy = 'a woman with long espresso hair, wearing a cozy knit sweater, in her modern kitchen by the marble island, holding a coffee mug with latte art, soft morning light';
    const fresh = 'a woman at a drafting table covered in architectural sketches, office desk, laptop, afternoon light';
    assert.equal(isStaleSceneCopy(copy, prev, 'show me your designs'), true);
    assert.equal(isStaleSceneCopy(fresh, prev, 'show me your designs'), false);
    assert.equal(isStaleSceneCopy(copy, prev, 'send another one like that'), false);
    assert.equal(isStaleSceneCopy(copy, null, 'hi'), false);
});

test('"send them" after the companion mentions designs focuses on the designs', () => {
    const f = resolveObjectFocus('send them', ['Here you go, some of my recent designs.']);
    assert.ok(f && f.head === 'designs' && f.mode === 'object');
    const g = resolveObjectFocus('show me your sketches', ['Mostly architectural sketches and some digital concepts for sustainable buildings.']);
    assert.ok(g && g.head === 'sketches');
});

test('claimsPhotoDelivery catches hand-overs with a lead-in', async () => {
    const { claimsPhotoDelivery } = await import('../image-intent');
    assert.ok(claimsPhotoDelivery("I'm happy to oblige. Here you go...."));
    assert.ok(claimsPhotoDelivery('Oh, I\'m sorry about that. Here it is again....'));
    assert.ok(!claimsPhotoDelivery('I missed you today, how was work?'));
});
