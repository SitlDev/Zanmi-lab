/** Run: npx tsx --test src/lib/__tests__/broadcast.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APOLOGY_CAMPAIGN, isValidEmail, maskEmail, renderBodyHtml, sampleMasked, selectRecipients, sendCampaign, type SendDeps } from '../broadcast';

test('selectRecipients: valid, lowercased, deduped, opted-out excluded', () => {
    const r = selectRecipients([
        { email: 'Ann@Gmail.com' },
        { email: 'ann@gmail.com' },
        { email: 'bob@example.com', optedOut: true },
        { email: 'BOB@example.com' }, // second account, same address: still excluded
        { email: 'not-an-email' },
        { email: null },
        { email: 'a@b,c@d.com' },
        { email: ' cy@zanmi.app ' },
    ]);
    assert.deepEqual(r, ['ann@gmail.com', 'cy@zanmi.app']);
});

test('isValidEmail / masking never reveals the full address', () => {
    assert.ok(isValidEmail('x@y.io'));
    assert.ok(!isValidEmail('x@y'));
    assert.equal(maskEmail('alice@gmail.com'), 'a***@gmail.com');
    assert.deepEqual(sampleMasked(['a1@x.com', 'b2@x.com', 'c3@x.com', 'd4@x.com']).length, 3);
});

test('body copy is exact and rendered escaped', () => {
    assert.equal(APOLOGY_CAMPAIGN.subject, 'Sorry about the slow chats');
    assert.ok(APOLOGY_CAMPAIGN.body.startsWith('Hi there,\n\nOver the past couple of days'));
    assert.ok(APOLOGY_CAMPAIGN.body.endsWith('KnotStranded LLC, 2108 N St, Ste N, Sacramento, CA 95816'));
    const html = renderBodyHtml(APOLOGY_CAMPAIGN.body);
    assert.ok(html.includes('wasn&#39;t') || html.includes("wasn't"));
    assert.ok(!html.includes('<img'));
});

function fakeDeps(opts: { failFor?: string[] } = {}) {
    const claimed = new Map<string, 'sending' | 'sent'>();
    const sentTo: string[] = [];
    let sleeps = 0;
    const deps: SendDeps = {
        async claim(e) { if (claimed.has(e)) return false; claimed.set(e, 'sending'); return true; },
        async markSent(e) { claimed.set(e, 'sent'); },
        async release(e) { if (claimed.get(e) === 'sending') claimed.delete(e); },
        async send(e) { if (opts.failFor?.includes(e)) return { ok: false, error: 'boom' }; sentTo.push(e); return { ok: true }; },
        async sleep() { sleeps++; },
    };
    return { deps, sentTo, claimed, sleeps: () => sleeps };
}

test('dedupe: running the campaign twice (double tap) sends each address once', async () => {
    const f = fakeDeps();
    const list = ['a@x.com', 'b@x.com', 'c@x.com'];
    const [r1, r2] = await Promise.all([sendCampaign(list, f.deps, { delayMs: 0 }), sendCampaign(list, f.deps, { delayMs: 0 })]);
    assert.equal(r1.sent + r2.sent, 3);
    assert.equal(r1.skipped + r2.skipped, 3);
    assert.deepEqual([...f.sentTo].sort(), list);
    const r3 = await sendCampaign(list, f.deps, { delayMs: 0 });
    assert.equal(r3.sent, 0);
    assert.equal(r3.skipped, 3);
});

test('failures are released and retried on the next run', async () => {
    const f = fakeDeps({ failFor: ['b@x.com'] });
    const r1 = await sendCampaign(['a@x.com', 'b@x.com'], f.deps, { delayMs: 0 });
    assert.deepEqual([r1.sent, r1.failed], [1, 1]);
    const ok = fakeDeps();
    // reuse the claim state from the first run, now without failures
    ok.claimed.set('a@x.com', 'sent');
    const r2 = await sendCampaign(['a@x.com', 'b@x.com'], ok.deps, { delayMs: 0 });
    assert.deepEqual([r2.sent, r2.skipped], [1, 1]);
    assert.deepEqual(ok.sentTo, ['b@x.com']);
});

test('throttle and per-request cap', async () => {
    const f = fakeDeps();
    const list = ['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com', 'e@x.com'];
    const r = await sendCampaign(list, f.deps, { limit: 3, delayMs: 600 });
    assert.equal(r.sent, 3);
    assert.equal(r.remaining, 2);
    assert.equal(f.sleeps(), 2); // a pause between sends, none before the first
    const r2 = await sendCampaign(list, f.deps, { limit: 3, delayMs: 600 });
    assert.deepEqual([r2.sent, r2.skipped, r2.remaining], [2, 3, 0]);
});
