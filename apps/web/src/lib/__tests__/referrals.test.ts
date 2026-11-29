/** Run: npx tsx --test --experimental-test-module-mocks src/lib/__tests__/referrals.test.ts (from apps/web). */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
    REFERRAL_MAX_REWARDS, REFERRAL_REWARD_CENTS, canonicalEmail, generateReferralCode, isQualifyingPayment,
    normalizeReferralCode, referralLink, selfReferralReason,
} from '../referral-rules';

const SRC = path.resolve(__dirname, '../..');
const fileUrl = (rel: string) => pathToFileURL(path.join(SRC, rel)).href;
const read = (rel: string) => readFileSync(path.join(SRC, rel), 'utf8');

// ── pure rules ───────────────────────────────────────────────────────────────
test('the reward is one free month of Zanmi+ ($9.99) and the cap is 10', () => {
    assert.equal(REFERRAL_REWARD_CENTS, 999);
    assert.equal(REFERRAL_MAX_REWARDS, 10);
});

test('codes are 8 readable characters and round-trip through normalize', () => {
    let i = 0;
    const code = generateReferralCode((max) => (i++ * 7) % max);
    assert.equal(code.length, 8);
    assert.equal(normalizeReferralCode(code.toLowerCase()), code);
    assert.equal(normalizeReferralCode(` ${code} `), code);
});

test('malformed or look-alike codes are rejected', () => {
    for (const bad of [null, undefined, 42, '', 'ABC', 'ABCDEFGHI', 'ABCDEF0O', 'abcd efg', "ABCDEFG'; DROP TABLE users;--"]) {
        assert.equal(normalizeReferralCode(bad as any), null, String(bad));
    }
});

test('email aliases of one mailbox count as the same person', () => {
    assert.equal(canonicalEmail('Jane.Doe+zanmi@Gmail.com'), 'janedoe@gmail.com');
    assert.equal(canonicalEmail('janedoe@googlemail.com'), 'janedoe@gmail.com');
    assert.equal(canonicalEmail('a.b+x@example.com'), 'a.b@example.com'); // dots only ignored for Gmail
    assert.notEqual(canonicalEmail('a@example.com'), canonicalEmail('b@example.com'));
});

test('self-referral is caught by id, email alias and Stripe customer', () => {
    const base = { referrerId: 'u1', refereeId: 'u2', referrerEmail: 'a@x.com', refereeEmail: 'b@x.com' };
    assert.equal(selfReferralReason(base), null);
    assert.equal(selfReferralReason({ ...base, refereeId: 'u1' }), 'same_user');
    assert.equal(selfReferralReason({ ...base, refereeEmail: 'A+two@X.com' }), 'same_email');
    assert.equal(selfReferralReason({ ...base, referrerStripeCustomerId: 'cus_1', refereeStripeCustomerId: 'cus_1' }), 'same_stripe_customer');
});

test('only a payment that moved real money qualifies', () => {
    assert.equal(isQualifyingPayment(0), false);
    assert.equal(isQualifyingPayment(null), false);
    assert.equal(isQualifyingPayment(undefined), false);
    assert.equal(isQualifyingPayment(-5), false);
    assert.equal(isQualifyingPayment(999), true);
});

test('invite link points at /landing so the ref survives the root redirect', () => {
    assert.equal(referralLink('ABCD2345', 'https://zanmi.app/'), 'https://zanmi.app/landing?ref=ABCD2345');
});

// ── DB logic against a fake database and fake Stripe ─────────────────────────
type Row = Record<string, any>;
const db = {
    users: [] as Row[],
    referrals: [] as Row[],
};
const stripeCalls: any[] = [];
let stripeShouldFail = false;
const emails: any[] = [];

function resetDb() {
    db.users = [
        { id: 'ref1', email: 'referrer@example.com', name: 'Rae', referral_code: 'ABCD2345', stripe_customer_id: 'cus_ref' },
        { id: 'new1', email: 'newbie@example.com', name: 'Nia', referral_code: null, stripe_customer_id: 'cus_new' },
    ];
    db.referrals = [];
    stripeCalls.length = 0;
    emails.length = 0;
    stripeShouldFail = false;
}

function run(text: string, v: any[]): any {
    const t = text.replace(/\s+/g, ' ').trim();
    if (t.startsWith('SELECT referral_code FROM users')) {
        const u = db.users.find(x => x.id === v[0]); return u ? [{ referral_code: u.referral_code }] : [];
    }
    if (t.startsWith('SELECT id, email, stripe_customer_id FROM users WHERE referral_code')) {
        return db.users.filter(x => x.referral_code === v[0]);
    }
    if (t.startsWith('UPDATE users SET referral_code')) {
        const u = db.users.find(x => x.id === v[1] && !x.referral_code);
        if (!u) return [];
        u.referral_code = v[0]; return [{ referral_code: v[0] }];
    }
    if (t.startsWith('INSERT INTO referrals') && t.includes("'rejected'")) {
        if (!db.referrals.some(r => r.referee_id === v[1])) db.referrals.push({ id: 'r' + (db.referrals.length + 1), referrer_id: v[0], referee_id: v[1], code: v[2], status: 'rejected', reject_reason: v[3] });
        return [];
    }
    if (t.startsWith('INSERT INTO referrals')) {
        if (!db.referrals.some(r => r.referee_id === v[1])) db.referrals.push({ id: 'r' + (db.referrals.length + 1), referrer_id: v[0], referee_id: v[1], code: v[2], status: 'pending' });
        return [];
    }
    if (t.startsWith('SELECT r.id, r.referrer_id')) {
        const r = db.referrals.find(x => x.referee_id === v[0] && x.status === 'pending');
        if (!r) return [];
        const ru = db.users.find(u => u.id === r.referrer_id)!, eu = db.users.find(u => u.id === r.referee_id)!;
        return [{ id: r.id, referrer_id: r.referrer_id, referrer_email: ru.email, referrer_name: ru.name, referrer_customer: ru.stripe_customer_id, referee_email: eu.email, referee_customer: eu.stripe_customer_id }];
    }
    if (t.startsWith("UPDATE referrals SET status = 'rejected'")) {
        const r = db.referrals.find(x => x.id === v[1] && x.status === 'pending'); if (r) { r.status = 'rejected'; r.reject_reason = v[0]; } return [];
    }
    if (t.startsWith('SELECT pg_advisory_xact_lock')) return [];
    if (t.startsWith("SELECT count(*)::int AS n FROM referrals")) {
        return [{ n: db.referrals.filter(r => r.referrer_id === v[0] && r.status === 'rewarded').length }];
    }
    if (t.startsWith("UPDATE referrals SET status = 'capped'")) {
        const r = db.referrals.find(x => x.id === v[0] && x.status === 'pending'); if (r) r.status = 'capped'; return [];
    }
    if (t.startsWith("UPDATE referrals SET status = 'rewarded'")) {
        const r = db.referrals.find(x => x.id === v[2] && x.status === 'pending');
        if (!r) return [];
        r.status = 'rewarded'; r.reward_cents = v[0]; r.stripe_invoice_id = v[1]; return [{ id: r.id }];
    }
    if (t.startsWith('UPDATE referrals SET stripe_balance_txn_id')) {
        const r = db.referrals.find(x => x.id === v[1]); if (r) r.stripe_balance_txn_id = v[0]; return [];
    }
    if (t.startsWith("UPDATE referrals SET status = 'pending'")) {
        const r = db.referrals.find(x => x.id === v[0] && x.status === 'rewarded' && !x.stripe_balance_txn_id); if (r) r.status = 'pending'; return [];
    }
    if (t.startsWith('UPDATE users SET stripe_customer_id')) return [];
    throw new Error('Unexpected SQL in fake: ' + t.slice(0, 120));
}
function fakeSql(strings: any, ...vals: any[]): any {
    return Promise.resolve(run(strings.join('?'), vals));
}
(fakeSql as any).begin = async (fn: (tx: any) => Promise<any>) => fn(fakeSql);

mock.module(fileUrl('lib/db.ts'), { namedExports: { sql: fakeSql, updateTable: async () => {} } });
mock.module(fileUrl('lib/stripe.ts'), { namedExports: { stripe: {
    customers: {
        list: async () => ({ data: [] }),
        create: async () => ({ id: 'cus_created' }),
        createBalanceTransaction: async (cus: string, params: any, opts: any) => {
            if (stripeShouldFail) throw new Error('stripe down');
            stripeCalls.push({ cus, params, opts }); return { id: 'cbtxn_1' };
        },
    },
} } });
mock.module(fileUrl('lib/email.ts'), { namedExports: { sendEmail: async (m: any) => { emails.push(m); } } });

const referrals = import('../referrals');

test('a new sign-up through a valid code is recorded as pending', async () => {
    const m = await referrals; resetDb();
    await m.attachReferralToNewUser('new1', 'newbie@example.com', 'abcd2345');
    assert.equal(db.referrals.length, 1);
    assert.deepEqual([db.referrals[0].referrer_id, db.referrals[0].referee_id, db.referrals[0].status], ['ref1', 'new1', 'pending']);
});

test('unknown or malformed codes record nothing and never throw', async () => {
    const m = await referrals; resetDb();
    await m.attachReferralToNewUser('new1', 'newbie@example.com', 'ZZZZ9999');
    await m.attachReferralToNewUser('new1', 'newbie@example.com', "x'; drop");
    assert.equal(db.referrals.length, 0);
});

test('signing up with your own code (or an alias of your own email) is rejected, not rewarded', async () => {
    const m = await referrals; resetDb();
    await m.attachReferralToNewUser('ref1', 'referrer@example.com', 'ABCD2345');
    assert.equal(db.referrals.length, 0);
    await m.attachReferralToNewUser('new1', 'Referrer+alt@Example.com', 'ABCD2345');
    assert.equal(db.referrals[0].status, 'rejected');
    assert.equal(db.referrals[0].reject_reason, 'same_email');
    const out = await m.rewardReferrerForPayment('new1', { id: 'in_1', amount_paid: 999 });
    assert.deepEqual(out, { rewarded: false, reason: 'no_pending_referral' });
    assert.equal(stripeCalls.length, 0);
});

test('no reward on a $0 invoice, reward on the first paid invoice, never twice', async () => {
    const m = await referrals; resetDb();
    await m.attachReferralToNewUser('new1', 'newbie@example.com', 'ABCD2345');

    assert.deepEqual(await m.rewardReferrerForPayment('new1', { id: 'in_0', amount_paid: 0 }), { rewarded: false, reason: 'not_qualifying' });
    assert.equal(stripeCalls.length, 0);
    assert.equal(db.referrals[0].status, 'pending');

    const first = await m.rewardReferrerForPayment('new1', { id: 'in_1', amount_paid: 999 });
    assert.equal(first.rewarded, true);
    assert.equal(stripeCalls.length, 1);
    assert.equal(stripeCalls[0].cus, 'cus_ref');
    assert.equal(stripeCalls[0].params.amount, -999); // negative = credit
    assert.equal(stripeCalls[0].params.currency, 'usd');
    assert.equal(stripeCalls[0].opts.idempotencyKey, 'referral-reward-' + db.referrals[0].id);
    assert.equal(db.referrals[0].status, 'rewarded');
    assert.equal(db.referrals[0].stripe_balance_txn_id, 'cbtxn_1');
    assert.equal(emails.length, 1);
    assert.equal(emails[0].to, 'referrer@example.com');

    const again = await m.rewardReferrerForPayment('new1', { id: 'in_2', amount_paid: 999 });
    assert.deepEqual(again, { rewarded: false, reason: 'no_pending_referral' });
    assert.equal(stripeCalls.length, 1);
});

test('the per-user cap stops further rewards', async () => {
    const m = await referrals; resetDb();
    for (let i = 0; i < REFERRAL_MAX_REWARDS; i++) {
        db.referrals.push({ id: 'old' + i, referrer_id: 'ref1', referee_id: 'old-user-' + i, status: 'rewarded' });
    }
    await m.attachReferralToNewUser('new1', 'newbie@example.com', 'ABCD2345');
    const out = await m.rewardReferrerForPayment('new1', { id: 'in_1', amount_paid: 999 });
    assert.deepEqual(out, { rewarded: false, reason: 'capped' });
    assert.equal(stripeCalls.length, 0);
    assert.equal(db.referrals.find(r => r.referee_id === 'new1')!.status, 'capped');
});

test('a Stripe failure puts the referral back to pending so the next paid invoice retries', async () => {
    const m = await referrals; resetDb();
    await m.attachReferralToNewUser('new1', 'newbie@example.com', 'ABCD2345');
    stripeShouldFail = true;
    const out = await m.rewardReferrerForPayment('new1', { id: 'in_1', amount_paid: 999 });
    assert.deepEqual(out, { rewarded: false, reason: 'stripe_error' });
    assert.equal(db.referrals[0].status, 'pending');
    stripeShouldFail = false;
    const retry = await m.rewardReferrerForPayment('new1', { id: 'in_2', amount_paid: 999 });
    assert.equal(retry.rewarded, true);
    assert.equal(stripeCalls.length, 1);
});

test('the same Stripe customer on both sides is rejected at reward time', async () => {
    const m = await referrals; resetDb();
    db.users[1].stripe_customer_id = 'cus_ref';
    await m.attachReferralToNewUser('new1', 'newbie@example.com', 'ABCD2345');
    const out = await m.rewardReferrerForPayment('new1', { id: 'in_1', amount_paid: 999 });
    assert.deepEqual(out, { rewarded: false, reason: 'self_referral' });
    assert.equal(db.referrals[0].status, 'rejected');
    assert.equal(stripeCalls.length, 0);
});

test('getOrCreateReferralCode keeps the first code it made', async () => {
    const m = await referrals; resetDb();
    const a = await m.getOrCreateReferralCode('new1');
    const b = await m.getOrCreateReferralCode('new1');
    assert.equal(a, b);
    assert.equal(normalizeReferralCode(a), a);
    assert.equal(await m.getOrCreateReferralCode('ref1'), 'ABCD2345');
});

// ── wiring (source checks, same style as the other contract tests) ───────────
test('webhook rewards only from invoice.payment_succeeded, after the grant', () => {
    const src = read('app/api/stripe/webhook/route.ts');
    const caseStart = src.indexOf("case 'invoice.payment_succeeded'");
    const caseEnd = src.indexOf("case 'invoice.payment_failed'");
    const block = src.slice(caseStart, caseEnd);
    assert.ok(block.includes('rewardReferrerForPayment(userId, { id: invoice.id, amount_paid: invoice.amount_paid })'));
    assert.ok(block.indexOf('applyGrant') < block.indexOf('rewardReferrerForPayment'));
    assert.equal(src.split('rewardReferrerForPayment(').length - 1, 1);
});

test('referred friends pay full price: checkout gives no referral discount and has no referral coupon', () => {
    const src = read('app/api/stripe/checkout/route.ts');
    assert.ok(!src.includes('ZANMI_REFERRAL_FRIEND'));
    assert.ok(!src.includes('REFERRAL_FRIEND_COUPON_ID'));
    assert.ok(!src.includes('getReferralForCheckoutDiscount'));
    assert.ok(!src.includes('sessionPayload.metadata.referralId'));
    assert.ok(!src.includes("from '@/lib/referrals'"));
    const rules = read('lib/referral-rules.ts');
    assert.ok(!rules.includes('REFERRAL_FRIEND_COUPON_ID'));
    const refs = read('lib/referrals.ts');
    assert.ok(!refs.includes('getReferralForCheckoutDiscount'));
});

test('the referrer reward is a Stripe balance credit, described to users as one free month', () => {
    const refs = read('lib/referrals.ts');
    assert.ok(refs.includes('amount: -REFERRAL_REWARD_CENTS'));
    assert.ok(refs.includes('createBalanceTransaction'));
    assert.ok(refs.includes("description: 'Zanmi referral reward: one free month of Zanmi+'"));
    assert.ok(refs.includes("subject: 'You earned a free month of Zanmi+'"));
    assert.ok(refs.includes('you earned one free month'));
    assert.ok(!/we added a \$9\.99 credit/i.test(refs));
    const card = read('components/settings/ReferralCard.tsx');
    assert.ok(/free month/i.test(card));
    assert.ok(!/9\.99/.test(card) && !/you each get/i.test(card));
    const settings = read('components/settings/SettingsView.tsx');
    assert.ok(settings.includes('Invite a friend: earn a free month of Zanmi+'));
    assert.ok(!settings.includes('both sides get $9.99 off'));
});

test('both signup paths read the ref cookie and attach only for new accounts', () => {
    const email = read('app/api/auth/email-flow/route.ts');
    assert.ok(email.includes("cookieStore.get('zanmi_ref')") && email.includes('attachReferralToNewUser(userId, normalizedEmail, referralCode)'));
    const auth = read('auth.ts');
    const newUserBranch = auth.slice(auth.indexOf('if (existing.length === 0) {'), auth.indexOf('} else {\n                    id = existing[0].id;'));
    assert.ok(newUserBranch.includes('attachReferralToNewUser(id, email, referralCode)'));
    assert.equal(auth.split('attachReferralToNewUser(').length - 1, 1);
});

test('migration is additive only', () => {
    const sqlText = readFileSync(path.resolve(SRC, '../../../supabase/migrations/20261124_referrals.sql'), 'utf8')
        .split('\n').filter(l => !l.trim().startsWith('--')).join('\n');
    assert.ok(!/\bDROP\s+(TABLE|COLUMN)\b/i.test(sqlText));
    assert.ok(!/\bDELETE\s+FROM\b/i.test(sqlText) && !/\bTRUNCATE\b/i.test(sqlText));
    assert.ok(!/\bALTER\s+COLUMN\b/i.test(sqlText) && !/\bRENAME\b/i.test(sqlText));
    assert.ok(sqlText.includes('ADD COLUMN IF NOT EXISTS referral_code'));
});

test('user-facing referral copy never says face swap', () => {
    for (const f of ['components/settings/ReferralCard.tsx', 'lib/referrals.ts', 'lib/referral-rules.ts', 'actions/referrals.ts']) {
        assert.ok(!/face[\s-]?swap/i.test(read(f)), f);
    }
});
