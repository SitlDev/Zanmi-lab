import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decideIdleClip, IDLE_PENDING_TIMEOUT_MS, IDLE_RETRY_AFTER_FAIL_MS } from '../call-idle-clip';

const now = Date.parse('2026-12-02T10:00:00Z');
const base = { portrait: 'p1.jpg', url: null, sourceImage: null, status: null, requestedAt: null };

test('no portrait → unavailable; never made → generate', () => {
    assert.deepEqual(decideIdleClip({ ...base, portrait: null }, now), { action: 'unavailable', reason: 'no_portrait' });
    assert.deepEqual(decideIdleClip(base, now), { action: 'generate' });
});

test('ready clip for the current portrait is reused', () => {
    assert.deepEqual(decideIdleClip({ ...base, url: 'v.mp4', sourceImage: 'p1.jpg', status: 'ready' }, now), { action: 'ready', url: 'v.mp4' });
});

test('new portrait → make a new clip', () => {
    assert.deepEqual(decideIdleClip({ ...base, url: 'old.mp4', sourceImage: 'p0.jpg', status: 'ready' }, now), { action: 'generate' });
});

test('pending is waited on, but a stuck job is retried', () => {
    const p = { ...base, sourceImage: 'p1.jpg', status: 'pending' };
    assert.deepEqual(decideIdleClip({ ...p, requestedAt: new Date(now - 60_000) }, now), { action: 'wait' });
    assert.deepEqual(decideIdleClip({ ...p, requestedAt: new Date(now - IDLE_PENDING_TIMEOUT_MS - 1) }, now), { action: 'generate' });
});

test('recent failure backs off', () => {
    const f = { ...base, sourceImage: 'p1.jpg', status: 'failed' };
    assert.deepEqual(decideIdleClip({ ...f, requestedAt: new Date(now - 60_000) }, now), { action: 'unavailable', reason: 'failed_recently' });
    assert.deepEqual(decideIdleClip({ ...f, requestedAt: new Date(now - IDLE_RETRY_AFTER_FAIL_MS - 1) }, now), { action: 'generate' });
});
