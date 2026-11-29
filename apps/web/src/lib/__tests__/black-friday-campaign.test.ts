/** Run: npx tsx --test --experimental-test-module-mocks src/lib/__tests__/black-friday-campaign.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import {
    BF_CAMPAIGNS, BF_FROM, BF_IMAGE_URL, BF_STOP_AFTER_CONSECUTIVE_ERRORS, BF_UNSUBSCRIBE_PLACEHOLDER,
    buildDryRun, fillUnsubscribe, inBlackFridayAudience, parseAudience, selectBlackFridayRecipients,
    sendBlackFridayBatch, subjectForMode, textBody,
} from '../black-friday-campaign';
import { FREE_USERS_HTML, FREE_USERS_TEXT, PAID_REFERRAL_HTML, PAID_REFERRAL_TEXT } from '../emails/black-friday-2026/templates';
import { isFreePlan } from '../upgrade';
import { COMPANY_POSTAL_ADDRESS } from '../email-footer';

const SRC = path.resolve(__dirname, '../..');
const read = (rel: string) => readFileSync(path.join(SRC, rel), 'utf8');
const emailsDir = path.join(SRC, 'lib/emails/black-friday-2026');

test('bundled templates stay in sync with the html and txt files in the repo', () => {
    assert.equal(FREE_USERS_HTML, readFileSync(path.join(emailsDir, 'free-users.html'), 'utf8'));
    assert.equal(FREE_USERS_TEXT, readFileSync(path.join(emailsDir, 'free-users.txt'), 'utf8'));
    assert.equal(PAID_REFERRAL_HTML, readFileSync(path.join(emailsDir, 'paid-referral.html'), 'utf8'));
    assert.equal(PAID_REFERRAL_TEXT, readFileSync(path.join(emailsDir, 'paid-referral.txt'), 'utf8'));
});

test('templates use the hosted lake image, have an unsubscribe placeholder, and are SFW', () => {
    for (const t of [FREE_USERS_HTML, PAID_REFERRAL_HTML, BF_CAMPAIGNS.free.html, BF_CAMPAIGNS.paid.html]) {
        assert.ok(t.includes(BF_IMAGE_URL));
        assert.ok(t.includes(BF_UNSUBSCRIBE_PLACEHOLDER));
        assert.ok(!t.includes('{{HOSTED_IMAGE_URL}}'));
        assert.ok(!t.includes('cid:'));
        assert.ok(!/face[\s-]?swap/i.test(t));
        assert.ok(!t.includes('Upload bf-couple-lake'));
    }
    assert.ok(FREE_USERS_HTML.includes('$119.88') && FREE_USERS_HTML.includes('$89.10'));
    assert.ok(PAID_REFERRAL_HTML.includes('$89.10'));
    // Referral reward copy must not mention $9.99 / $99.90. The free email may still mention $9.99 as the monthly rate.
    const paidAll = PAID_REFERRAL_HTML + PAID_REFERRAL_TEXT;
    assert.ok(!/9\.99/.test(paidAll));
    assert.ok(!/99\.90/.test(FREE_USERS_HTML + FREE_USERS_TEXT + paidAll));
    assert.ok(!/credit/i.test(paidAll));
    const freeReferral = FREE_USERS_HTML.split('Then share Zanmi')[1] || '';
    assert.ok(!/9\.99/.test(freeReferral));
    assert.ok(COMPANY_POSTAL_ADDRESS.includes('Camarillo'));
    assert.ok(FREE_USERS_HTML.includes('Camarillo') && PAID_REFERRAL_HTML.includes('Camarillo'));
});

test('the lake image is a real JPEG, stored as base64 and decoded into public/images', () => {
    const img = path.join(SRC, '../public/images/bf-couple-lake.jpg');
    const b64 = path.join(SRC, '../public/images/bf-couple-lake.jpg.b64');
    assert.ok(existsSync(b64), 'apps/web/public/images/bf-couple-lake.jpg.b64');
    const fromB64 = Buffer.from(readFileSync(b64, 'utf8').replace(/\s+/g, ''), 'base64');
    assert.equal(fromB64[0], 0xff);
    assert.equal(fromB64[1], 0xd8);
    assert.equal(fromB64.length, 116669);
    if (existsSync(img)) {
        assert.deepEqual(readFileSync(img), fromB64);
    }
    const pkg = readFileSync(path.join(SRC, '../package.json'), 'utf8');
    assert.ok(pkg.includes('decode-public-assets.mjs'));
    const dockerfile = readFileSync(path.join(SRC, '../../../Dockerfile'), 'utf8');
    assert.ok(dockerfile.includes('decode-public-assets.mjs'));
    assert.ok(dockerfile.includes('COPY --from=builder') && dockerfile.includes('/app/apps/web/public ./apps/web/public'));
});

test('audience: free is null/empty/signal; paid is anything else; admins and opt-outs are excluded', () => {
    const rows = [
        { email: 'Free@x.com', plan_id: null, is_admin: false, marketing_opt_out: false },
        { email: 'signal@x.com', plan_id: 'signal', is_admin: false, marketing_opt_out: false },
        { email: 'empty@x.com', plan_id: '', is_admin: false, marketing_opt_out: false },
        { email: 'Paid@x.com', plan_id: 'soulmate', is_admin: false, marketing_opt_out: false },
        { email: 'legacy@x.com', plan_id: 'zanmi_plus', is_admin: false, marketing_opt_out: false },
        { email: 'admin-flag@x.com', plan_id: 'signal', is_admin: true, marketing_opt_out: false },
        { email: 'anacius@gmail.com', plan_id: 'signal', is_admin: false, marketing_opt_out: false },
        { email: 'opted@x.com', plan_id: 'soulmate', is_admin: false, marketing_opt_out: true },
        { email: 'bad', plan_id: 'signal', is_admin: false, marketing_opt_out: false },
        { email: 'Free@x.com', plan_id: 'signal', is_admin: false, marketing_opt_out: false }, // dup
    ];
    assert.equal(isFreePlan(null), true);
    assert.equal(isFreePlan('signal'), true);
    assert.equal(isFreePlan('soulmate'), false);
    assert.ok(!inBlackFridayAudience(rows[5], 'free')); // is_admin
    assert.ok(!inBlackFridayAudience(rows[6], 'free')); // admin email list
    assert.deepEqual(selectBlackFridayRecipients(rows, 'free'), ['empty@x.com', 'free@x.com', 'signal@x.com']);
    assert.deepEqual(selectBlackFridayRecipients(rows, 'paid'), ['legacy@x.com', 'paid@x.com']);
});

test('parseAudience and test subject prefix', () => {
    assert.equal(parseAudience('free'), 'free');
    assert.equal(parseAudience('paid'), 'paid');
    assert.equal(parseAudience('all'), null);
    assert.equal(parseAudience(undefined), null);
    assert.equal(subjectForMode('Hello', 'dry_run'), 'Hello');
    assert.equal(subjectForMode('Hello', 'send'), 'Hello');
    assert.equal(subjectForMode('Hello', 'test'), '[TEST] Hello');
    assert.equal(subjectForMode('[TEST] Hello', 'test'), '[TEST] Hello');
});

test('unsubscribe placeholder is replaced once, and textBody drops the header lines', () => {
    const filled = fillUnsubscribe(BF_CAMPAIGNS.free.html, 'https://zanmi.app/unsubscribe?token=abc');
    assert.ok(filled.includes('https://zanmi.app/unsubscribe?token=abc'));
    assert.ok(!filled.includes(BF_UNSUBSCRIBE_PLACEHOLDER));
    const body = textBody(FREE_USERS_TEXT);
    assert.ok(!body.startsWith('Subject:'));
    assert.ok(body.includes('Your Black Friday gift'));
});

test('dry run reports counts and never implies a send', () => {
    const dry = buildDryRun(BF_CAMPAIGNS.free, ['a@x.com', 'b@x.com', 'c@x.com'], 1);
    assert.equal(dry.mode, 'dry_run');
    assert.equal(dry.eligible, 3);
    assert.equal(dry.alreadySent, 1);
    assert.equal(dry.remaining, 2);
    assert.equal(dry.from, BF_FROM);
    assert.equal(dry.campaignId, 'bf-2026-free');
    assert.ok(dry.samples.every((s) => s.includes('***')));
});

function fakeDeps(opts: { failFor?: string[] } = {}) {
    const claimed = new Map<string, 'sending' | 'sent'>();
    const sentTo: string[] = [];
    let sleeps = 0;
    return {
        sentTo,
        sleeps: () => sleeps,
        claimed,
        deps: {
            async claim(e: string) { if (claimed.has(e)) return false; claimed.set(e, 'sending'); return true; },
            async markSent(e: string) { claimed.set(e, 'sent'); },
            async release(e: string) { if (claimed.get(e) === 'sending') claimed.delete(e); },
            async send(e: string) {
                if (opts.failFor?.includes(e)) return { ok: false as const, error: 'boom' };
                sentTo.push(e);
                return { ok: true as const };
            },
            async sleep() { sleeps++; },
        },
    };
}

test('a second run skips addresses already claimed, and pauses between sends', async () => {
    const f = fakeDeps();
    const list = ['a@x.com', 'b@x.com', 'c@x.com'];
    const r1 = await sendBlackFridayBatch(list, f.deps, { delayMs: 5 });
    assert.equal(r1.sent, 3);
    assert.equal(f.sleeps(), 2);
    const r2 = await sendBlackFridayBatch(list, f.deps, { delayMs: 0 });
    assert.equal(r2.sent, 0);
    assert.equal(r2.skipped, 3);
    assert.deepEqual(f.sentTo, list);
});

test('stops after repeated consecutive errors and leaves the rest remaining', async () => {
    const f = fakeDeps({ failFor: ['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com'] });
    const list = ['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com', 'e@x.com'];
    const r = await sendBlackFridayBatch(list, f.deps, { delayMs: 0, stopAfterConsecutiveErrors: BF_STOP_AFTER_CONSECUTIVE_ERRORS });
    assert.equal(r.failed, 3);
    assert.equal(r.sent, 0);
    assert.equal(r.stoppedEarly, true);
    assert.equal(r.remaining, 2);
    assert.ok(!f.claimed.has('d@x.com'));
});

test('a failure is released so the next run can retry it', async () => {
    const f = fakeDeps({ failFor: ['b@x.com'] });
    const r1 = await sendBlackFridayBatch(['a@x.com', 'b@x.com'], f.deps, { delayMs: 0 });
    assert.deepEqual([r1.sent, r1.failed], [1, 1]);
    assert.ok(!f.claimed.has('b@x.com'));
    const ok = fakeDeps();
    ok.claimed.set('a@x.com', 'sent');
    const r2 = await sendBlackFridayBatch(['a@x.com', 'b@x.com'], ok.deps, { delayMs: 0 });
    assert.deepEqual([r2.sent, r2.skipped], [1, 1]);
    assert.deepEqual(ok.sentTo, ['b@x.com']);
});

test('the admin route is admin-only, defaults to a dry run, and has no cron', () => {
    const src = read('app/api/admin/black-friday/route.ts');
    assert.ok(src.includes('isAdminRequest'));
    assert.ok(src.includes("from: BF_FROM") || src.includes("BF_FROM"));
    assert.ok(src.includes("category: 'marketing'"));
    assert.ok(src.includes('isGroup: true'));
    assert.ok(src.includes('skipTranslation: true'));
    assert.ok(src.includes('buildUnsubscribeUrls'));
    assert.ok(src.includes("body?.confirm === true"));
    assert.ok(src.includes('testEmail'));
    assert.ok(src.includes('engage@zanmi.app') || src.includes('BF_FROM'));
    assert.ok(!/CRON_ENABLED|cron/i.test(src));
    assert.ok(src.includes("plan_id") && src.includes('is_admin') && src.includes('marketing_opt_out'));
    const form = read('app/admin/black-friday/BlackFridayForm.tsx');
    assert.ok(form.includes("confirm: true"));
    assert.ok(form.includes('testEmail'));
});

test('user-facing Black Friday files never say face swap', () => {
    for (const f of [
        'lib/black-friday-campaign.ts',
        'lib/emails/black-friday-2026/free-users.html',
        'lib/emails/black-friday-2026/paid-referral.html',
        'app/admin/black-friday/BlackFridayForm.tsx',
    ]) {
        assert.ok(!/face[\s-]?swap/i.test(read(f)), f);
    }
});
