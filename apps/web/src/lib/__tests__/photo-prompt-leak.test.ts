/** Run: npx tsx --test src/lib/__tests__/photo-prompt-leak.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plainPhotoMemory, looksLikeLeakedImagePrompt } from '../chat-history';
import { detectGroupPhoto } from '../group-photo';

test('replies from the 9:45 AM session are recognized as leaked prompts', () => {
    assert.equal(looksLikeLeakedImagePrompt('Got it, a candid group photo of 3 consenting adults, a friend: adult woman in her early 20s, deep brown skin'), true);
    assert.equal(looksLikeLeakedImagePrompt('A candid group photo of 2 consenting adults, a friend: adult woman in her early 20s, pixie cut'), true);
});

test('normal replies are not', () => {
    for (const t of ['Oh, I\'m sorry about that! Let me try again.', 'I had a lovely photo shoot with my friends today, so much fun!', 'Here you go 💕', 'My friend Maya is in her 20s and loves hiking.'])
        assert.equal(looksLikeLeakedImagePrompt(t), false, t);
});

test('photo memories are plain language', () => {
    const g = plainPhotoMemory('(24 year old woman, warm golden brown skin:1.5), (this face only on the companion in the center:1.5), candid group photo of 3 consenting adults, (the companion as the main subject in the center, in sharp focus:1.3), (friend 1: adult woman in her mid 20s, pixie cut:1.15), playing board games at home');
    assert.match(g, /^a photo of you with 2 friends/);
    assert.doesNotMatch(g, /consenting|friend 1|:1\./);
    const s = plainPhotoMemory('(wearing cozy knit, in a modern kitchen by a marble island counter, holding a coffee mug:1.4), (24 year old woman, warm golden brown skin:1.5), solo 1person, photorealistic');
    assert.doesNotMatch(s, /:1\.|1person|photorealistic|year old/);
    assert.match(s, /kitchen/);
});

test('a leaked friends prompt still becomes a group photo', () => {
    assert.equal(detectGroupPhoto('', 'FRIENDS: candid group photo of 2 consenting adults, a friend: adult woman', '').applies, true);
});
