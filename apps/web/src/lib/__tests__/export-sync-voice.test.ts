/** Run: npx tsx --test --experimental-test-module-mocks src/lib/__tests__/export-sync-voice.test.ts (from apps/web). */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isTraitString, parseCustomTraits, mergeCustomTraits } from '../companion-traits';
import { voiceAllowedFrom, resolveVoiceAccess, micErrorMessage } from '../voice-access';
import { extractCharaFromBuffer } from '../../utils/png-metadata';
import { parseCharacterCard, cardLoreEntries, companionLimitForPlan, companionLimitMessage } from '../character-card-import';

const SRC = path.resolve(__dirname, '../..');
const fileUrl = (rel: string) => pathToFileURL(path.join(SRC, rel)).href;

// ── companion traits ──────────────────────────────────────────────────────────
test('parses the Settings picker string', () => {
    const t = parseCustomTraits('voice:soft-french;hair:Platinum Blonde Bob;eyes:Hazel;petName:KJ');
    assert.deepEqual(t, { voice: 'soft-french', hair: 'Platinum Blonde Bob', eyes: 'Hazel', petName: 'KJ' });
    assert.equal(isTraitString('She grew up in Lagos and loves jazz'), false);
    assert.deepEqual(parseCustomTraits('She grew up in Lagos: loves jazz'), {});
});

test('merging changes keeps the keys the user did not touch', () => {
    const saved = 'voice:soft-french;hair:Platinum Blonde Bob;eyes:Hazel;body:Curvy;wardrobe:Gothic Chic;trope:Slow Burn;petName:Baby';
    const merged = mergeCustomTraits(saved, { eyes: 'Grey' });
    assert.equal(merged, 'voice:soft-french;hair:Platinum Blonde Bob;eyes:Grey;body:Curvy;wardrobe:Gothic Chic;trope:Slow Burn;petName:Baby');
});

test('free-text custom_traits is never replaced by picker defaults', () => {
    assert.equal(mergeCustomTraits('Tall, freckles, red curls, always in a denim jacket', { hair: 'Raven Black Wavy' }), null);
    assert.equal(mergeCustomTraits(null, { hair: 'Auburn' }), 'hair:Auburn');
});

test('updatePartnerSettings no longer copies inner_world into custom_traits', () => {
    const src = readFileSync(path.join(SRC, 'actions/chat.ts'), 'utf8');
    assert.ok(!src.includes('custom_traits: updates.custom_traits || updates.inner_world'));
    assert.ok(src.includes('mergeCustomTraits('));
});

test('Settings no longer saves hard-coded picker defaults over saved traits', () => {
    const src = readFileSync(path.join(SRC, 'components/settings/SettingsView.tsx'), 'utf8');
    assert.ok(!/useState\('Raven Black Wavy'\)/.test(src), 'hair picker must start from saved traits');
    assert.ok(src.includes('parseCustomTraits(customTraits)'));
});

// ── character card PNG ───────────────────────────────────────────────────────
function crc32(buf: Uint8Array) {
    let c = ~0;
    for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); }
    return ~c >>> 0;
}
function chunk(type: string, data: Uint8Array) {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    out.set(Buffer.from(type, 'latin1'), 4);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
}
function png(...chunks: Uint8Array[]) {
    const sig = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const all = [sig, ...chunks, chunk('IEND', new Uint8Array())];
    const len = all.reduce((n, c) => n + c.length, 0);
    const out = new Uint8Array(len);
    let o = 0; for (const c of all) { out.set(c, o); o += c.length; }
    return out.buffer;
}
const card = { spec: 'chara_card_v2', data: { name: 'Zoë 💜', description: 'Café owner in Montréal' } };

test('reads a tEXt chara card and keeps accents and emoji', () => {
    const b64 = Buffer.from(JSON.stringify(card), 'utf8').toString('base64');
    const got = extractCharaFromBuffer(png(chunk('tEXt', Buffer.from(`chara\0${b64}`, 'latin1'))));
    assert.equal(got.data.name, 'Zoë 💜');
    assert.equal(got.data.description, 'Café owner in Montréal');
});

test('reads an uncompressed iTXt chara card', () => {
    const b64 = Buffer.from(JSON.stringify(card), 'utf8').toString('base64');
    const data = Buffer.concat([Buffer.from('chara\0', 'latin1'), Buffer.from([0, 0]), Buffer.from('\0\0', 'latin1'), Buffer.from(b64, 'utf8')]);
    assert.equal(extractCharaFromBuffer(png(chunk('iTXt', data))).data.name, 'Zoë 💜');
});

test('a truncated or card-less PNG fails fast with a clear error', () => {
    assert.throws(() => extractCharaFromBuffer(png()), /No character metadata/);
    const broken = new Uint8Array(png(chunk('tEXt', Buffer.from('chara\0abc', 'latin1')))).slice(0, 20).buffer;
    assert.throws(() => extractCharaFromBuffer(broken), /No character metadata|could not be read/);
    assert.throws(() => extractCharaFromBuffer(new ArrayBuffer(4)), /Invalid PNG/);
});

test('card parsing maps fields, keeps companions 25+, reads V2 character_book lore', () => {
    const c = parseCharacterCard({ spec: 'chara_card_v2', data: { name: 'Mira', description: 'Painter', personality: 'Shy', scenario: 'Rainy cafe', first_mes: 'Hi', age: 19,
        character_book: { entries: [{ keys: ['studio', 'paint'], content: 'Her loft studio' }, { keys: [], content: 'x' }] } } });
    assert.equal(c.name, 'Mira');
    assert.equal(c.lifeStory, 'Painter');
    assert.equal(c.familyHistory, 'Shy');
    assert.equal(c.age, 30, 'an under-25 card age falls back to an adult default');
    assert.deepEqual(c.lore, [{ key: 'studio, paint', value: 'Her loft studio' }]);
    assert.deepEqual(cardLoreEntries({ world_info: { entries: { a: { key: 'k', content: 'v' } } } }), [{ key: 'k', value: 'v' }]);
    assert.throws(() => parseCharacterCard({ foo: 1 }), /Invalid SillyTavern/);
});

test('companion limit: 1 on Signal, 10 on Zanmi+, and the message promises nothing was changed', () => {
    assert.equal(companionLimitForPlan('signal'), 1);
    assert.equal(companionLimitForPlan('soulmate'), 10);
    assert.equal(companionLimitForPlan(undefined), 1);
    assert.match(companionLimitMessage('KJ', 1), /KJ already fills it.*Nothing about KJ was changed/);
    assert.match(companionLimitMessage('KJ', 10), /Archive one.*Nothing about KJ was changed/);
});

test('the importer UI no longer writes to the current companion', () => {
    const src = readFileSync(path.join(SRC, 'components/settings/SillyTavernImporter.tsx'), 'utf8');
    assert.ok(!src.includes('updatePartnerSettings'));
    assert.ok(!src.includes('setIdentity'));
    assert.ok(src.includes('importCharacterCardAsNewCompanion'));
});

// ── voice access ─────────────────────────────────────────────────────────────
test('Zanmi+ (soulmate) gets voice even before feature gates load', () => {
    assert.equal(voiceAllowedFrom({ planId: 'soulmate', featureGates: {} }), true);
    assert.equal(voiceAllowedFrom({ planId: 'signal', featureGates: {} }), false);
    assert.equal(voiceAllowedFrom({ planId: 'signal', featureGates: { voice_calls: true } }), true);
});

test('stale cached free plan is re-checked with the server before the upgrade modal', async () => {
    let state: any = { planId: 'signal', featureGates: {} };
    let refreshed = 0;
    const ok = await resolveVoiceAccess(() => state, async () => { refreshed++; state = { planId: 'soulmate', featureGates: { voice_calls: true } }; });
    assert.equal(ok, true);
    assert.equal(refreshed, 1);
});

test('really-free users still get no voice, and a failed refresh does not throw', async () => {
    const ok = await resolveVoiceAccess(() => ({ planId: 'signal' }), async () => { throw new Error('offline'); });
    assert.equal(ok, false);
});

test('Safari mic denial gives a plain fix-it message', () => {
    assert.match(micErrorMessage({ name: 'NotAllowedError' }), /Safari/);
    assert.match(micErrorMessage({ name: 'NotFoundError' }), /No microphone/);
});

test('Call stays mobile-only: no desktop Call button in the chat bar', () => {
    const src = readFileSync(path.join(SRC, 'app/app/chat/page.tsx'), 'utf8');
    assert.ok(!src.includes('onClick={handleVoiceOpen}'));
    const layout = readFileSync(path.join(SRC, 'app/app/layout.tsx'), 'utf8');
    assert.ok(layout.includes('resolveVoiceAccess(') && layout.includes('primeMicrophone()'));
});

test('signed-out voice requests never borrow the first user in the table', () => {
    const src = readFileSync(path.join(SRC, 'app/api/elevenlabs/agent/route.ts'), 'utf8');
    assert.ok(!src.includes('ORDER BY created_at ASC LIMIT 1'));
});

// ── data export ──────────────────────────────────────────────────────────────
// Fake DB with the real production relationship_state / messages columns (no stage_name, no media_url).
const COLUMNS: Record<string, string[]> = {
    users: ['id', 'email', 'name', 'plan_id', 'credits', 'created_at', 'last_seen_at', 'metadata'],
    relationship_state: ['user_id', 'phase_id', 'health_score', 'mood_log', 'metadata', 'session_insights', 'created_at'],
    messages: ['id', 'user_id', 'partner_id', 'role', 'content', 'metadata', 'created_at'],
};
const queries: string[] = [];
const fakeDb = { partners: [{ id: 'p1', name: 'KJ' }] as any[], plan: 'soulmate' };
function fakeSql(strings: TemplateStringsArray | any, ..._vals: any[]): any {
    if (!Array.isArray(strings) || !(strings as any).raw) return { __rows: strings }; // sql(rows, ...cols) helper
    const text = strings.join('?');
    queries.push(text);
    if (/^\s*UPDATE|^\s*INSERT/.test(text)) return Promise.resolve([]);
    if (text.includes('SELECT plan_id FROM users')) return Promise.resolve([{ plan_id: fakeDb.plan }]);
    if (text.includes('SELECT id, name FROM partners')) return Promise.resolve(fakeDb.partners);
    const m = text.match(/SELECT (.+?) FROM (\w+)/s);
    if (!m) return Promise.resolve([]);
    const [, cols, table] = m;
    if (table === 'partner_letters') return Promise.reject(new Error('relation "partner_letters" does not exist'));
    const known = COLUMNS[table];
    if (known && cols.trim() !== '*') {
        for (const c of cols.split(',').map(s => s.trim())) {
            if (!known.includes(c)) return Promise.reject(new Error(`column "${c}" does not exist`));
        }
    }
    if (table === 'users') return Promise.resolve([{ id: 'u1', email: 'kj@example.com', name: 'Ari', plan_id: 'soulmate' }]);
    if (table === 'partners') return Promise.resolve([{ id: 'p1', name: 'KJ', life_story: 'kept' }]);
    if (table === 'relationship_state') return Promise.resolve([{ user_id: 'u1', phase_id: 3, metadata: { intimacyScore: 71 } }]);
    if (table === 'messages') return Promise.resolve([{ id: 'm1', role: 'user', content: 'hi', metadata: {} }]);
    return Promise.resolve([]);
}

mock.module(fileUrl('lib/db.ts'), { namedExports: { sql: fakeSql, updateTable: async () => {}, upsertTable: async () => {} } });
mock.module(fileUrl('lib/session.ts'), { namedExports: { getAuthUser: async () => ({ id: 'u1', email: 'kj@example.com' }) } });
const manifestCalls: any[] = [];
const loreCalls: any[] = [];
mock.module(fileUrl('actions/relationship.ts'), { namedExports: {
    manifestPartner: async (d: any) => { manifestCalls.push(d); return { success: true, partnerId: 'p-new' }; },
} });
mock.module(fileUrl('actions/persistence.ts'), { namedExports: {
    saveLoreEntries: async (e: any[]) => { loreCalls.push(e); return { success: true, saved: e.map((x, i) => ({ id: 'l' + i, ...x })) }; },
} });

const CARD = { data: { name: 'Mira', description: 'Painter', scenario: 'Rainy cafe', character_book: { entries: [{ keys: ['studio'], content: 'Loft' }] } } };

test('import is refused at the companion limit and never touches KJ', async () => {
    fakeDb.partners = [{ id: 'p1', name: 'KJ' }];
    queries.length = 0; manifestCalls.length = 0; loreCalls.length = 0;
    const { importCharacterCardAsNewCompanion } = await import('../../actions/character-card');
    const res: any = await importCharacterCardAsNewCompanion(CARD);
    assert.equal(res.success, false);
    assert.equal(res.code, 'companion_limit');
    assert.match(res.error, /KJ/);
    assert.equal(manifestCalls.length, 0);
    assert.equal(loreCalls.length, 0);
    assert.ok(!queries.some(q => /UPDATE|INSERT|DELETE/.test(q)), 'no writes at all');
});

test('with no companion, the card is created as a new companion (create-only) with its lorebook', async () => {
    fakeDb.partners = [];
    queries.length = 0; manifestCalls.length = 0; loreCalls.length = 0;
    const { importCharacterCardAsNewCompanion } = await import('../../actions/character-card');
    const res: any = await importCharacterCardAsNewCompanion(CARD);
    assert.equal(res.success, true, res.error);
    assert.equal(res.partnerId, 'p-new');
    assert.equal(manifestCalls[0].createOnly, true);
    assert.equal(manifestCalls[0].name, 'Mira');
    assert.equal(manifestCalls[0].lifeStory, 'Painter');
    assert.deepEqual(loreCalls[0], [{ key: 'studio', value: 'Loft' }]);
    assert.equal(res.loreSaved, 1);
    assert.ok(queries.some(q => q.includes('UPDATE partners SET memory_summary') && q.includes('WHERE id =')));
    fakeDb.partners = [{ id: 'p1', name: 'KJ' }];
});

test('manifestPartner refuses createOnly when a companion exists, before any side effect', () => {
    const src = readFileSync(path.join(SRC, 'actions/relationship.ts'), 'utf8');
    const guard = src.indexOf('if (partnerData.createOnly)');
    assert.ok(guard > 0 && guard < src.indexOf('const userUpdates'));
    assert.ok(src.includes('existing.length > 0 && partnerData.createOnly'));
});

test('export succeeds on the real schema and keeps companion data', async () => {
    const { exportUserData } = await import('../../actions/privacy');
    const res: any = await exportUserData();
    assert.equal(res.success, true, res.error);
    assert.equal(res.data.companion.name, 'KJ');
    assert.equal(res.data.companion.life_story, 'kept');
    assert.equal(res.data.relationship_state.metadata.intimacyScore, 71);
    assert.equal(res.data.conversation_history.length, 1);
    assert.deepEqual(res.data.incomplete_sections, ['letters']);
    assert.ok(!queries.some(q => q.includes('stage_name') || q.includes('media_url')));
});
