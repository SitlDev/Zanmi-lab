import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPhotoRequest } from '../image-intent';

const positives = [
    'show me you in a bikini',
    'Show me your bikini',
    'let me see you in that red dress',
    'can I see your lingerie?',
    'I want to see you in a swimsuit',
    'i wanna see the new sundress',
    'send me something in lingerie',
    'lemme see that bathing suit',
    'what are you wearing?',
    "what're you wearing rn",
    'what r u wearing babe',
    'what do you have on right now',
];
const negatives = [
    'show me how you feel',
    'send me a sweet message',
    'show me what you got',
    'I bought a bikini today',
    'my dress is red',
    'send me to the top of the world',
    'show me your ring finger is a joke lol',
    'I love that dress you described',
];

for (const p of positives) test(`photo request: ${p}`, () => assert.equal(isPhotoRequest(p), true));
for (const n of negatives) test(`not a photo request: ${n}`, () => assert.equal(isPhotoRequest(n), false));
