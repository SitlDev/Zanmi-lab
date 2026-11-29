/** Run: npx tsx --test __tests__/explicit-model-order.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPLICIT_MODELSLAB_MODEL_IDS, remainingExplicitModelsLabModels } from '../src/lib/explicit-image-retry';

const EXPECTED = [
    'flux-nsfw-unlocked-v-2-0-fp16',
    'cyberrealistic-pony',
    'juggernaut-xl-ragnarok-by-rundiffusion',
] as const;

test('explicit ModelsLab cascade is Flux NSFW Unlocked v2, then Pony, then Juggernaut', () => {
    assert.deepEqual([...EXPLICIT_MODELSLAB_MODEL_IDS], [...EXPECTED]);
    assert.deepEqual(remainingExplicitModelsLabModels(new Set()), [...EXPECTED]);
});
