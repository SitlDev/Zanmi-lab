/** Run: npx tsx --test src/lib/__tests__/explicit-classifier.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifierTranscript,
  classifyExplicitTurn,
  explicitClassifierEnabled,
  explicitSceneRecentlyActive,
  hasSoftIntimateSignal,
  parseClassifierLabel,
  shouldAskExplicitClassifier,
  EXPLICIT_CLASSIFIER_MODELS,
} from '../explicit-classifier';
import { isExplicitTurnForRouting } from '../chat-routing';

const ENV = { OPENROUTER_API_KEY: 'k' };
const u = (content: string) => ({ role: 'user', content });
const a = (content: string) => ({ role: 'assistant', content });

test('soft signals: romantic/physical wording yes, everyday chat no', () => {
  for (const t of ['come to bed with me', 'I want you right now', 'kiss my neck', "don't stop", 'pull me closer']) {
    assert.equal(hasSoftIntimateSignal(t), true, t);
  }
  for (const t of ['how was work today?', 'tell me more about your painting', 'what should I cook for dinner', 'I passed my exam!']) {
    assert.equal(hasSoftIntimateSignal(t), false, t);
  }
});

test('scene recently active: explicit wording 9-20 messages back, or an explicit photo tag', () => {
  const old = [u('take your clothes off'), a('mm ok'), ...Array.from({ length: 10 }, (_, i) => (i % 2 ? a('yes') : u('and then?')))];
  assert.equal(explicitSceneRecentlyActive(old), true);
  const calm = Array.from({ length: 12 }, (_, i) => (i % 2 ? a('sounds fun') : u('what did you do today')));
  assert.equal(explicitSceneRecentlyActive(calm), false);
  assert.equal(explicitSceneRecentlyActive([u('one more?'), a('here [IMAGE: on the sheets | explicit=true]')]), true);
  // Too far back (more than 20 messages) no longer counts.
  const faded = [u('get naked'), ...Array.from({ length: 22 }, (_, i) => (i % 2 ? a('ok') : u('lunch?')))];
  assert.equal(explicitSceneRecentlyActive(faded), false);
});

test('only unlocked users, only when the word lists said no, only with a signal', () => {
  const romantic = [u('hi'), a('hey you'), u('come to bed with me')];
  assert.equal(shouldAskExplicitClassifier({ unlocked: true, keywordExplicit: false, messages: romantic, env: ENV }), true);
  assert.equal(shouldAskExplicitClassifier({ unlocked: false, keywordExplicit: false, messages: romantic, env: ENV }), false);
  assert.equal(shouldAskExplicitClassifier({ unlocked: true, keywordExplicit: true, messages: romantic, env: ENV }), false);
  assert.equal(shouldAskExplicitClassifier({ unlocked: true, keywordExplicit: false, messages: [u('how was work?')], env: ENV }), false);
  assert.equal(shouldAskExplicitClassifier({ unlocked: true, keywordExplicit: false, messages: romantic, env: { ...ENV, EXPLICIT_CLASSIFIER: 'off' } }), false);
  assert.equal(shouldAskExplicitClassifier({ unlocked: true, keywordExplicit: false, messages: romantic, env: {} }), false);
  assert.equal(explicitClassifierEnabled(ENV), true);
});

test('label parsing', () => {
  assert.equal(parseClassifierLabel('EXPLICIT'), 'explicit');
  assert.equal(parseClassifierLabel(' normal.'), 'normal');
  assert.equal(parseClassifierLabel('I think so'), null);
  assert.equal(parseClassifierLabel(''), null);
});

test('transcript: last 6 messages, latest user marked, media tags stripped, long lines clipped', () => {
  const msgs = [u('m1'), a('m2'), u('m3'), a('m4 [IMAGE: beach]'), u('x'.repeat(500)), a('m6'), u('latest one')];
  const t = classifierTranscript(msgs);
  assert.equal(t.split('\n').length, 6);
  assert.ok(!t.includes('m1'));
  assert.ok(!t.includes('[IMAGE'));
  assert.ok(t.endsWith('USER (latest): latest one'));
  assert.ok(t.split('\n').every((l) => l.length < 330));
});

const fakeFetch = (answer: string | Error, status = 200) =>
  (async (_url: any, init: any) => {
    if (answer instanceof Error) throw answer;
    const body = JSON.parse(init.body);
    assert.deepEqual(body.models, EXPLICIT_CLASSIFIER_MODELS);
    assert.equal(body.max_tokens, 3);
    return new Response(JSON.stringify({ model: EXPLICIT_CLASSIFIER_MODELS[0], choices: [{ message: { content: answer } }] }), { status });
  }) as unknown as typeof fetch;

test('classifier call: answers, HTTP errors and timeouts', async () => {
  const msgs = [u('come to bed with me')];
  assert.equal((await classifyExplicitTurn(msgs, { env: ENV, fetchImpl: fakeFetch('EXPLICIT') })).label, 'explicit');
  assert.equal((await classifyExplicitTurn(msgs, { env: ENV, fetchImpl: fakeFetch('NORMAL') })).label, 'normal');
  assert.equal((await classifyExplicitTurn(msgs, { env: ENV, fetchImpl: fakeFetch('NORMAL', 500) })).label, null);
  const timeout = Object.assign(new Error('t'), { name: 'TimeoutError' });
  const r = await classifyExplicitTurn(msgs, { env: ENV, fetchImpl: fakeFetch(timeout) });
  assert.equal(r.label, null);
  assert.equal(r.reason, 'timeout');
  assert.equal((await classifyExplicitTurn(msgs, { env: {} })).label, null);
});

test('routing: the classifier can turn explicit on, never off', () => {
  const base = { contentIsExplicit: false, explicitPhotoAsk: false, forceUncensored: false, recentMessages: [] };
  assert.equal(isExplicitTurnForRouting({ ...base, classifierLabel: 'explicit' }), true);
  assert.equal(isExplicitTurnForRouting({ ...base, classifierLabel: 'normal' }), false);
  assert.equal(isExplicitTurnForRouting({ ...base, classifierLabel: null }), false);
  assert.equal(isExplicitTurnForRouting({ ...base, contentIsExplicit: true, classifierLabel: 'normal' }), true);
});
