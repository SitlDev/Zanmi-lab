/** Run: npx tsx --test src/lib/__tests__/chat-completion-chain.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeWithChatChain, getChainProviders, looksLikeRefusal, parseJsonObject } from '../chat-completion';

const ALL = { OPENROUTER_API_KEY: 'x', MODELSLAB_API_KEY: 'x', NOVITA_API_KEY: 'x', GEMINI_API_KEY: 'x', OPENAI_API_KEY: 'x' };

function jsonRes(status: number, body: any): Response {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

test('chain follows chat order and never includes OpenAI', () => {
  assert.deepEqual(getChainProviders(ALL), ['openrouter', 'modelslab', 'novita', 'gemini']);
  assert.deepEqual(getChainProviders({ OPENAI_API_KEY: 'x' }), []);
  assert.deepEqual(getChainProviders({ ...ALL, COHERE_API_KEY: 'x' }), ['openrouter', 'modelslab', 'novita', 'gemini', 'cohere']);
  assert.deepEqual(getChainProviders({ ...ALL, CHAT_DISABLE_MODELSLAB: 'true' }), ['openrouter', 'novita', 'gemini']);
});

test('OpenRouter answers first', async () => {
  const urls: string[] = [];
  const r = await completeWithChatChain({ system: 's', user: 'u', surface: 'Memoir AI' }, {
    env: ALL,
    fetchImpl: (async (url: any) => { urls.push(String(url)); return jsonRes(200, { choices: [{ message: { content: ' entry ' } }] }); }) as any,
  });
  assert.equal(r?.provider, 'openrouter');
  assert.equal(r?.content, 'entry');
  assert.equal(urls.length, 1);
  assert.match(urls[0], /openrouter\.ai/);
});

test('401 on OpenRouter skips its other models and falls to ModelsLab', async () => {
  const urls: string[] = [];
  const r = await completeWithChatChain({ system: 's', surface: 'Memoir AI' }, {
    env: ALL,
    fetchImpl: (async (url: any) => {
      urls.push(String(url));
      if (String(url).includes('openrouter')) return jsonRes(401, 'invalid key');
      return jsonRes(200, { choices: [{ message: { content: 'from modelslab' } }] });
    }) as any,
  });
  assert.equal(urls.filter((u) => u.includes('openrouter')).length, 1);
  assert.equal(r?.provider, 'modelslab');
});

test('falls through to Gemini when all HTTP providers fail; null when everything fails', async () => {
  const failFetch = (async () => jsonRes(500, 'boom')) as any;
  const r = await completeWithChatChain({ system: 's', surface: 'Memoir AI' }, { env: ALL, fetchImpl: failFetch, geminiImpl: async () => 'gemini text' });
  assert.equal(r?.provider, 'gemini');
  const none = await completeWithChatChain({ system: 's', surface: 'Memoir AI' }, { env: ALL, fetchImpl: failFetch, geminiImpl: async () => null });
  assert.equal(none, null);
});

test('no providers configured (only OpenAI key) returns null without calling anything', async () => {
  let called = false;
  const r = await completeWithChatChain({ system: 's', surface: 'Memoir AI' }, { env: { OPENAI_API_KEY: 'x' }, fetchImpl: (async () => { called = true; return jsonRes(200, {}); }) as any });
  assert.equal(r, null);
  assert.equal(called, false);
});

test('accept() rejects an unusable reply and the chain moves to the next provider', async () => {
  const urls: string[] = [];
  let n = 0;
  const r = await completeWithChatChain({ system: 's', user: 'u', surface: 'ImageSafety', maxModelsPerProvider: 1, accept: (c) => c.startsWith('{') }, {
    env: ALL,
    fetchImpl: (async (url: any) => { urls.push(String(url)); return jsonRes(200, { choices: [{ message: { content: ++n === 1 ? 'nope' : '{}' } }] }); }) as any,
  });
  assert.equal(r?.content, '{}');
  assert.equal(r?.provider, 'modelslab');
  assert.equal(urls.length, 2);
});

test('reserveForProvider skips later HTTP providers so Gemini still gets a turn', async () => {
  const tried: string[] = [];
  const hang = (_u: any, init: any) => new Promise((_res, rej) => {
    const t = setTimeout(() => rej(new Error('late')), 5000);
    init.signal.addEventListener('abort', () => { clearTimeout(t); rej(new Error('aborted')); });
  });
  const r = await completeWithChatChain({
    system: 's',
    surface: 'Prompt Director',
    timeoutMs: 250,
    deadlineMs: 700,
    maxModelsPerProvider: 1,
    reserveForProvider: { id: 'gemini', ms: 350 },
  }, {
    env: ALL,
    fetchImpl: (async (url: any, init: any) => {
      tried.push(String(url));
      return hang(url, init) as any;
    }) as any,
    geminiImpl: async () => '{"setting":"a cafe","wardrobe":"sweater","cameraAndLighting":"soft","framing":"medium"}',
  });
  assert.equal(r?.provider, 'gemini');
  assert.ok(tried.some((u) => u.includes('openrouter')), 'first provider still tried');
  assert.equal(tried.some((u) => u.includes('novita')), false, 'Novita skipped to reserve Gemini');
});

test('deadlineMs stops the chain once the time budget is spent', async () => {
  const t0 = Date.now();
  const r = await completeWithChatChain({ system: 's', surface: 'ImageSafety', timeoutMs: 5000, deadlineMs: 200 }, {
    env: ALL,
    fetchImpl: ((_: any, init: any) => new Promise((_res, rej) => {
      const t = setTimeout(() => rej(new Error('late')), 5000); // keeps the event loop alive (AbortSignal.timeout is unref'd)
      init.signal.addEventListener('abort', () => { clearTimeout(t); rej(new Error('aborted')); });
    })) as any,
    geminiImpl: async () => 'late',
  });
  assert.equal(r, null);
  assert.ok(Date.now() - t0 < 1000);
});

test('skipProviders leaves OpenRouter out and uses the next provider', async () => {
  const urls: string[] = [];
  const r = await completeWithChatChain({ system: 's', surface: 'Voice Call', skipProviders: ['openrouter'] }, {
    env: ALL,
    fetchImpl: (async (url: any) => { urls.push(String(url)); return jsonRes(200, { choices: [{ message: { content: 'hi there' } }] }); }) as any,
  });
  assert.equal(urls.some((u) => u.includes('openrouter')), false);
  assert.equal(r?.provider, 'modelslab');
});

test('parseJsonObject handles fences and prose, null on junk', () => {
  assert.deepEqual(parseJsonObject('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJsonObject('Sure! {"code":"fr","name":"French"} done'), { code: 'fr', name: 'French' });
  assert.equal(parseJsonObject('no json here'), null);
  assert.equal(parseJsonObject(''), null);
});

test('looksLikeRefusal spots refusals only', () => {
  assert.equal(looksLikeRefusal("I'm sorry, but I can't help with that."), true);
  assert.equal(looksLikeRefusal('A woman in a red dress on a balcony at sunset.'), false);
});
