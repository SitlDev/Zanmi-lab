/** Run: npx tsx --test src/lib/__tests__/media-jobs.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../media-jobs-core';

process.env.AUTH_SECRET = 'test-secret';
process.env.NEXT_PUBLIC_SITE_URL = 'https://www.zanmi.app/';

// Helpers read env at call time.

test('webhook token verifies only for its own job', () => {
    const t = core.signJobToken('job-1');
    assert.equal(core.verifyJobToken('job-1', t), true);
    assert.equal(core.verifyJobToken('job-2', t), false);
    assert.equal(core.verifyJobToken('job-1', 'nope'), false);
    assert.equal(core.verifyJobToken('job-1', null), false);
});

test('callback URL drops www and trailing slash', () => {
    assert.equal(core.siteUrl(), 'https://zanmi.app');
});

test('fal input asks for a 10s clip of the given frame', () => {
    const input = core.buildFalVideoInput('https://x/y.png', 'gentle motion');
    assert.equal(input.duration, '10');
    assert.equal(input.image_url, 'https://x/y.png');
    assert.equal(input.prompt, 'gentle motion');
});

test('video URL found in each fal result shape', () => {
    assert.equal(core.extractFalVideoUrl({ video: { url: 'a' } }), 'a');
    assert.equal(core.extractFalVideoUrl({ videos: [{ url: 'b' }] }), 'b');
    assert.equal(core.extractFalVideoUrl({ payload: { video: { url: 'c' } } }), 'c');
    assert.equal(core.extractFalVideoUrl({}), null);
    assert.equal(core.extractFalVideoUrl(null), null);
});
