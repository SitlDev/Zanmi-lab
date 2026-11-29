/** Run: npx tsx --test src/lib/__tests__/custom-avatar.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseCharacterSheetReference, customAvatarMediaPrefix, isCustomAvatarId, mediaUrl, pickCustomAvatarUrl } from '../custom-avatar';

test('isCustomAvatarId', () => {
    assert.equal(isCustomAvatarId('custom'), true);
    assert.equal(isCustomAvatarId(' Custom '), true);
    assert.equal(isCustomAvatarId('f_30s_1'), false);
    assert.equal(isCustomAvatarId(null), false);
});

test('custom avatar URL: client value, then row value, then newest stored portrait', () => {
    assert.equal(pickCustomAvatarUrl({ avatarId: 'custom', provided: '/api/media/a', existing: '/api/media/b', latestStored: '/api/media/c' }), '/api/media/a');
    assert.equal(pickCustomAvatarUrl({ avatarId: 'custom', provided: null, existing: '/api/media/b', latestStored: '/api/media/c' }), '/api/media/b');
    // onboarding case from the logs: no partner row when the portrait was saved, client didn't resend it
    assert.equal(pickCustomAvatarUrl({ avatarId: 'custom', provided: '', existing: null, latestStored: '/api/media/c' }), '/api/media/c');
    assert.equal(pickCustomAvatarUrl({ avatarId: 'custom' }), null);
});

test('preset avatars keep only what the client sent (no stored-portrait fallback)', () => {
    assert.equal(pickCustomAvatarUrl({ avatarId: 'f_30s_1', provided: null, existing: '/api/media/b', latestStored: '/api/media/c' }), null);
    assert.equal(pickCustomAvatarUrl({ avatarId: 'f_30s_1', provided: '/api/media/a' }), '/api/media/a');
});

test('character sheet reference: preset first, custom image for avatar_id custom, else none', () => {
    assert.deepEqual(chooseCharacterSheetReference({ presetUrl: '/avatars/f_30s_1.png', customAvatarUrl: '/api/media/x' }), { url: '/avatars/f_30s_1.png', source: 'preset' });
    assert.deepEqual(chooseCharacterSheetReference({ presetUrl: null, customAvatarUrl: '/api/media/x' }), { url: '/api/media/x', source: 'custom' });
    assert.equal(chooseCharacterSheetReference({ presetUrl: null, customAvatarUrl: '  ' }), null);
    assert.equal(chooseCharacterSheetReference({ presetUrl: null }), null);
});

test('media helpers', () => {
    assert.equal(customAvatarMediaPrefix('u1'), 'avatars/custom_u1_');
    assert.equal(mediaUrl('abc', 'https://zanmi.app'), 'https://zanmi.app/api/media/abc');
});
