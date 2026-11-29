/** Run: npx tsx --test src/lib/__tests__/repair-companion.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidPartnerId, repairCompanion, type PartnerRow, type RepairDeps } from '../repair-companion';

const PID = '87377111-f602-4d40-b82d-03090414f266';
function fake(row: PartnerRow | null, latest: string | null, sheetOk = true) {
    const db = new Map<string, PartnerRow>(row ? [[row.id, { ...row }]] : []);
    const calls: string[] = [];
    const deps: RepairDeps = {
        async loadPartner(id) { return db.get(id) ? { ...db.get(id)! } : null; },
        async newestCustomPortraitUrl(u) { calls.push('lookup:' + u); return latest; },
        async setCustomAvatarUrl(id, url) { calls.push('set'); db.get(id)!.custom_avatar_url = url; },
        async generateSheet(i) {
            calls.push('sheet:' + i.customAvatarUrl);
            if (sheetOk) { const r = db.get(i.partnerId)!; r.character_sheet_url = 'https://cdn/s'; r.face_closeup_url = 'https://cdn/f'; }
            return sheetOk ? { success: true, costUsd: 0.1 } : { success: false, error: 'boom' };
        },
    };
    return { db, calls, deps };
}
const broken: PartnerRow = { id: PID, user_id: 'u1', avatar_id: 'custom', custom_avatar_url: null, character_sheet_url: null, face_closeup_url: null, locked_appearance: null };

test('validates uuid', () => {
    assert.equal(isValidPartnerId(PID), true);
    assert.equal(isValidPartnerId("x' OR 1=1"), false);
    assert.equal(isValidPartnerId(undefined), false);
});

test('repairs a broken custom companion, then is idempotent', async () => {
    const f = fake(broken, 'https://zanmi.app/api/media/m1');
    const r = await repairCompanion(PID, f.deps);
    assert.equal(r.status, 'repaired');
    assert.deepEqual(r.actions, ['set_custom_avatar_url', 'generated_character_sheet']);
    assert.equal(r.before?.hasCharacterSheet, false);
    assert.equal(r.after?.hasCharacterSheet, true);
    assert.equal(r.after?.customAvatarMediaId, 'm1');
    assert.ok(f.calls.includes('sheet:https://zanmi.app/api/media/m1'));
    f.calls.length = 0;
    const again = await repairCompanion(PID, f.deps);
    assert.equal(again.status, 'already_ok');
    assert.deepEqual(f.calls, []);
});

test('keeps an existing custom avatar URL', async () => {
    const f = fake({ ...broken, custom_avatar_url: '/api/media/keep' }, '/api/media/newer');
    const r = await repairCompanion(PID, f.deps);
    assert.equal(r.status, 'repaired');
    assert.ok(!f.calls.includes('set'));
    assert.ok(f.calls.includes('sheet:/api/media/keep'));
});

test('not found creates nothing', async () => {
    const f = fake(null, '/api/media/x');
    const r = await repairCompanion(PID, f.deps);
    assert.equal(r.status, 'not_found');
    assert.equal(f.db.size, 0);
    assert.deepEqual(f.calls, []);
});

test('no portrait: no writes, no sheet', async () => {
    const f = fake(broken, null);
    const r = await repairCompanion(PID, f.deps);
    assert.equal(r.status, 'no_portrait');
    assert.ok(!f.calls.some(c => c === 'set' || c.startsWith('sheet')));
});

test('sheet failure is reported', async () => {
    const f = fake(broken, '/api/media/m1', false);
    const r = await repairCompanion(PID, f.deps);
    assert.equal(r.ok, false);
    assert.equal(r.status, 'sheet_failed');
    assert.equal(r.after?.hasCustomAvatarUrl, true);
});
