/** Run: npx tsx --test src/lib/__tests__/explicit-off-notice.test.ts (from apps/web). */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
    EXPLICIT_OFF_NOTICE_TEXT, claimExplicitOffNotice, clearExplicitOffMemory, isExplicitOffForUser,
    setExplicitOffForUser, shouldShowExplicitOffNotice,
} from '../explicit-off-notice';

const fakeStorage = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
};

beforeEach(() => clearExplicitOffMemory());

test('notice text is short and neutral (no trigger words, no workaround)', () => {
    assert.equal(EXPLICIT_OFF_NOTICE_TEXT, 'Explicit photos are turned off for this conversation.');
    assert.doesNotMatch(EXPLICIT_OFF_NOTICE_TEXT, /minor|age|teen|new chat|start|why|because/i);
});

test('shown only for unlocked users, explicit off, and an explicit ask', () => {
    assert.equal(shouldShowExplicitOffNotice({ unlocked: true, explicitOff: true, userWantsExplicit: true }), true);
    assert.equal(shouldShowExplicitOffNotice({ unlocked: false, explicitOff: true, userWantsExplicit: true }), false);
    assert.equal(shouldShowExplicitOffNotice({ unlocked: true, explicitOff: false, userWantsExplicit: true }), false);
    assert.equal(shouldShowExplicitOffNotice({ unlocked: true, explicitOff: true, userWantsExplicit: false }), false);
});

test('once per conversation per session', () => {
    const s = fakeStorage();
    assert.equal(claimExplicitOffNotice('Ava:f_30s_1', s), true);
    assert.equal(claimExplicitOffNotice('Ava:f_30s_1', s), false);
    assert.equal(claimExplicitOffNotice('Ava:f_30s_1', s), false);
    assert.equal(claimExplicitOffNotice('Leo:m_30s_2', s), true);
    // no storage -> in-memory fallback still rate-limits
    assert.equal(claimExplicitOffNotice('Mia:x', null), true);
    assert.equal(claimExplicitOffNotice('Mia:x', null), false);
});

test('server memory: off is remembered, cleared when allowed, and expires', () => {
    const t0 = 1_000_000;
    assert.equal(isExplicitOffForUser('u1', t0), false);
    setExplicitOffForUser('u1', true, t0);
    assert.equal(isExplicitOffForUser('u1', t0 + 1000), true);
    assert.equal(isExplicitOffForUser('u2', t0 + 1000), false);
    setExplicitOffForUser('u1', false, t0 + 2000);
    assert.equal(isExplicitOffForUser('u1', t0 + 2000), false);
    setExplicitOffForUser('u1', true, t0);
    assert.equal(isExplicitOffForUser('u1', t0 + 4 * 60 * 1000), true);
    assert.equal(isExplicitOffForUser('u1', t0 + 5 * 60 * 1000 + 1), false);
    // re-set on a new blocked turn extends the window from that turn
    setExplicitOffForUser('u1', true, t0);
    setExplicitOffForUser('u1', true, t0 + 4 * 60 * 1000);
    assert.equal(isExplicitOffForUser('u1', t0 + 8 * 60 * 1000), true);
    assert.equal(isExplicitOffForUser('u1', t0 + 9 * 60 * 1000 + 1), false);
    setExplicitOffForUser(null, true, t0);
    assert.equal(isExplicitOffForUser(null, t0), false);
});
