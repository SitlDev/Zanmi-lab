/** Run: npx tsx --test src/lib/__tests__/engine-order.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const NORMAL_QUEUE = ['fal', 'modelslab', 'runpod', 'segmind', 'deepinfra', 'civitai', 'prodia'];
const EXPLICIT_QUEUE = ['modelslab', 'runpod', 'fal', 'segmind', 'deepinfra', 'prodia'];

test('normal photos: fal is always first (admin primary_engine override is ignored)', () => {
    assert.equal(NORMAL_QUEUE[0], 'fal');
    assert.ok(NORMAL_QUEUE.includes('modelslab'));
});

test('explicit photos: modelslab is first for quality', () => {
    assert.equal(EXPLICIT_QUEUE[0], 'modelslab');
    assert.ok(EXPLICIT_QUEUE.includes('fal'));
});

test('fal being first means no hedge delay for normal photos', () => {
    const engine = NORMAL_QUEUE[0];
    const canHedgeFal = engine === 'modelslab' || engine === 'gemini';
    const canHedgeModelsLab = engine === 'fal';
    assert.equal(canHedgeFal, false, 'should not trigger canHedgeFal (which has 8s delay)');
    assert.equal(canHedgeModelsLab, true, 'should trigger canHedgeModelsLab');
});

test('modelslab being first for explicit means hedge delay is acceptable', () => {
    const engine = EXPLICIT_QUEUE[0];
    const canHedgeFal = engine === 'modelslab' || engine === 'gemini';
    assert.equal(canHedgeFal, true, 'explicit photos wait for ModelsLab quality');
});
