/** Run: npx tsx --test src/lib/__tests__/group-photo-friends.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectGroupPhoto, buildGroupPhotoPrompt, friendsIncludeOtherGender } from '../group-photo';
import { assignFriendGenders, friendLooks } from '../friend-looks';

test('undescribed friends each get a different look (no more identical "adult woman in her 20s")', () => {
    const g = detectGroupPhoto('send me a pic of you with your friends playing games', '', '');
    const p = buildGroupPhotoPrompt('playing board games at home', g, 'f', undefined, { seed: 'x1' });
    const friends = [...p.matchAll(/\(friend \d[^:]*: ([^)]*):1\.15\)/g)].map(m => m[1]);
    assert.equal(friends.length, 2);
    assert.notEqual(friends[0], friends[1]);
    for (const f of friends) assert.match(f, /adult woman in her .*skin/);
});

test('friends of every gender', () => {
    assert.equal(detectGroupPhoto('pic with the guys', '', '').friendGender, 'm');
    assert.equal(detectGroupPhoto('pic with the girls', '', '').friendGender, 'f');
    assert.equal(detectGroupPhoto('photo of you and your friends, guys and girls', '', '').friendGender, 'mixed');
    assert.equal(detectGroupPhoto('send a pic of you with a guy and a girl friend', '', '').friendGender, 'mixed');
    assert.equal(detectGroupPhoto('pic with your nonbinary friend', '', '').friendGender, 'nb');
    assert.deepEqual(assignFriendGenders(3, 'mixed', 'f'), ['m', 'f', 'm']);
    assert.deepEqual(assignFriendGenders(2, 'same', 'm'), ['m', 'm']);
    const nb = buildGroupPhotoPrompt('', detectGroupPhoto('pic with your nonbinary friend', '', ''), 'f', undefined, { seed: 's' });
    assert.match(nb, /nonbinary person/);
    assert.equal(friendsIncludeOtherGender({ applies: true, friendCount: 1, friendGender: 'nb' }, 'f'), true);
    const mixed = buildGroupPhotoPrompt('', detectGroupPhoto('photo with your friends, men and women', '', ''), 'f', undefined, { seed: 's' });
    assert.match(mixed, /adult man/); assert.match(mixed, /adult woman/);
});

test('looks are distinct, adult, and avoid the companion hair', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
        const l = friendLooks(['f', 'f', 'f'], seed, { avoid: 'dark espresso long voluminous wavy hair' });
        assert.equal(new Set(l).size, 3);
        for (const x of l) { assert.match(x, /^adult /); assert.doesNotMatch(x, /teen|girl\b|kid/); }
    }
    const explicit = friendLooks(['f', 'm'], 'z', { omitClothing: true, minDecadeIndex: 2 });
    for (const x of explicit) { assert.match(x, /30s/); assert.doesNotMatch(x, /wearing/); }
});

test('described friends keep their description; undescribed ones get a look', () => {
    const g = { applies: true, friendCount: 2, friendGender: 'same' as const };
    const p = buildGroupPhotoPrompt('', g, 'f', { names: ['Maya'], friends: [{ gender: 'f', traits: ['blonde bob', 'denim jacket'], decade: null }, { gender: null, traits: [], decade: null }] }, { seed: 'q' });
    assert.match(p, /friend 1: adult woman in her 20s, blonde bob, denim jacket/);
    assert.match(p, /friend 2: adult \w+ .*skin/);
});
