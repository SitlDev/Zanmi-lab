/**
 * Multi-companion backfill-on-deploy (scripts/mc-backfill.ts) against a real local Postgres.
 * Needs Postgres on 127.0.0.1:55432 (override with MC_TEST_PG, a URL to an admin database);
 * skipped when none is reachable. Schema mirrors production: uuid ids, and partner_letters /
 * calls / letters do NOT exist.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import postgres from 'postgres';
import { runBackfill, main, ADVISORY_LOCK_KEY, BACKFILL_NAME } from '../../../../../scripts/mc-backfill';

const ADMIN_URL = process.env.MC_TEST_PG || 'postgres://postgres@127.0.0.1:55432/postgres';
const DB = `mc_bf_test_${process.pid}`;
const dbUrl = (() => { const u = new URL(ADMIN_URL); u.pathname = '/' + DB; return u.toString(); })();
const root = resolve(process.cwd(), '../..');
const MIGRATION = readFileSync(resolve(root, 'supabase/migrations/20261120_multi_companion_schema.sql'), 'utf8');

let available = false;
let admin: ReturnType<typeof postgres> | undefined;
const open = () => postgres(dbUrl, { max: 1, onnotice: () => {}, connect_timeout: 5 });
const quiet = () => {};

const SCHEMA = `
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text);
CREATE TABLE partners (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES users(id) ON DELETE CASCADE, name text);
CREATE TABLE messages (id bigserial PRIMARY KEY, user_id uuid REFERENCES users(id) ON DELETE CASCADE,
                       partner_id uuid REFERENCES partners(id) ON DELETE CASCADE, content text);
CREATE TABLE conversation_contexts (id bigserial PRIMARY KEY, user_id uuid, partner_id uuid REFERENCES partners(id), type text);
CREATE TABLE media (id bigserial PRIMARY KEY, user_id uuid REFERENCES users(id) ON DELETE CASCADE, url text);
CREATE TABLE media_jobs (id bigserial PRIMARY KEY, user_id uuid, status text);
CREATE TABLE discovery (id bigserial PRIMARY KEY, user_id uuid, fact text);
CREATE TABLE partner_lore (id bigserial PRIMARY KEY, user_id uuid, entry text);
CREATE TABLE partner_milestones (id bigserial PRIMARY KEY, user_id uuid, title text);
CREATE TABLE memoirs (id bigserial PRIMARY KEY, user_id uuid, body text);
CREATE TABLE wish_items (id bigserial PRIMARY KEY, user_id uuid, item text);
CREATE TABLE relationship_state (user_id uuid PRIMARY KEY, level int);
CREATE TABLE user_uploaded_images (id bigserial PRIMARY KEY, user_id uuid, url text);
`;

const U1 = 'aaaaaaaa-0000-4000-8000-000000000001', U2 = 'aaaaaaaa-0000-4000-8000-000000000002';
const U3 = 'aaaaaaaa-0000-4000-8000-000000000003', U4 = 'aaaaaaaa-0000-4000-8000-000000000004';
const KJ = 'bbbbbbbb-0000-4000-8000-00000000000a', U2A = 'bbbbbbbb-0000-4000-8000-00000000000b';
const U2B = 'bbbbbbbb-0000-4000-8000-00000000000c', LEO = 'bbbbbbbb-0000-4000-8000-00000000000d';

const FIXTURES = `
INSERT INTO users (id, email) VALUES ('${U1}','a@x'),('${U2}','b@x'),('${U3}','c@x'),('${U4}','d@x');
INSERT INTO partners (id, user_id, name) VALUES ('${KJ}','${U1}','KJ'),('${U2A}','${U2}','A'),('${U2B}','${U2}','B'),('${LEO}','${U4}','Leo');
-- make U2B the lowest ctid for U2 (what the app shows today)
UPDATE partners SET name = name WHERE id = '${U2A}';
INSERT INTO messages (user_id, partner_id, content)
  SELECT '${U1}', CASE WHEN g % 3 = 0 THEN '${KJ}'::uuid END, 'm' || g FROM generate_series(1, 6000) g;
INSERT INTO messages (user_id, partner_id, content) VALUES ('${U2}', '${U2A}', 'tied to A'), ('${U2}', NULL, 'unlinked');
INSERT INTO messages (user_id, content) SELECT '${U3}', 'orphan' FROM generate_series(1, 5);
INSERT INTO messages (user_id, content) SELECT '${U4}', 'leo' || g FROM generate_series(1, 50) g;
INSERT INTO conversation_contexts (user_id, type) VALUES ('${U1}','meta'),('${U4}','meta');
INSERT INTO media (user_id, url) SELECT '${U1}', 'u' || g FROM generate_series(1, 301) g;
INSERT INTO media (user_id, url) VALUES ('${U3}', 'orphan');
INSERT INTO media_jobs (user_id, status) SELECT '${U1}', 'done' FROM generate_series(1, 20);
INSERT INTO discovery (user_id, fact) SELECT '${U1}', 'f' || g FROM generate_series(1, 250) g;
INSERT INTO partner_lore (user_id, entry) SELECT '${U1}', 'l' || g FROM generate_series(1, 40) g;
INSERT INTO partner_milestones (user_id, title) VALUES ('${U1}', 'first');
INSERT INTO memoirs (user_id, body) VALUES ('${U1}', 'memoir');
INSERT INTO wish_items (user_id, item) VALUES ('${U1}', 'wish');
INSERT INTO relationship_state (user_id, level) VALUES ('${U1}', 3), ('${U4}', 1);
INSERT INTO user_uploaded_images (user_id, url) VALUES ('${U1}', 'selfie');
`;

const COUNTS = `
SELECT t, u, n FROM (
  SELECT 'messages' t, user_id::text u, count(*) n FROM messages GROUP BY 2 UNION ALL
  SELECT 'media', user_id::text, count(*) FROM media GROUP BY 2 UNION ALL
  SELECT 'discovery', user_id::text, count(*) FROM discovery GROUP BY 2 UNION ALL
  SELECT 'partners', user_id::text, count(*) FROM partners GROUP BY 2 UNION ALL
  SELECT 'user_uploaded_images', user_id::text, count(*) FROM user_uploaded_images GROUP BY 2) s
ORDER BY 1, 2`;

before(async () => {
    try {
        admin = postgres(ADMIN_URL, { max: 1, connect_timeout: 2, onnotice: () => {} });
        await admin`SELECT 1`;
        await admin.unsafe(`DROP DATABASE IF EXISTS ${DB}`);
        await admin.unsafe(`CREATE DATABASE ${DB}`);
        const sql = open();
        await sql.unsafe(SCHEMA);
        await sql.unsafe(FIXTURES);
        await sql.end();
        available = true;
    } catch {
        available = false;
        await admin?.end({ timeout: 0 }).catch(() => {});
        admin = undefined;
    }
});

after(async () => {
    if (!admin) return;
    await admin.unsafe(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`).catch(() => {});
    await admin.end({ timeout: 0 });
});

test('mc-backfill: skips cleanly before the schema migration has run', async (t) => {
    if (!available) return t.skip('no local Postgres');
    const sql = open();
    try {
        const r = await runBackfill(sql as any, { log: quiet });
        assert.equal(r.status, 'not_ready');
    } finally { await sql.end(); }
    // apply the real deploy migration (same as the runner: one transaction)
    const m = open();
    await m.begin((tx) => tx.unsafe(MIGRATION));
    await m.end();
});

let firstRun: any;
let before1: any[];
test('mc-backfill: first run fills everything, checks are clean, row counts unchanged', async (t) => {
    if (!available) return t.skip('no local Postgres');
    const sql = open();
    try {
        before1 = await sql.unsafe(COUNTS);
        const lines: string[] = [];
        firstRun = await runBackfill(sql as any, { batchSize: 500, log: (m) => lines.push(m), pauseMs: 0 });
        assert.equal(firstRun.status, 'done', lines.join('\n'));
        assert.equal(firstRun.usersPointerSet, 3);
        assert.equal(firstRun.usersWithActivePartner, 3);
        assert.equal(firstRun.multiCompanionAccounts, 1);
        assert.deepEqual(firstRun.skippedTables.sort(), ['calls', 'letters', 'partner_letters']);
        assert.equal(firstRun.filled.messages, 4000 + 1 + 50); // unlinked KJ rows + U2's unlinked + Leo
        assert.equal(firstRun.filled.media, 301);
        assert.equal(firstRun.filled.discovery, 250);
        assert.equal(firstRun.filled.conversation_contexts, 2);
        assert.equal(firstRun.filled.relationship_state, 2);
        for (const [k, n] of Object.entries(firstRun.problems)) assert.equal(n, 0, k);
        assert.ok(lines.some((l) => l.startsWith('checks: problem_unfilled=0')));
        assert.ok(!lines.join('\n').match(/@x|KJ|Leo/), 'no personal data in logs');

        const [u2] = await sql.unsafe(`SELECT active_partner_id::text a FROM users WHERE id = '${U2}'`);
        assert.equal(u2.a, U2B, 'pointer = the companion the app shows today (lowest ctid)');
        const [kept] = await sql.unsafe(`SELECT count(*)::int n FROM messages WHERE user_id = '${U2}' AND partner_id = '${U2A}'`);
        assert.equal(kept.n, 1, 'an existing partner_id is never changed');
        const [kj] = await sql.unsafe(`SELECT count(*) FILTER (WHERE partner_id = '${KJ}')::int k, count(*)::int n FROM messages WHERE user_id = '${U1}'`);
        assert.equal(kj.k, kj.n);
        const [orph] = await sql.unsafe(`SELECT count(*)::int n FROM messages WHERE user_id = '${U3}' AND partner_id IS NULL`);
        assert.equal(orph.n, 5, 'users without a companion stay NULL');
        const [img] = await sql.unsafe(`SELECT count(*)::int n FROM information_schema.columns
                                        WHERE table_name = 'user_uploaded_images' AND column_name = 'partner_id'`);
        assert.equal(img.n, 0, 'shared per-user data is not scoped');
        const idx = await sql.unsafe(`SELECT i.relname, x.indisvalid FROM pg_index x JOIN pg_class i ON i.oid = x.indexrelid
                                      WHERE i.relname LIKE 'idx\\_%\\_user\\_partner' ESCAPE '\\' OR i.relname = 'idx_partners_user_active'`);
        assert.equal(idx.length, 11);
        assert.ok(idx.every((r) => r.indisvalid));
        const [nv] = await sql.unsafe(`SELECT count(*)::int n FROM pg_constraint WHERE conname LIKE '%\\_mc\\_%' ESCAPE '\\' AND NOT convalidated`);
        assert.equal(nv.n, 0);
        assert.deepEqual(await sql.unsafe(COUNTS), before1, 'per-user row counts identical');
        const [mark] = await sql.unsafe(`SELECT stats FROM mc_backfill_runs WHERE name = $1`, [BACKFILL_NAME]);
        assert.ok(mark, 'marked complete');
    } finally { await sql.end(); }
});

test('mc-backfill: second run is skipped (run-once); forced re-run changes 0 rows', async (t) => {
    if (!available) return t.skip('no local Postgres');
    const sql = open();
    try {
        const again = await runBackfill(sql as any, { log: quiet });
        assert.equal(again.status, 'already_done');
        const forced = await runBackfill(sql as any, { force: true, log: quiet, pauseMs: 0 });
        assert.equal(forced.status, 'done');
        assert.equal(forced.usersPointerSet, 0);
        assert.ok(Object.values(forced.filled!).every((n) => n === 0), JSON.stringify(forced.filled));
        assert.deepEqual(await sql.unsafe(COUNTS), before1);
    } finally { await sql.end(); }
});

test('mc-backfill: rows written later are picked up by a re-run (NULLs only)', async (t) => {
    if (!available) return t.skip('no local Postgres');
    const sql = open();
    try {
        await sql.unsafe(`INSERT INTO messages (user_id, content) VALUES ('${U4}', 'new'), ('${U4}', 'new2')`);
        const r = await runBackfill(sql as any, { force: true, log: quiet, pauseMs: 0 });
        assert.equal(r.filled!.messages, 2);
        const [n] = await sql.unsafe(`SELECT count(*)::int n FROM messages WHERE user_id = '${U4}' AND partner_id = '${LEO}'`);
        assert.equal(n.n, 52);
    } finally { await sql.end(); }
});

test('mc-backfill: only one runner at a time (advisory lock)', async (t) => {
    if (!available) return t.skip('no local Postgres');
    const holder = open();
    const sql = open();
    try {
        await holder.unsafe(`SELECT pg_advisory_lock($1)`, [ADVISORY_LOCK_KEY]);
        const r = await runBackfill(sql as any, { force: true, log: quiet });
        assert.equal(r.status, 'locked');
        await holder.unsafe(`SELECT pg_advisory_unlock($1)`, [ADVISORY_LOCK_KEY]);
        // A is mid-run (blocked on a busy table) while B starts: B must skip, A must finish.
        await sql.unsafe(`INSERT INTO messages (user_id, content) VALUES ('${U4}', 'during')`);
        await holder.unsafe(`BEGIN`);
        await holder.unsafe(`LOCK TABLE messages IN EXCLUSIVE MODE`);
        const other = open();
        const runA = runBackfill(sql as any, { force: true, log: quiet, pauseMs: 0 });
        await new Promise((r) => setTimeout(r, 300));
        const b = await runBackfill(other as any, { force: true, log: quiet });
        await holder.unsafe(`COMMIT`);
        const a = await runA;
        await other.end();
        assert.equal(b.status, 'locked');
        assert.equal(a.status, 'done');
    } finally { await holder.end(); await sql.end(); }
});

test('mc-backfill: a busy table makes a batch wait at most lock_timeout, then retry', async (t) => {
    if (!available) return t.skip('no local Postgres');
    const holder = open();
    const sql = open();
    try {
        await sql.unsafe(`INSERT INTO messages (user_id, content) VALUES ('${U4}', 'late')`);
        await holder.unsafe(`BEGIN`);
        await holder.unsafe(`LOCK TABLE messages IN EXCLUSIVE MODE`);
        setTimeout(() => { holder.unsafe(`COMMIT`).catch(() => {}); }, 1500);
        const r = await runBackfill(sql as any, { force: true, log: quiet, pauseMs: 0, lockTimeout: '300ms' });
        assert.equal(r.status, 'done');
        assert.ok(r.lockRetries! >= 1, 'retried after lock timeout');
        assert.equal(r.filled!.messages, 1);
    } finally { await holder.end(); await sql.end(); }
});

test('mc-backfill: main() never fails the deploy (bad URL, no URL, disabled, time budget)', async (t) => {
    const lines: string[] = [];
    const log = (m: string) => lines.push(m);
    assert.equal(await main({ DATABASE_URL: 'postgres://nobody:secret-pw@127.0.0.1:1/none' }, log), 0);
    assert.match(lines.at(-1)!, /^error .*app keeps serving$/);
    assert.ok(!lines.join('\n').includes('secret-pw'), 'never logs the password');
    assert.equal(await main({}, log), 0);
    assert.match(lines.at(-1)!, /DATABASE_URL not set/);
    assert.equal(await main({ MC_BACKFILL_DISABLED: '1', DATABASE_URL: dbUrl }, log), 0);
    assert.match(lines.at(-1)!, /disabled/);
    if (!available) return;
    // A busy table keeps the run waiting (lock_timeout 5s) past a 300 ms budget: main() stops and returns 0.
    const holder = open();
    try {
        await holder.unsafe(`INSERT INTO messages (user_id, content) VALUES ('${U4}', 'budget')`);
        await holder.unsafe(`BEGIN`);
        await holder.unsafe(`LOCK TABLE messages IN EXCLUSIVE MODE`);
        const t0 = Date.now();
        assert.equal(await main({ DATABASE_URL: dbUrl, MC_BACKFILL_FORCE: '1', MC_BACKFILL_BUDGET_MS: '300' }, log), 0);
        assert.ok(Date.now() - t0 < 3000, 'returned at the budget, not after the lock wait');
        assert.ok(lines.some((l) => /time budget of 300 ms reached/.test(l)), lines.join('\n'));
        await holder.unsafe(`COMMIT`);
    } finally { await holder.end(); }
    lines.length = 0;
    assert.equal(await main({ DATABASE_URL: dbUrl }, log), 0);
    assert.ok(lines.some((l) => /already completed/.test(l)), lines.join('\n'));
});
