/**
 * Multi-companion phase 2: every write to a companion-scoped table carries partner_id,
 * resolved by lib/active-companion.ts. Real-Postgres cases need 127.0.0.1:55432 (MC_TEST_PG); skipped otherwise.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import postgres from 'postgres';
import { resolveCompanionIdForWrite, withCompanionId } from '../active-companion';

// ── fake db (tagged template) ───────────────────────────────────────────────
function fakeDb(handler: (q: string, values: any[]) => any[] | Promise<any[]>) {
    const calls: { q: string; values: any[] }[] = [];
    const db = (strings: TemplateStringsArray, ...values: any[]) => {
        const q = strings.join('?');
        calls.push({ q, values });
        return Promise.resolve().then(() => handler(q, values));
    };
    return { db, calls };
}

test('active-companion: no user → null, no query', async () => {
    const { db, calls } = fakeDb(() => [{ partner_id: 'x' }]);
    assert.equal(await resolveCompanionIdForWrite(null, db), null);
    assert.equal(await resolveCompanionIdForWrite(undefined, db), null);
    assert.equal(calls.length, 0);
});

test('active-companion: returns the resolved id as a string', async () => {
    const { db, calls } = fakeDb(() => [{ partner_id: 'p-1' }]);
    assert.equal(await resolveCompanionIdForWrite('u-1', db), 'p-1');
    assert.equal(calls.length, 1);
    assert.match(calls[0].q, /active_partner_id/);
    assert.match(calls[0].q, /archived_at IS NULL/);
    assert.ok(calls[0].values.every((v) => v === 'u-1'), 'only the user id is sent');
});

test('active-companion: never throws; DB error → null (row written as before)', async () => {
    const { db } = fakeDb(() => { throw Object.assign(new Error('boom'), { code: '57014' }); });
    const warn = console.warn; console.warn = () => {};
    try { assert.equal(await resolveCompanionIdForWrite('u-1', db), null); } finally { console.warn = warn; }
});

test('active-companion: un-migrated DB (42703) falls back to today\'s pick', async () => {
    const { db, calls } = fakeDb((q) => {
        if (q.includes('active_partner_id')) throw Object.assign(new Error('no column'), { code: '42703' });
        return [{ id: 'legacy-p' }];
    });
    assert.equal(await resolveCompanionIdForWrite('u-1', db), 'legacy-p');
    assert.match(calls[1].q, /FROM partners WHERE user_id = \? LIMIT 1/);
});

test('active-companion: withCompanionId adds partner_id, never overwrites, omits when unknown', async () => {
    const hit = fakeDb(() => [{ partner_id: 'p-9' }]).db;
    const miss = fakeDb(() => [{ partner_id: null }]).db;
    assert.deepEqual(await withCompanionId('u', { user_id: 'u', phase_id: 1 }, hit), { user_id: 'u', phase_id: 1, partner_id: 'p-9' });
    assert.deepEqual(await withCompanionId('u', { user_id: 'u', partner_id: 'keep' }, hit), { user_id: 'u', partner_id: 'keep' });
    // relationship_state upsert must not get partner_id = NULL (would wipe an existing value on conflict)
    assert.deepEqual(await withCompanionId('u', { user_id: 'u' }, miss), { user_id: 'u' });
});

// ── real Postgres ───────────────────────────────────────────────────────────
const ADMIN_URL = process.env.MC_TEST_PG || 'postgres://postgres@127.0.0.1:55432/postgres';
const DB = `mc_writes_test_${process.pid}`;
const dbUrl = (() => { const u = new URL(ADMIN_URL); u.pathname = '/' + DB; return u.toString(); })();
let admin: ReturnType<typeof postgres> | undefined;
let db: ReturnType<typeof postgres> | undefined;

const U1 = 'aaaaaaaa-0000-4000-8000-000000000001', U2 = 'aaaaaaaa-0000-4000-8000-000000000002';
const U3 = 'aaaaaaaa-0000-4000-8000-000000000003', U4 = 'aaaaaaaa-0000-4000-8000-000000000004';
const U5 = 'aaaaaaaa-0000-4000-8000-000000000005';
const P1 = 'bbbbbbbb-0000-4000-8000-000000000001', P2A = 'bbbbbbbb-0000-4000-8000-00000000002a';
const P2B = 'bbbbbbbb-0000-4000-8000-00000000002b', P4 = 'bbbbbbbb-0000-4000-8000-000000000004';
const P5OLD = 'bbbbbbbb-0000-4000-8000-0000000005a0', P5NEW = 'bbbbbbbb-0000-4000-8000-0000000005b0';

before(async () => {
    try {
        admin = postgres(ADMIN_URL, { max: 1, connect_timeout: 2, onnotice: () => {} });
        await admin`SELECT 1`;
        await admin.unsafe(`DROP DATABASE IF EXISTS ${DB}`);
        await admin.unsafe(`CREATE DATABASE ${DB}`);
        db = postgres(dbUrl, { max: 1, onnotice: () => {} });
        await db.unsafe(`
            CREATE TABLE users (id uuid PRIMARY KEY, email text);
            CREATE TABLE partners (id uuid PRIMARY KEY, user_id uuid REFERENCES users(id), name text, archived_at timestamptz);
            ALTER TABLE users ADD COLUMN active_partner_id uuid REFERENCES partners(id) ON DELETE SET NULL;
            CREATE TABLE memoirs (id bigserial PRIMARY KEY, user_id uuid, title text, content text, partner_id uuid REFERENCES partners(id));
            CREATE TABLE relationship_state (user_id uuid PRIMARY KEY, phase_id int, partner_id uuid REFERENCES partners(id));
            INSERT INTO users (id) VALUES ('${U1}'), ('${U2}'), ('${U3}'), ('${U4}'), ('${U5}');
            INSERT INTO partners (id, user_id, name) VALUES ('${P1}', '${U1}', 'one'), ('${P2A}', '${U2}', 'a'),
                ('${P2B}', '${U2}', 'b'), ('${P4}', '${U4}', 'four'), ('${P5OLD}', '${U5}', 'old'), ('${P5NEW}', '${U5}', 'new');
            UPDATE users SET active_partner_id = '${P2B}' WHERE id = '${U2}';      -- pointer wins over app order
            UPDATE users SET active_partner_id = '${P2A}' WHERE id = '${U4}';      -- someone else's companion: ignored
            UPDATE partners SET archived_at = now() WHERE id = '${P5OLD}';         -- archived: skipped by fallback
        `);
    } catch {
        await db?.end({ timeout: 0 }).catch(() => {}); db = undefined;
        await admin?.end({ timeout: 0 }).catch(() => {}); admin = undefined;
    }
});

after(async () => {
    await db?.end({ timeout: 0 }).catch(() => {});
    if (admin) { await admin.unsafe(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`).catch(() => {}); await admin.end({ timeout: 0 }); }
});

test('active-companion (Postgres): pointer, fallback, ownership check, archived, none', async (t) => {
    if (!db) return t.skip('no local Postgres');
    const q = db as any;
    assert.equal(await resolveCompanionIdForWrite(U1, q), P1, 'single companion, no pointer → that companion');
    assert.equal(await resolveCompanionIdForWrite(U2, q), P2B, 'pointer is used');
    assert.equal(await resolveCompanionIdForWrite(U3, q), null, 'no companion → NULL (as today)');
    assert.equal(await resolveCompanionIdForWrite(U4, q), P4, 'pointer to another user\'s companion is ignored');
    assert.equal(await resolveCompanionIdForWrite(U5, q), P5NEW, 'archived companions are skipped');
});

test('active-companion (Postgres): key write paths store partner_id', async (t) => {
    if (!db) return t.skip('no local Postgres');
    const q = db as any;
    // memoir.ts pattern
    await db`INSERT INTO memoirs (user_id, title, content, partner_id)
             VALUES (${U1}, 't', 'c', ${await resolveCompanionIdForWrite(U1, q)})`;
    const [m] = await db`SELECT partner_id::text p FROM memoirs WHERE user_id = ${U1}`;
    assert.equal(m.p, P1);
    // relationship.ts upsert pattern (upsertTable with withCompanionId), then a re-upsert for a user with no companion
    const payload = await withCompanionId(U2, { user_id: U2, phase_id: 1 }, q);
    const cols = Object.keys(payload);
    await db.unsafe(`INSERT INTO relationship_state (${cols.join(', ')}) VALUES (${cols.map((_, i) => '$' + (i + 1)).join(', ')})
                     ON CONFLICT (user_id) DO UPDATE SET ${cols.filter((c) => c !== 'user_id').map((c) => `${c} = EXCLUDED.${c}`).join(', ')}`,
                     Object.values(payload) as any[]);
    const [r] = await db`SELECT partner_id::text p FROM relationship_state WHERE user_id = ${U2}`;
    assert.equal(r.p, P2B);
});

// ── guard: every INSERT into a companion-scoped table names partner_id ──────
const SCOPED = ['discovery', 'media', 'media_jobs', 'relationship_state', 'memoirs', 'messages', 'partner_lore',
    'partner_milestones', 'wish_items', 'conversation_contexts'];
// The user's own selfie/avatar photos are shared across companions (Ari, Nov 19): no partner_id on purpose.
const SHARED_MEDIA = [/selfies\/user_\$\{userId\}_canonical_/, /selfies\/user_\$\{userId\}_synthetic_/, /avatars\/user_\$\{user\.id\}_/];

function walk(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (name === '__tests__' || name === 'node_modules') continue;
        if (statSync(p).isDirectory()) walk(p, out);
        else if (/\.(ts|tsx)$/.test(name)) out.push(p);
    }
    return out;
}

test('active-companion: every INSERT/upsert into a companion-scoped table sets partner_id', () => {
    const src = resolve(process.cwd(), 'src');
    const missing: string[] = [];
    const re = new RegExp(`INSERT\\s+INTO\\s+"?(${SCOPED.join('|')})"?\\b([\\s\\S]{0,400}?)(VALUES|RETURNING|SELECT|\\$\\{sql\\()`, 'gi');
    for (const file of walk(src)) {
        const text = readFileSync(file, 'utf8');
        for (const m of text.matchAll(re)) {
            const head = m[0] + text.slice(m.index! + m[0].length, m.index! + m[0].length + 200);
            if (/partner_id/.test(head)) continue;
            const before = text.slice(Math.max(0, m.index! - 300), m.index!);
            if (m[1].toLowerCase() === 'media' && SHARED_MEDIA.some((r) => r.test(before))) continue;
            missing.push(`${relative(src, file)}:${text.slice(0, m.index!).split('\n').length} (${m[1]})`);
        }
        for (const m of text.matchAll(new RegExp(`upsertTable\\(\\s*'(${SCOPED.join('|')})'[^)]*\\)`, 'g'))) {
            const call = text.slice(m.index!, m.index! + 200);
            if (!/withCompanionId|partner_id/.test(call)) missing.push(`${relative(src, file)} upsertTable(${m[1]})`);
        }
    }
    assert.deepEqual(missing, [], 'writes without partner_id:\n' + missing.join('\n'));
});
