import { test } from 'node:test';
import assert from 'node:assert/strict';
import { varySelfieHands, stripDrinkProps, selfieDrinkAllowed } from '../selfie-props';

test('default coffee mug is removed from a home selfie and the hand gets something else', () => {
    const p = 'cozy living room, soft morning light, holding a warm ceramic artisan coffee mug with latte art, oversized sweater';
    const r = varySelfieHands(p, { userMessage: 'send me a selfie', seed: 'a' });
    assert.ok(r.strippedDrink);
    assert.doesNotMatch(r.prompt, /coffee|mug|latte/i);
    assert.ok(r.hands);
    assert.match(r.prompt, /oversized sweater/);
});

test('coffee stays when the user asks for it or she is at a café', () => {
    const p = 'sidewalk table, holding a latte';
    assert.match(varySelfieHands(p, { userMessage: 'selfie with your latte?', seed: 'b' }).prompt, /latte/);
    assert.match(varySelfieHands('at a cozy café, holding a cappuccino', { userMessage: 'selfie pls', seed: 'c' }).prompt, /cappuccino/);
    assert.ok(selfieDrinkAllowed('', 'at the coffee shop'));
});

test('a purposeful object already in hand is kept, no extra gesture added', () => {
    const r = varySelfieHands('at the drafting table, holding a pencil over the sketch', { userMessage: 'selfie', seed: 'd' });
    assert.equal(r.hands, null);
    assert.match(r.prompt, /pencil/);
});

test('scene objects match the scene', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
        const r = varySelfieHands('at the gym after a workout', { userMessage: 'selfie', seed: `s${i}` });
        if (r.hands) seen.add(r.hands);
    }
    assert.ok([...seen].some((h) => /water bottle|towel|yoga mat/.test(h)), 'gym props show up');
    assert.ok([...seen].some((h) => !/water bottle|towel|yoga mat/.test(h)), 'gestures show up too');
    assert.ok(![...seen].some((h) => /coffee|pencil|spoon/.test(h)), 'no off-scene objects');
});

test('stripDrinkProps tidies commas and weights', () => {
    assert.equal(stripDrinkProps('(sweater, sipping her hot tea:1.4), window light'), '(sweater:1.4), window light');
});

test('hair and skin colors named after drinks are left alone', () => {
    const p = 'woman with dark espresso hair and warm mocha skin, holding a latte, bedroom';
    const r = varySelfieHands(p, { userMessage: 'selfie', seed: 'h' });
    assert.match(r.prompt, /dark espresso hair/);
    assert.match(r.prompt, /mocha skin/);
    assert.doesNotMatch(r.prompt, /latte/);
});
