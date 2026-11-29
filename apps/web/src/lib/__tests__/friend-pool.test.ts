/** Run: npx tsx --test src/lib/__tests__/friend-pool.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { FRIEND_POOL, AGE_GROUPS, ageGroupFor, pickPoolFriends, referencesNeeded, hasEnoughReferences, describePoolFriend } from '../friend-pool';

test('pool has 5 men and 5 women in every age group, all adults, files present', () => {
    assert.equal(FRIEND_POOL.length, 50);
    for (const g of AGE_GROUPS) for (const s of ['f', 'm'] as const)
        assert.equal(FRIEND_POOL.filter(f => f.age_group === g && f.gender === s).length, 5, `${s} ${g}`);
    for (const f of FRIEND_POOL) {
        assert.ok(f.age >= 25, f.id);
        for (const p of [f.face_path, f.body_path]) assert.ok(existsSync(join(process.cwd(), 'public', p)), p);
    }
});

test('age groups', () => {
    assert.equal(ageGroupFor(19), '20s'); assert.equal(ageGroupFor(24), '20s'); assert.equal(ageGroupFor(34), '30s');
    assert.equal(ageGroupFor(47), '40s'); assert.equal(ageGroupFor(58), '50s'); assert.equal(ageGroupFor(72), '60s'); assert.equal(ageGroupFor(null), '20s');
});

test('picks the right genders from the companion age group, no repeats, stable per seed', () => {
    const a = pickPoolFriends({ genders: ['f', 'm', 'f'], companionAge: 44, seed: 'companion-1' });
    assert.deepEqual(a.map(f => f?.gender), ['f', 'm', 'f']);
    assert.ok(a.every(f => f && ['30s', '40s', '50s'].includes(f.age_group)));
    assert.equal(a[0]!.age_group, '40s');
    assert.equal(new Set(a.map(f => f!.id)).size, 3);
    const b = pickPoolFriends({ genders: ['f', 'm', 'f'], companionAge: 44, seed: 'companion-1' });
    assert.deepEqual(a.map(f => f!.id), b.map(f => f!.id));
    assert.ok(new Set(a.map(f => f!.skin_tone)).size >= 2);
});

test('known friends come back first; excluded ones are skipped', () => {
    const known = pickPoolFriends({ genders: ['m'], companionAge: 30, knownIds: ['m_60s_2'], seed: 'x' });
    assert.equal(known[0]!.id, 'm_60s_2');
    const ex = pickPoolFriends({ genders: ['m'], companionAge: 30, knownIds: ['m_60s_2'], excludeIds: ['m_60s_2'], seed: 'x' });
    assert.notEqual(ex[0]!.id, 'm_60s_2');
});

test('never runs out within a group: 5 women from one group, then neighbours', () => {
    const six = pickPoolFriends({ genders: ['f', 'f', 'f', 'f', 'f', 'f'], companionAge: 25, seed: 's' });
    assert.ok(six.every(Boolean));
    assert.equal(six.filter(f => f!.age_group === '20s').length, 5);
});

test("Ari's 75% rule", () => {
    assert.deepEqual([2, 3, 4, 5, 6].map(referencesNeeded), [2, 3, 3, 4, 5]);
    assert.equal(hasEnoughReferences(3, 4), true);
    assert.equal(hasEnoughReferences(2, 3), false);
    assert.equal(hasEnoughReferences(0, 0), false);
});

test('description matches the reference', () => {
    const f = FRIEND_POOL.find(x => x.id === 'f_20s_1')!;
    assert.match(describePoolFriend(f), new RegExp(`adult woman, 29, ${f.skin_tone} skin, .*hair`));
    assert.match(describePoolFriend(f), /wearing /);
    assert.doesNotMatch(describePoolFriend(f, { omitClothing: true }), /wearing/);
});
