/** Run: npx tsx --test src/lib/__tests__/ai-model-registry.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAiModelRegistry } from '../ai-model-registry';
import { getChainProviders } from '../chat-completion';

const ENV = { OPENROUTER_API_KEY: 'sk-secret-or', MODELSLAB_API_KEY: 'sk-secret-ml', NOVITA_API_KEY: 'sk-secret-nv', GEMINI_API_KEY: 'sk-secret-gm' };

test('never exposes key values', () => {
  const out = JSON.stringify(getAiModelRegistry(ENV));
  for (const v of Object.values(ENV)) assert.equal(out.includes(v), false);
});

test('text order matches the live chain: DeepSeek (normal chat), Dolphin, Cydonia, UnslopNemo, ModelsLab, Novita, Gemini', () => {
  const text = getAiModelRegistry(ENV).filter(r => r.group === 'Text (chat + helpers)' && r.order !== null).sort((a, b) => a.order! - b.order!);
  assert.equal(text[0].modelId, 'deepseek/deepseek-v3.2');
  assert.deepEqual(text[0].jobs, ['normal chat (non-explicit)']);
  assert.equal(text[1].modelId, 'cognitivecomputations/dolphin-mistral-24b-venice-edition');
  assert.equal(text[2].modelId, 'thedrummer/cydonia-24b-v4.1');
  assert.equal(text[3].modelId, 'thedrummer/unslopnemo-12b');
  const providerSeq = [...new Set(text.map(r => r.provider))];
  assert.deepEqual(providerSeq, ['OpenRouter', 'ModelsLab', 'Novita', 'Google Gemini']);
  assert.deepEqual(getChainProviders(ENV), ['openrouter', 'modelslab', 'novita', 'gemini']);
});

test('missing key shows not configured and gets no order', () => {
  const rows = getAiModelRegistry({ OPENROUTER_API_KEY: 'x' });
  const nv = rows.find(r => r.provider === 'Novita' && r.group === 'Text (chat + helpers)')!;
  assert.equal(nv.keyConfigured, false);
  assert.equal(nv.order, null);
  const ml = getAiModelRegistry({ ...ENV, CHAT_DISABLE_MODELSLAB: 'true' }).find(r => r.provider === 'ModelsLab' && r.group === 'Text (chat + helpers)')!;
  assert.equal(ml.active, false);
  assert.equal(ml.order, null);
});

test('normal model row follows OPENROUTER_NORMAL_MODEL and disappears when off', () => {
  const custom = getAiModelRegistry({ ...ENV, OPENROUTER_NORMAL_MODEL: 'x/y' }).filter(r => r.group === 'Text (chat + helpers)');
  assert.equal(custom[0].modelId, 'x/y');
  const off = getAiModelRegistry({ ...ENV, OPENROUTER_NORMAL_MODEL: 'off' }).filter(r => r.group === 'Text (chat + helpers)');
  assert.equal(off.some(r => r.modelId.includes('deepseek')), false);
  assert.equal(off[0].modelId, 'cognitivecomputations/dolphin-mistral-24b-venice-edition');
});

test('/admin/models shows a Credits column and does not mention face-swap jargon', () => {
  const src = readFileSync(join(__dirname, '../../app/admin/models/page.tsx'), 'utf8');
  assert.match(src, /Credits/);
  assert.match(src, /refreshImageProviderCredits/);
  assert.doesNotMatch(src, /face-swap|faceswap|swapped into/i);
  const gemini = getAiModelRegistry(ENV).find(r => r.group === 'Image generation' && r.provider === 'Google Gemini');
  assert.ok(gemini);
  assert.match(gemini!.modelId, /imagen/i);
});
