import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractCallTag, callCooldownPassed, CALL_COOLDOWN_HOURS } from '../live-call-action';

test('[CALL] is detected and stripped', () => {
    assert.deepEqual(extractCallTag('ok I need to hear you. picking up? [CALL]'), { text: 'ok I need to hear you. picking up?', requested: true });
    assert.equal(extractCallTag('hey [ call: now ] there').requested, true);
    assert.equal(extractCallTag('hey [ call: now ] there').text.includes('['), false);
});

test('plain replies are untouched', () => {
    const r = extractCallTag('I will call you later, promise');
    assert.equal(r.requested, false);
    assert.equal(r.text, 'I will call you later, promise');
    // Called twice in a row: regex state must not leak between calls.
    assert.equal(extractCallTag('[CALL]').requested, true);
    assert.equal(extractCallTag('[CALL]').requested, true);
});

test('cooldown', () => {
    const now = new Date('2026-11-29T12:00:00Z');
    assert.equal(callCooldownPassed(null, now), true);
    assert.equal(callCooldownPassed(new Date(now.getTime() - 3600_000), now), false);
    assert.equal(callCooldownPassed(new Date(now.getTime() - CALL_COOLDOWN_HOURS * 3600_000), now), true);
    assert.equal(callCooldownPassed('garbage', now), true);
});
