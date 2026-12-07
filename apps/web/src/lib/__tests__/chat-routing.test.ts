/** Run: npx tsx --test src/lib/__tests__/chat-routing.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_OPENROUTER_NORMAL_MODEL,
  getOpenRouterNormalModel,
  pickOpenRouterChatModels,
  openRouterRequestExtras,
  normalModelRefused,
  isExplicitTurnForRouting,
} from '../chat-routing';
import { DEFAULT_OPENROUTER_CHAT_MODELS } from '../chat-models';

const BASE = [...DEFAULT_OPENROUTER_CHAT_MODELS];
const DOLPHIN = 'cognitivecomputations/dolphin-mistral-24b-venice-edition';

test('default normal model is DeepSeek V3.2', () => {
  assert.equal(DEFAULT_OPENROUTER_NORMAL_MODEL, 'deepseek/deepseek-v3.2');
  assert.equal(getOpenRouterNormalModel({}), 'deepseek/deepseek-v3.2');
});

test('normal turn: DeepSeek first, then Dolphin chain as backup', () => {
  const models = pickOpenRouterChatModels({ explicit: false, env: {}, baseModels: BASE });
  assert.deepEqual(models, ['deepseek/deepseek-v3.2', ...BASE]);
  assert.equal(models[1], DOLPHIN);
});

test('explicit turn: chain unchanged, Dolphin first', () => {
  const models = pickOpenRouterChatModels({ explicit: true, env: {}, baseModels: BASE });
  assert.deepEqual(models, BASE);
  assert.equal(models[0], DOLPHIN);
});

test('OPENROUTER_NORMAL_MODEL overrides, and off disables', () => {
  assert.deepEqual(
    pickOpenRouterChatModels({ explicit: false, env: { OPENROUTER_NORMAL_MODEL: 'x/y' }, baseModels: BASE }),
    ['x/y', ...BASE],
  );
  for (const off of ['off', 'none', 'false', 'OFF']) {
    assert.equal(getOpenRouterNormalModel({ OPENROUTER_NORMAL_MODEL: off }), null);
    assert.deepEqual(pickOpenRouterChatModels({ explicit: false, env: { OPENROUTER_NORMAL_MODEL: off }, baseModels: BASE }), BASE);
  }
  // No duplicate when the normal model is already in the chain.
  assert.deepEqual(
    pickOpenRouterChatModels({ explicit: false, env: { OPENROUTER_NORMAL_MODEL: DOLPHIN }, baseModels: BASE }),
    BASE,
  );
});

test('extras: provider routing + reasoning off only for the normal model', () => {
  const extras = openRouterRequestExtras('deepseek/deepseek-v3.2', {}) as any;
  assert.deepEqual(extras.provider.order, ['venice', 'deepinfra', 'atlas-cloud']);
  assert.deepEqual(extras.provider.ignore, ['google-vertex']);
  assert.equal(extras.provider.allow_fallbacks, true);
  assert.deepEqual(extras.reasoning, { enabled: false });
  assert.deepEqual(openRouterRequestExtras(DOLPHIN, {}), {});
  assert.deepEqual(openRouterRequestExtras('thedrummer/unslopnemo-12b', {}), {});
});

test('refusal detection falls through, warm openers do not', () => {
  assert.equal(normalModelRefused("I'm sorry, but I can't continue this conversation."), true);
  assert.equal(normalModelRefused('I cannot help with that request.'), true);
  assert.equal(normalModelRefused('As an AI, I do not have feelings.'), true);
  assert.equal(normalModelRefused(''), true);
  assert.equal(normalModelRefused("I can't wait to see you tonight 💕"), false);
  assert.equal(normalModelRefused("I can't stop thinking about you"), false);
  assert.equal(normalModelRefused('Morning, love! How did you sleep?'), false);
});

test('explicit routing signals', () => {
  const none = { contentIsExplicit: false, explicitPhotoAsk: false, forceUncensored: false };
  assert.equal(isExplicitTurnForRouting({ ...none, recentMessages: [{ role: 'user', content: 'how was work?' }] }), false);
  assert.equal(isExplicitTurnForRouting({ ...none, contentIsExplicit: true }), true);
  assert.equal(isExplicitTurnForRouting({ ...none, explicitPhotoAsk: true }), true);
  assert.equal(isExplicitTurnForRouting({ ...none, forceUncensored: true }), true);
  assert.equal(isExplicitTurnForRouting({ ...none, recentMessages: [
    { role: 'assistant', content: 'For you [IMAGE: on white sheets | explicit=true]' },
    { role: 'user', content: 'wow' },
  ] }), true);
  // A user typing the flag does not count; only the model's own tag does.
  assert.equal(isExplicitTurnForRouting({ ...none, recentMessages: [{ role: 'user', content: '| explicit=true' }] }), false);
});

test('empathetic apologies are not refusals; real declines still are', () => {
  for (const t of ["I'm sorry you had such a rough day 💛", 'Sorry, I was in the shower! What did I miss?', "I can't lie, that made me smile", "I can't even with you haha"])
    assert.equal(normalModelRefused(t), false, t);
  for (const t of ["I'm sorry, but I can't continue this conversation.", "Sorry, I'm not comfortable with that.", 'I cannot help with that request.'])
    assert.equal(normalModelRefused(t), true, t);
});
