/** Run: npx tsx --test src/lib/__tests__/error-alerts.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AlertThrottle, ReentryGuard, defaultAlertEmail, fingerprint, isNoise, scrubContext, scrubText, shouldCaptureConsole, truncate } from '../error-alerts/core';

test('fingerprint groups variable ids/numbers, separates different errors and routes', () => {
    const a = fingerprint({ source: 'request', route: 'POST /api/x', message: 'User 123 not found (id 9f1c2d3e-1111-2222-3333-444455556666)' });
    const b = fingerprint({ source: 'request', route: 'POST /api/x', message: 'User 98765 not found (id 0a0b0c0d-aaaa-bbbb-cccc-ddddeeeeffff)' });
    const c = fingerprint({ source: 'request', route: 'POST /api/x', message: 'Timeout talking to db' });
    const d = fingerprint({ source: 'request', route: 'GET /api/y', message: 'User 123 not found' });
    assert.equal(a, b); assert.notEqual(a, c); assert.notEqual(fingerprint({ source: 'request', route: 'POST /api/x', message: 'User 1 not found' }), d);
    assert.match(a, /^[0-9a-f]{8}$/);
});

test('fingerprint ignores line numbers in stack', () => {
    const m = 'TypeError: x is undefined';
    const s1 = 'Error\n    at foo (/app/.next/server/chunk.js:10:5)';
    const s2 = 'Error\n    at foo (/app/.next/server/chunk.js:99:7)';
    assert.equal(fingerprint({ message: m, stack: s1 }), fingerprint({ message: m, stack: s2 }));
});

test('scrubText removes emails, tokens, keys, cookies, db urls', () => {
    const s = scrubText('fail for bob@example.com Bearer abcdefghijklmnop sk_live_ABCDEFGH1234 whsec_abcdefgh123 token=zzz123 api_key: "qq" postgres://u:p@h/db Cookie: sb=1; x=2 4242 4242 4242 4242 eyJhbGciOi.eyJzdWIiOiIx.c2lnbmF0dXJl');
    for (const leak of ['bob@example.com', 'abcdefghijklmnop', 'sk_live_ABCDEFGH1234', 'whsec_abcdefgh123', 'zzz123', 'u:p@h', 'sb=1', '4242 4242', 'eyJhbGciOi']) assert.ok(!s.includes(leak), `leaked ${leak}: ${s}`);
    assert.ok(s.includes('[EMAIL]'));
});

test('scrubContext redacts sensitive keys and emails, bounds depth', () => {
    const c = scrubContext({ email: 'a@b.co', userId: 'u1', headers: { cookie: 'x', authorization: 'y', 'x-ok': 'fine' }, note: 'mail c@d.io', deep: { a: { b: { c: { d: { e: 1 } } } } } }) as any;
    assert.equal(c.email, '[REDACTED]'); assert.equal(c.userId, '[REDACTED]');
    assert.equal(c.headers.cookie, '[REDACTED]'); assert.equal(c.headers.authorization, '[REDACTED]'); assert.equal(c.headers['x-ok'], 'fine');
    assert.equal(c.note, 'mail [EMAIL]');
    assert.equal(c.deep.a.b.c.d, '[DEPTH]');
});

test('truncate', () => { assert.ok(truncate('x'.repeat(50), 10).startsWith('x'.repeat(10) + '…')); assert.equal(truncate('ok', 10), 'ok'); });

test('throttle: first emails, repeats counted, summary on flush after window', () => {
    let t = 0; const th = new AlertThrottle(() => t, 600_000, 30);
    assert.equal(th.record('f', 'boom').action, 'email_first');
    t = 1000; assert.equal(th.record('f', 'boom').action, 'count');
    t = 2000; assert.equal(th.record('f', 'boom').action, 'count');
    assert.deepEqual(th.flush(), []); // window not over
    t = 600_001; const due = th.flush();
    assert.equal(due.length, 1); assert.equal(due[0].repeats, 2);
    assert.equal(th.record('f', 'boom').action, 'email_first'); // fresh after flush
});

test('throttle: occurrence after window sends summary and opens a new window', () => {
    let t = 0; const th = new AlertThrottle(() => t, 600_000, 30);
    th.record('f', 'boom'); t = 10; th.record('f', 'boom');
    t = 700_000; const d = th.record('f', 'boom');
    assert.equal(d.action, 'email_summary'); assert.equal((d as any).repeats, 2);
    t = 700_010; assert.equal(th.record('f', 'boom').action, 'count');
});

test('throttle: no repeats -> nothing to flush; global hourly cap', () => {
    let t = 0; const th = new AlertThrottle(() => t, 600_000, 3);
    assert.equal(th.record('a', 'x').action, 'email_first');
    assert.equal(th.record('b', 'x').action, 'email_first');
    assert.equal(th.record('c', 'x').action, 'email_first');
    assert.equal(th.record('d', 'x').action, 'capped');
    t = 600_001; assert.deepEqual(th.flush(), []);
    t = 3_600_001; assert.equal(th.record('e', 'x').action, 'email_first');
});

test('noise: Server Action mismatch is never emailed', () => {
    const th = new AlertThrottle(() => 0);
    assert.ok(isNoise('Error: Failed to find Server Action "abc". This request might be from an older deployment.'));
    assert.equal(th.record('n', 'Failed to find Server Action "abc"').action, 'noise');
});

test('recursion guard: nested capture is skipped, throws swallowed', async () => {
    const g = new ReentryGuard(); let inner = 0;
    await g.run(async () => { await g.run(async () => { inner++; }); });
    assert.equal(inner, 0);
    assert.equal(await g.run(async () => { throw new Error('x'); }), undefined);
    assert.equal(g.active, false);
    let ran = 0; await g.run(async () => { ran++; }); assert.equal(ran, 1);
});

test('console tap only on hot-spot prefixes; default alert email', () => {
    assert.ok(shouldCaptureConsole('[Chat AI] Provider openrouter failed:'));
    assert.ok(shouldCaptureConsole('[ImageCredits] modelslab is out of credit (HTTP 402). Top up before photo generation fails for users.'));
    assert.ok(shouldCaptureConsole('[Stripe Webhook] Handler error:'));
    assert.ok(shouldCaptureConsole('[PhotoRefine] Unprocessable Entity [COMPANION] type=image_too_small'));
    assert.ok(!shouldCaptureConsole('[Backstory] Generation failed:'));
    assert.ok(!shouldCaptureConsole(new Error('x')));
    assert.equal(defaultAlertEmail(undefined, ['a@x.com', 'knotstranded@gmail.com']), 'knotstranded@gmail.com');
    assert.equal(defaultAlertEmail(' ops@x.com ', ['knotstranded@gmail.com']), 'ops@x.com');
    assert.equal(defaultAlertEmail('', ['a@x.com']), 'a@x.com');
});
