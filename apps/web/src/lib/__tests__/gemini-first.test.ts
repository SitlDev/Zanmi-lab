/** Run: npx tsx --test src/lib/__tests__/gemini-first.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyGeminiFirst, GEMINI_FIRST_PHOTO_LIMIT } from '../gemini-first';

const NORMAL = ['fal', 'modelslab', 'runpod', 'segmind', 'deepinfra', 'civitai', 'prodia'];
const base = { isExplicit: false, geminiEnabled: true, geminiKeyConfigured: true };

test('limit is 20', () => assert.equal(GEMINI_FIRST_PHOTO_LIMIT, 20));

test('first 20 photos put gemini first, then the normal order', () => {
    for (const n of [0, 1, 19]) {
        const r = applyGeminiFirst(NORMAL, { ...base, deliveredPhotoCount: n });
        assert.equal(r.geminiFirst, true);
        assert.deepEqual(r.queue, ['gemini', ...NORMAL]);
    }
});

test('20+ photos keep the normal order unchanged (never resets)', () => {
    for (const n of [20, 21, 500]) {
        const r = applyGeminiFirst(NORMAL, { ...base, deliveredPhotoCount: n });
        assert.equal(r.geminiFirst, false);
        assert.deepEqual(r.queue, NORMAL);
    }
});

test('admin primary override order is preserved after gemini', () => {
    const q = ['segmind', ...NORMAL.filter(e => e !== 'segmind')];
    assert.deepEqual(applyGeminiFirst(q, { ...base, deliveredPhotoCount: 3 }).queue, ['gemini', ...q]);
});

test('count query failure skips gemini', () => {
    assert.deepEqual(applyGeminiFirst(NORMAL, { ...base, deliveredPhotoCount: null }).queue, NORMAL);
    assert.deepEqual(applyGeminiFirst(NORMAL, { ...base, deliveredPhotoCount: NaN }).queue, NORMAL);
});

test('explicit, disabled, or unconfigured gemini skips gemini', () => {
    assert.deepEqual(applyGeminiFirst(['modelslab', 'runpod'], { ...base, isExplicit: true, deliveredPhotoCount: 0 }).queue, ['modelslab', 'runpod']);
    assert.deepEqual(applyGeminiFirst(NORMAL, { ...base, geminiEnabled: false, deliveredPhotoCount: 0 }).queue, NORMAL);
    assert.deepEqual(applyGeminiFirst(NORMAL, { ...base, geminiKeyConfigured: false, deliveredPhotoCount: 0 }).queue, NORMAL);
});

test('gemini is not duplicated', () => {
    assert.deepEqual(applyGeminiFirst(['gemini', 'fal'], { ...base, deliveredPhotoCount: 0 }).queue, ['gemini', 'fal']);
});
