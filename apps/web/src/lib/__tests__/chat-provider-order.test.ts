import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getChatProviderOrder,
  initialChatProvider,
  nextChatProvider,
  isAuthHttpError,
  getModelsLabChatModels,
  getChatProviderTimeoutMs,
  MODELSLAB_CHAT_COMPLETIONS_URL,
} from '../chat-models';

const ALL = { MODELSLAB_API_KEY: 'x', OPENROUTER_API_KEY: 'x', NOVITA_API_KEY: 'x', GEMINI_API_KEY: 'x' };

test('OpenRouter is primary, then ModelsLab, Novita, Gemini', () => {
  assert.deepEqual(getChatProviderOrder(ALL), ['openrouter', 'modelslab', 'novita', 'gemini']);
  assert.equal(initialChatProvider(ALL), 'openrouter');
  assert.equal(nextChatProvider('openrouter', ALL), 'modelslab');
});

test('missing keys are skipped in order', () => {
  assert.deepEqual(getChatProviderOrder({ OPENROUTER_API_KEY: 'x', GEMINI_API_KEY: 'x' }), ['openrouter', 'gemini']);
  assert.equal(initialChatProvider({ NOVITA_API_KEY: 'x' }), 'novita');
  assert.equal(initialChatProvider({}, 'cohere'), 'cohere');
  assert.equal(initialChatProvider({}), 'gemini');
});

test('CHAT_DISABLE_MODELSLAB=true removes ModelsLab from chat', () => {
  assert.equal(nextChatProvider('openrouter', { ...ALL, CHAT_DISABLE_MODELSLAB: 'true' }), 'novita');
  assert.equal(initialChatProvider({ MODELSLAB_API_KEY: 'x', GEMINI_API_KEY: 'x', CHAT_DISABLE_MODELSLAB: 'true' }), 'gemini');
});

test('fallback walks the full chain then cohere/openai, then stops', () => {
  const env = { ...ALL, COHERE_API_KEY: 'x', OPENAI_API_KEY: 'x' };
  const seen: string[] = [];
  let p: string | null = initialChatProvider(env);
  while (p) { seen.push(p); p = nextChatProvider(p, env); }
  assert.deepEqual(seen, ['openrouter', 'modelslab', 'novita', 'gemini', 'cohere', 'openai']);
  assert.ok(seen.length <= 6, 'fits in the 6-attempt loop');
});

test('without an OpenRouter key, ModelsLab leads', () => {
  assert.equal(initialChatProvider({ MODELSLAB_API_KEY: 'x', NOVITA_API_KEY: 'x' }), 'modelslab');
});

test('fallback skips unconfigured providers and ends with null', () => {
  const env = { MODELSLAB_API_KEY: 'x', GEMINI_API_KEY: 'x' };
  assert.equal(nextChatProvider('modelslab', env), 'gemini');
  assert.equal(nextChatProvider('gemini', env), null);
});

test('401 is treated as a dead provider key', () => {
  assert.equal(isAuthHttpError(401), true);
  assert.equal(isAuthHttpError(500), false);
});

test('ModelsLab defaults and timeout bounds', () => {
  delete process.env.CHAT_MODELS_MODELSLAB;
  delete process.env.CHAT_PROVIDER_TIMEOUT_MS;
  assert.deepEqual(getModelsLabChatModels(), ['uncensored-chat']);
  assert.equal(MODELSLAB_CHAT_COMPLETIONS_URL, 'https://modelslab.com/api/v7/llm/chat/completions');
  assert.equal(getChatProviderTimeoutMs(), 25000);
  process.env.CHAT_PROVIDER_TIMEOUT_MS = '10';
  assert.equal(getChatProviderTimeoutMs(), 25000);
  process.env.CHAT_PROVIDER_TIMEOUT_MS = '15000';
  assert.equal(getChatProviderTimeoutMs(), 15000);
  delete process.env.CHAT_PROVIDER_TIMEOUT_MS;
});
