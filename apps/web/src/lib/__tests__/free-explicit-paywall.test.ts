import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    FREE_EXPLICIT_PAYWALL_COPY, ZANMI_PLUS_UPGRADE_URL, buildFreeExplicitDecline, modelJudgedExplicitPhoto, shouldDeclineFreeExplicit,
} from '../free-explicit-paywall';

const base = { isFreeUser: true, isAdmin: false, replyText: 'Sure babe! [IMAGE: woman in a red dress]' };

test('free user asking for a nude photo is declined', () => {
    assert.equal(shouldDeclineFreeExplicit({ ...base, userMessage: 'send me a nude pic' }), true);
    assert.equal(shouldDeclineFreeExplicit({ ...base, userMessage: 'show me your boobs' }), true);
});

test('model explicit judgment triggers decline even with mild wording', () => {
    assert.equal(shouldDeclineFreeExplicit({ ...base, userMessage: 'send something special', replyText: 'ok [IMAGE: explicit=true: woman on bed]' }), true);
    assert.equal(modelJudgedExplicitPhoto('here [IMAGE: topless woman on beach]'), true);
    assert.equal(modelJudgedExplicitPhoto('here [IMAGE: woman in a red dress]'), false);
});

test('Zanmi+ and admins are never declined', () => {
    assert.equal(shouldDeclineFreeExplicit({ ...base, isFreeUser: false, userMessage: 'send me a nude pic' }), false);
    assert.equal(shouldDeclineFreeExplicit({ ...base, isAdmin: true, userMessage: 'send me a nude pic' }), false);
});

test('free non-explicit photo requests still go through', () => {
    assert.equal(shouldDeclineFreeExplicit({ ...base, userMessage: 'send me a selfie in a bikini at the beach' }), false);
    assert.equal(shouldDeclineFreeExplicit({ ...base, userMessage: 'send me a photo of you at the gym' }), false);
});

test('explicit chat with no photo ask is not replaced', () => {
    assert.equal(shouldDeclineFreeExplicit({ ...base, userMessage: 'I want to kiss your breasts', replyText: 'Mmm come here 😘' }), false);
});

test('decline has no media tags and contains the upgrade link', () => {
    const out = buildFreeExplicitDecline('Sure babe! [IMAGE: explicit=true: nude woman] [VIDEO]');
    assert.equal(out, FREE_EXPLICIT_PAYWALL_COPY);
    assert.doesNotMatch(out, /\[\s*(IMAGE|VIDEO)/i);
    assert.ok(out.includes(`(${ZANMI_PLUS_UPGRADE_URL})`));
    assert.match(out, /Zanmi\+/); // Message.tsx shows its upgrade button on Zanmi+ mentions
});

test('keeps a clean in-character reminder from the model and adds the link', () => {
    const out = buildFreeExplicitDecline("Those spicy pics are for Zanmi+ babe 😘 [IMAGE: woman in dress]");
    assert.doesNotMatch(out, /\[IMAGE/);
    assert.ok(out.startsWith('Those spicy pics are for Zanmi+ babe'));
    assert.ok(out.includes(ZANMI_PLUS_UPGRADE_URL));
});
