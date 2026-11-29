/** Run: npx tsx --test src/lib/__tests__/photo-intent.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPhotoRequest, PHOTO_FOLLOW_UP } from '../image-intent';

test('real photo requests are detected', () => {
    const yes = [
        'send me a pic', 'can you send a photo?', 'pic?', 'selfie pls', 'new pic', 'show me a picture of you at the beach',
        'I want a selfie', 'another selfie?', 'photo of us together please', 'let me see your outfit', 'can I see you',
        'what are you wearing', 'take a selfie for me', 'what do I look like', 'show me yourself', 'send one',
        'loved that pic, send another pic', 'snap me a pic babe',
    ];
    for (const m of yes) assert.equal(isPhotoRequest(m), true, m);
});

test('ordinary chat is not a photo request', () => {
    const no = [
        'Tell me about your day', 'Can you share what you did today?', 'Send me a sweet message', 'I love that picture',
        'show me how much you love me', "Let's talk again", 'I want to get closer to you', 'Please continue the story',
        'that photo was so hot', 'I loved the selfie you sent earlier', 'What did you eat?', 'I can\'t imagine life without you',
        'send me good vibes', 'share your thoughts', 'what a beautiful picture', 'strike up a conversation with me',
    ];
    for (const m of no) assert.equal(isPhotoRequest(m), false, m);
});

test('follow-up modifiers stay narrow', () => {
    assert.equal(PHOTO_FOLLOW_UP.test('another one'), true);
    assert.equal(PHOTO_FOLLOW_UP.test('more explicit'), true);
    assert.equal(PHOTO_FOLLOW_UP.test('please continue'), false);
    assert.equal(PHOTO_FOLLOW_UP.test('come closer'), false);
    assert.equal(PHOTO_FOLLOW_UP.test('say it again'), false);
});
