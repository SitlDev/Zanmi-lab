/**
 * Multi-companion phase 3: reads of companion-scoped tables are limited to the active companion
 * (lib/active-companion.ts). Real-Postgres cases need 127.0.0.1:55432 (MC_TEST_PG); skipped otherwise.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import postgres from 'postgres';
import { activePartnerIdSql, activePartnerIdForColumn, companionScope, resolveActivePartnerId } from '../active-companion';

// ── guard: every statement on a companion-scoped table is scoped, by-id, or marked user-wide ─────────
const SCOPED = ['discovery', 'media', 'media_jobs', 'relationship_state', 'memoirs', 'messages', 'partner_lore',
    'partner_milestones', 'wish_items', 'conversation_contexts'];
// Whole files that stay user-wide: the admin console works on accounts, not on one companion.
const USER_WIDE_FILES = ['actions/admin.ts'];

function walk(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (name === '__tests__' || name === 'node_modules') continue;
        if (statSync(p).isDirectory()) walk(p, out);
        else if (/\.(ts|tsx)$/.test(name)) out.push(p);
    }
    return out;
}

test('companion reads: every SELECT/UPDATE/DELETE on a companion-scoped table filters by companion', () => {
    const src = resolve(process.cwd(), 'src');
    const touches = new RegExp(`\\b(FROM|UPDATE|JOIN)\\s+"?(${SCOPED.join('|')})"?\\b`, 'i');
    const missing: string[] = [];
    for (const file of walk(src)) {
        const rel = relative(src, file);
        if (USER_WIDE_FILES.includes(rel)) continue;
        const text = readFileSync(file, 'utf8');
        for (const m of text.matchAll(/sql`([^`]*)`/g)) {
            const body = m[1];
            if (!touches.test(body)) continue;
            if (/^\s*INSERT\b/i.test(body) && !/\b(UPDATE|DELETE|SELECT)\b[\s\S]*\bFROM\s/i.test(body.replace(/ON CONFLICT[\s\S]*/i, ''))) continue; // writes: phase 2 guard
            if (/companionScope|activePartnerId|partner_id/.test(body)) continue;
            if (/\b(\w+\.)?id(::text)?\s*(=\s*\$\{|=\s*ANY|IN\s*\()/.test(body)) continue; // one specific row
            const before = text.slice(0, m.index!).split('\n').slice(-6).join('\n');
            if (/mc:user-wide/.test(before)) continue;
            missing.push(`${rel}:${text.slice(0, m.index!).split('\n').length}`);
        }
    }
    assert.deepEqual(missing, [], 'unscoped reads (add companionScope or an `// mc:user-wide: why` comment):\n' + missing.join('\n'));
});

test('companion reads: fragments render the documented SQL', () => {
    const db = postgres('postgres://x@127.0.0.1:1/x', { max: 1 });
    const scope: any = companionScope('u-1', 'm.partner_id', db);
    const q = scope.strings.join('?');
    assert.match(q, /IS NULL OR/);
    assert.throws(() => activePartnerIdForColumn('u.id; DROP TABLE x', db));
    void db.end({ timeout: 0 });
});

// ── real Postgres: one user, two companions ─────────────────────────────────
const ADMIN_URL = process.env.MC_TEST_PG || 'postgres://postgres@127.0.0.1:55432/postgres';
const DB = `mc_reads_test_${process.pid}`;
const dbUrl = (() => { const u = new URL(ADMIN_URL); u.pathname = '/' + DB; return u.toString(); })();
let admin: ReturnType<typeof postgres> | undefined;
let db: ReturnType<typeof postgres> | undefined;

const U = 'cccccccc-0000-4000-8000-000000000001', S = 'cccccccc-0000-4000-8000-000000000002';
const N = 'cccccccc-0000-4000-8000-000000000003';
const PA = 'dddddddd-0000-4000-8000-00000000000a', PB = 'dddddddd-0000-4000-8000-00000000000b';
const PS = 'dddddddd-0000-4000-8000-000000000005';

before(async () => {
    try {
        admin = postgres(ADMIN_URL, { max: 1, connect_timeout: 2, onnotice: () => {} });
        await admin`SELECT 1`;
        await admin.unsafe(`DROP DATABASE IF EXISTS ${DB}`);
        await admin.unsafe(`CREATE DATABASE ${DB}`);
        db = postgres(dbUrl, { max: 1, onnotice: () => {} });
        await db.unsafe(`
            CREATE TABLE users (id uuid PRIMARY KEY);
            CREATE TABLE partners (id uuid PRIMARY KEY, user_id uuid REFERENCES users(id), name text, archived_at timestamptz);
            ALTER TABLE users ADD COLUMN active_partner_id uuid REFERENCES partners(id) ON DELETE SET NULL;
            CREATE TABLE messages (id bigserial PRIMARY KEY, user_id uuid, role text, content text, partner_id uuid);
            CREATE TABLE discovery (id bigserial PRIMARY KEY, user_id uuid, question text, answer text, partner_id uuid);
            CREATE TABLE partner_lore (id bigserial PRIMARY KEY, user_id uuid, key text, value text, partner_id uuid);
            INSERT INTO users (id) VALUES ('${U}'), ('${S}'), ('${N}');
            INSERT INTO partners (id, user_id, name) VALUES ('${PA}', '${U}', 'Ana'), ('${PB}', '${U}', 'Bo'), ('${PS}', '${S}', 'Solo');
            INSERT INTO messages (user_id, role, content, partner_id) VALUES
                ('${U}', 'user', 'hi Ana', '${PA}'), ('${U}', 'assistant', 'hey (Ana)', '${PA}'),
                ('${U}', 'user', 'hi Bo', '${PB}'),
                ('${U}', 'user', 'legacy, no companion', NULL),
                ('${S}', 'user', 'solo 1', '${PS}'), ('${S}', 'user', 'solo legacy', NULL);
            INSERT INTO discovery (user_id, question, answer, partner_id) VALUES
                ('${U}', 'q', 'likes tea (Ana)', '${PA}'), ('${U}', 'q', 'likes jazz (Bo)', '${PB}');
            INSERT INTO partner_lore (user_id, key, value, partner_id) VALUES ('${U}', 'pet', 'cat (Bo)', '${PB}');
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

const contents = (rows: any[]) => rows.map((r) => r.c).sort();

test('companion reads (Postgres): two companions, no leaks; pointer switch; NULL rows; single companion unchanged', async (t) => {
    if (!db) return t.skip('no local Postgres');
    const q = db as any;
    const msgs = (uid: string) => q`SELECT content c FROM messages WHERE user_id = ${uid} AND ${companionScope(uid, 'partner_id', q)}`;
    const disc = (uid: string) => q`SELECT answer c FROM discovery WHERE user_id = ${uid} AND ${companionScope(uid, 'partner_id', q)}`;
    const lore = (uid: string) => q`SELECT value c FROM partner_lore WHERE user_id = ${uid} AND ${companionScope(uid, 'partner_id', q)}`;
    const partner = async (uid: string) => (await q`SELECT name FROM partners WHERE user_id = ${uid} AND id = ${activePartnerIdSql(uid, q)} LIMIT 1`)[0]?.name;

    // No pointer: the first companion (today's pick) is active.
    assert.equal(await resolveActivePartnerId(U, q), PA);
    assert.equal(await partner(U), 'Ana');
    assert.deepEqual(contents(await msgs(U)), ['hey (Ana)', 'hi Ana', 'legacy, no companion']);
    assert.deepEqual(contents(await disc(U)), ['likes tea (Ana)']);
    assert.deepEqual(contents(await lore(U)), []);

    // Switch the pointer: only Bo's rows (plus unassigned legacy rows) are visible.
    await q`UPDATE users SET active_partner_id = ${PB} WHERE id = ${U}`;
    assert.equal(await partner(U), 'Bo');
    assert.deepEqual(contents(await msgs(U)), ['hi Bo', 'legacy, no companion']);
    assert.deepEqual(contents(await disc(U)), ['likes jazz (Bo)']);
    assert.deepEqual(contents(await lore(U)), ['cat (Bo)']);

    // Scoped UPDATE/DELETE only touch the active companion's rows.
    const upd = await q`UPDATE discovery SET answer = answer || '!' WHERE user_id = ${U} AND ${companionScope(U, 'partner_id', q)}`;
    assert.equal(upd.count, 1);
    assert.deepEqual(contents(await q`SELECT answer c FROM discovery WHERE partner_id = ${PA}`), ['likes tea (Ana)']);

    // Archiving Bo while the pointer still names him keeps him active (pointer wins); clearing the pointer
    // falls back to the non-archived companion.
    await q`UPDATE partners SET archived_at = now() WHERE id = ${PB}`;
    assert.equal(await partner(U), 'Bo');
    await q`UPDATE users SET active_partner_id = NULL WHERE id = ${U}`;
    assert.equal(await partner(U), 'Ana');

    // Single-companion user: identical to the old user-wide query, NULL rows included.
    const old = await q`SELECT content c FROM messages WHERE user_id = ${S}`;
    assert.deepEqual(contents(await msgs(S)), contents(old));
    assert.equal(await partner(S), 'Solo');

    // No companion yet: only unassigned rows, as today.
    await q`INSERT INTO discovery (user_id, question, answer) VALUES (${N}, 'q', 'onboarding fact')`;
    assert.equal(await resolveActivePartnerId(N, q), null);
    assert.deepEqual(contents(await disc(N)), ['onboarding fact']);
    assert.equal(await partner(N), undefined);

    // Set-based (cron) join picks exactly one companion per user.
    const rows = await q`SELECT u.id::text uid, p.name FROM users u JOIN partners p ON p.id = ${activePartnerIdForColumn('u.id', q)} ORDER BY p.name`;
    assert.deepEqual(rows.map((r: any) => r.name), ['Ana', 'Solo']);
});
