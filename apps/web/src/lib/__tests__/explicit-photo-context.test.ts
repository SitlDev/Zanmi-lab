/** Run: npx tsx --test src/lib/__tests__/explicit-photo-context.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decideExplicitImage, normalizeImageTagExplicitFlags, parseImageTagExplicitFlag } from '../explicit-intent';
import { formatExplicitPhotoContextBlock, pickPreferenceNotes, summarizeExplicitPhotoContext } from '../explicit-photo-context';

const base = { unlocked: true, isGroupPhoto: false, modelFlag: null as boolean | null, userListMatch: false, promptListMatch: false };

test('gating: model flag is primary for Zanmi+/admin', () => {
    assert.deepEqual(decideExplicitImage({ ...base, modelFlag: true }), { explicit: true, source: 'model' });
    // "another one" after an explicit photo: no words match, the model decides
    assert.deepEqual(decideExplicitImage({ ...base, modelFlag: true, userListMatch: false, promptListMatch: false }).explicit, true);
    assert.deepEqual(decideExplicitImage({ ...base }), { explicit: false, source: 'none' });
});

test('gating: lists can only turn explicit ON', () => {
    assert.deepEqual(decideExplicitImage({ ...base, modelFlag: false, userListMatch: true }), { explicit: true, source: 'user_list' });
    assert.deepEqual(decideExplicitImage({ ...base, modelFlag: false, promptListMatch: true }), { explicit: true, source: 'prompt_list' });
    assert.equal(decideExplicitImage({ ...base, modelFlag: true, userListMatch: false, promptListMatch: false }).explicit, true);
});

test('gating: group photos ignore the model flag, but user explicit wording wins', () => {
    assert.deepEqual(decideExplicitImage({ ...base, isGroupPhoto: true, modelFlag: true }), { explicit: false, source: 'none' });
    assert.deepEqual(decideExplicitImage({ ...base, isGroupPhoto: true, modelFlag: true, userListMatch: true }), { explicit: true, source: 'user_list' });
});

test('gating: free users unchanged (prompt list only)', () => {
    const free = { ...base, unlocked: false };
    assert.equal(decideExplicitImage({ ...free, modelFlag: true }).explicit, false);
    assert.equal(decideExplicitImage({ ...free, userListMatch: true }).explicit, false);
    assert.deepEqual(decideExplicitImage({ ...free, promptListMatch: true }), { explicit: true, source: 'prompt_list' });
});

test('parsing: flag round trip and free-user stripping', () => {
    assert.equal(parseImageTagExplicitFlag('another one on the sheets | explicit=true').explicit, true);
    assert.equal(normalizeImageTagExplicitFlags('[IMAGE: on the sheets | explicit=true]', false).text, '[IMAGE: on the sheets]');
});

test('context: mood, earlier photos, preferences', () => {
    const ctx = summarizeExplicitPhotoContext({
        recentMessages: [
            { role: 'user', content: 'I want you so bad, take your clothes off' },
            { role: 'assistant', content: 'mmm for you [IMAGE: lying on white sheets, completely naked | explicit=true]' },
            { role: 'user', content: 'another one' },
        ],
    });
    assert.equal(ctx.mood, 'explicit');
    assert.equal(ctx.lastPhotoExplicit, true);
    assert.equal(ctx.recentPhotos[0].explicit, true);
    assert.equal(ctx.userAskedExplicitRecently, true);

    const everyday = summarizeExplicitPhotoContext({
        recentMessages: [
            { role: 'user', content: 'how was work today?' },
            { role: 'assistant', content: 'long day! [IMAGE: café selfie with a latte, cozy sweater]' },
            { role: 'user', content: 'send me another one' },
        ],
    });
    assert.equal(everyday.mood, 'everyday');
    assert.equal(everyday.lastPhotoExplicit, false);

    const group = summarizeExplicitPhotoContext({ recentMessages: [{ role: 'assistant', content: '[IMAGE: FRIENDS: brunch with Maya and Chloe | explicit=true]' }] });
    assert.equal(group.recentPhotos[0].group, true);
    assert.equal(group.recentPhotos[0].explicit, false);

    assert.deepEqual(pickPreferenceNotes([{ key: 'photos', value: 'loves when I send lingerie pics' }, { key: 'job', value: 'nurse' }], ['spooning']), [
        'photos: loves when I send lingerie pics', 'favorite intimate positions: spooning',
    ]);
});

test('context block: minor signal forbids explicit; normal block explains the decision', () => {
    const blocked = formatExplicitPhotoContextBlock({ recentMessages: [], minorSignalInHistory: true });
    assert.match(blocked, /Do NOT send explicit photos/);
    assert.doesNotMatch(blocked, /explicit=true"\s+at the end/);
    const block = formatExplicitPhotoContextBlock({ phaseId: 4, intimacyScore: 80, recentMessages: [{ role: 'user', content: 'hi babe' }] });
    assert.match(block, /Phase 4, intimacy 80\/100/);
    assert.match(block, /look 30\+/);
    assert.match(block, /friends stay fully clothed/);
});
