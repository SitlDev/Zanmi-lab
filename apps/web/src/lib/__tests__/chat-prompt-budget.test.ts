import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ADULT_SEXUAL_HISTORY_RULE,
  adultSafetyGuardrail,
  buildCompactPersonaSections,
  generateSystemPrompt,
  PartnerContext,
} from '@zanmi/core/ai';
import type { PromptSection } from '@zanmi/core/ai/compact-prompt';
import {
  DEFAULT_CHAT_MAX_PROMPT_TOKENS,
  estimateMessagesTokens,
  estimateTokens,
  fitChatPrompt,
  getChatMaxPromptTokens,
  getNormalModelPromptTokens,
  isPromptBudgetError,
  nextPromptBudget,
  promptBudgetForModel,
} from '../chat-prompt-budget';
import { assemblePromptBlocks, selectPromptBlockKeys } from '../prompt-blocks-defaults';
import {
  DEFAULT_MODELSLAB_CHAT_MODELS,
  DEFAULT_NOVITA_CHAT_MODELS,
  DEFAULT_OPENROUTER_CHAT_MODELS,
  getChatProviderOrder,
} from '../chat-models';

const memories = Array.from({ length: 60 }, (_, i) => ({
  topic: `Memory ${i}`,
  detail: `User told me about their sister's wedding in Denver and how nervous they were giving the toast; they want to go back next summer (${i})`,
  timestamp: `2026-10-${String((i % 28) + 1).padStart(2, '0')}`,
}));

const longCtx = (over: Partial<PartnerContext> = {}): PartnerContext => ({
  name: 'Sofia', age: 32, temperament: 'Warm but guarded', humor: 'Dry, teasing', communication: 'Direct',
  love_language: 'Physical Touch', culture: 'Italian-American', style: 'Minimalist chic', custom_traits: 'Loves vinyl',
  family_setup: 'Close family', inner_world: 'Believes in slow love and loud dinners.', fears: 'Being left',
  aspirations: 'Travel to Kyoto together', user_name: 'Ari', user_bio: 'Founder, loves jazz', user_gender: 'm',
  phase_id: 4, mood: 'playful', memories, memory_summary: 'We met in spring and kept talking every night. '.repeat(40),
  is_disagreement: false, vulnerability_level: 7, intimacy_score: 80, is_haptic_enabled: false,
  life_story: 'Grew up in Boston in a big loud family, moved to Chicago for design school. '.repeat(10),
  family_history: 'Mom Teresa (nurse), Dad Paolo (chef), brother Luca. '.repeat(8),
  current_time: '2026-10-24T18:00:00-05:00', residence: 'Chicago, USA', partner_timezone: 'America/Chicago',
  avatar_id: 'f_01', avatar_gender: 'f',
  time_awareness_block: '## SENSE OF TIME\n- It is Saturday evening for Ari.\n- You last talked yesterday.',
  long_term_memory: 'Long-term vault entry about our trips and inside jokes. '.repeat(120),
  dynamic_user_profile: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`fact_${i}`, 'likes long walks and espresso martinis on fridays'])),
  dynamic_partner_profile: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`trait_${i}`, 'started pottery class, hates cilantro'])),
  avatar_growth_notes: 'Growing more open about her dad. '.repeat(20),
  is_zanmi_plus: false,
  ...over,
} as PartnerContext);

const longHistory = Array.from({ length: 40 }, (_, i) => ({
  role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
  content: `${i % 2 === 0 ? 'Ari: ' : ''}message ${i} — ${'we talked about the weekend plans, the dinner place and the movie we want to see. '.repeat(4)}`,
}));

const FREE_TIER = '\n## TIER: FREE SIGNAL\n- Explicit photos and erotic roleplay unlock with [Zanmi+](/checkout?pack=zanmi_plus&interval=annual).\n';

function chatSections(ctx: PartnerContext, visual: boolean): PromptSection[] {
  const turn = assemblePromptBlocks(selectPromptBlockKeys({ isVisualIntent: visual, isEmailOrDocumentReq: false, isAdmin: false, userMessage: 'send me a photo' }), {});
  return [
    { key: 'tier', essential: true, text: FREE_TIER },
    ...buildCompactPersonaSections(ctx),
    { key: 'repetition_guard', priority: 1, text: '\n## CRITICAL ZERO-REPETITION DIRECTIVE:\n- Fresh dialogue every turn.' },
    { key: 'older_history', priority: 2, text: '\n## EARLIER IN THIS CONVERSATION\n' + '- Ari: earlier stuff\n'.repeat(10) },
    { key: 'turn_instructions', essential: true, text: turn },
    { key: 'image_reminder', essential: true, text: visual ? '\n## PHOTO REQUEST DIRECTIVE FOR FREE USER: only [Zanmi+](/checkout?pack=zanmi_plus&interval=annual) users get explicit photos.' : '' },
  ];
}

test('full prompt is far over the provider allowance (why OpenRouter returned 402)', () => {
  assert.ok(estimateTokens(generateSystemPrompt(longCtx())) > 12000);
});

test('default budget is 6000 and configurable via CHAT_MAX_PROMPT_TOKENS (clamped)', () => {
  assert.equal(DEFAULT_CHAT_MAX_PROMPT_TOKENS, 6000);
  assert.equal(getChatMaxPromptTokens({}), 6000);
  assert.equal(getChatMaxPromptTokens({ CHAT_MAX_PROMPT_TOKENS: '7000' }), 7000);
  assert.equal(getChatMaxPromptTokens({ CHAT_MAX_PROMPT_TOKENS: 'abc' }), 6000);
  assert.equal(getChatMaxPromptTokens({ CHAT_MAX_PROMPT_TOKENS: '10' }), 1500);
});

test('per-model caps: smaller models get tighter budgets, ModelsLab stays <= 8000', () => {
  assert.equal(promptBudgetForModel('cognitivecomputations/dolphin-mistral-24b-venice-edition', {}), 24000);
  assert.equal(promptBudgetForModel('thedrummer/cydonia-24b-v4.1', {}), 24000);
  assert.equal(promptBudgetForModel('thedrummer/unslopnemo-12b', {}), 12000);
  assert.equal(promptBudgetForModel('gryphe/mythomax-l2-13b', {}), 3000);
  assert.equal(promptBudgetForModel('Sao10K/L3-8B-Stheno-v3.2', { CHAT_MAX_PROMPT_TOKENS: '9000' }), 6000);
  assert.equal(promptBudgetForModel('uncensored-chat', { CHAT_MAX_PROMPT_TOKENS: '20000' }), 8000);
  assert.ok(promptBudgetForModel('uncensored-chat', {}) <= 8000);
});

for (const [label, budget, visual] of [
  ['default 6000, chat turn', 6000, false],
  ['default 6000, photo turn', 6000, true],
  ['small 3500, chat turn', 3500, false],
  ['mythomax 3000, chat turn', 3000, false],
] as const) {
  test(`long history + memories fit the budget (${label}) and keep safety + paywall text`, () => {
    const ctx = longCtx();
    const finalUserMessage = visual ? 'Ari: send me a photo [SYSTEM DIRECTIVE FOR THIS TURN: append an [IMAGE: ...] tag]' : 'Ari: how was your day?';
    const fit = fitChatPrompt({ sections: chatSections(ctx, visual), history: longHistory, finalUserMessage, budgetTokens: budget });
    assert.equal(fit.overBudget, false);
    assert.ok(fit.estimatedTokens <= budget, `${fit.estimatedTokens} > ${budget}`);
    assert.equal(fit.estimatedTokens, estimateMessagesTokens(fit.messages));
    const system = fit.messages[0].content;
    assert.ok(system.includes(adultSafetyGuardrail('Ari')), 'safety guardrail verbatim');
    assert.ok(system.includes(ADULT_SEXUAL_HISTORY_RULE), 'adult history rule verbatim');
    assert.ok(system.includes('/checkout?pack=zanmi_plus&interval=annual'), 'tier/paywall link kept');
    assert.ok(system.includes('You MUST NEVER emit [VIDEO]'), 'free-tier video paywall rule kept');
    assert.ok(system.includes('SENSE OF TIME'), 'time awareness kept');
    assert.ok(system.includes('[IMAGE: description]'), 'photo tag rule kept');
    if (visual) assert.ok(system.includes('PHOTO REQUEST DIRECTIVE FOR FREE USER'));
    // final user message always last; newest history kept contiguously
    assert.equal(fit.messages[fit.messages.length - 1].content, finalUserMessage);
    assert.ok(fit.historyKept >= 4);
    const kept = fit.messages.slice(1, -1);
    assert.ok(kept[kept.length - 1].content.startsWith(longHistory[longHistory.length - 1].content.slice(0, 40)));
    assert.ok(fit.dropped.length > 0, 'something was trimmed');
  });
}

test('memories keep the newest items when trimmed', () => {
  const fit = fitChatPrompt({ sections: chatSections(longCtx(), false), history: longHistory, finalUserMessage: 'Ari: hi', budgetTokens: 6000 });
  const system = fit.messages[0].content;
  assert.ok(system.includes('(59)'), 'newest memory kept');
  assert.ok(!system.includes('Memory 0:'), 'oldest memory dropped');
});

test('Zanmi+ gets the [VIDEO] rule; essentials over budget are reported (model skipped)', () => {
  const sections = buildCompactPersonaSections(longCtx({ is_zanmi_plus: true }));
  const all = sections.map((s) => s.text).join('\n');
  assert.ok(all.includes('emit [VIDEO]'));
  assert.ok(!all.includes('You MUST NEVER emit [VIDEO]'));
  const fit = fitChatPrompt({ sections, history: longHistory, finalUserMessage: 'hi', budgetTokens: 500 });
  assert.equal(fit.overBudget, true);
});

test('no history, tiny context still produces system + user', () => {
  const fit = fitChatPrompt({ sections: [{ key: 'a', essential: true, text: 'A' }], history: [], finalUserMessage: 'hi', budgetTokens: 6000 });
  assert.deepEqual(fit.messages.map((m) => m.role), ['system', 'user']);
});

test('provider order unchanged and Euryale removed from defaults', () => {
  const ALL = { MODELSLAB_API_KEY: 'x', OPENROUTER_API_KEY: 'x', NOVITA_API_KEY: 'x', GEMINI_API_KEY: 'x' };
  assert.deepEqual(getChatProviderOrder(ALL), ['openrouter', 'modelslab', 'novita', 'gemini']);
  assert.equal(DEFAULT_OPENROUTER_CHAT_MODELS[0], 'cognitivecomputations/dolphin-mistral-24b-venice-edition');
  assert.ok(!DEFAULT_OPENROUTER_CHAT_MODELS.some((m) => /euryale/i.test(m)));
  assert.deepEqual([...DEFAULT_MODELSLAB_CHAT_MODELS], ['uncensored-chat']);
  assert.ok(DEFAULT_NOVITA_CHAT_MODELS.length > 0);
});

test('reply cap stays small (OpenRouter reserves max_tokens against the key credit)', async () => {
  const { CHAT_REPLY_MAX_TOKENS } = await import('../chat-prompt-budget');
  assert.ok(CHAT_REPLY_MAX_TOKENS >= 400 && CHAT_REPLY_MAX_TOKENS <= 800);
});


test('the normal-chat model (DeepSeek V3.2) gets a 32k budget; others keep the global budget', () => {
  assert.equal(promptBudgetForModel('deepseek/deepseek-v3.2', {}), 32000);
  assert.equal(promptBudgetForModel('deepseek/deepseek-v3.2', { CHAT_NORMAL_MAX_PROMPT_TOKENS: '12000' }), 12000);
  assert.equal(promptBudgetForModel('deepseek/deepseek-v3.2', { CHAT_NORMAL_MAX_PROMPT_TOKENS: '999999' }), 32000);
  assert.equal(getNormalModelPromptTokens({ CHAT_NORMAL_MAX_PROMPT_TOKENS: 'abc' }), 32000);
  assert.equal(promptBudgetForModel('cognitivecomputations/dolphin-mistral-24b-venice-edition', {}), 24000);
  // Normal model switched off: DeepSeek is just another model.
  assert.equal(promptBudgetForModel('deepseek/deepseek-v3.2', { OPENROUTER_NORMAL_MODEL: 'off' }), 6000);
});

test('budget refusals are recognised so a smaller prompt can be retried', () => {
  assert.equal(isPromptBudgetError(402, '{"error":{"message":"Prompt tokens limit exceeded: 15000 > 9000"}}'), true);
  assert.equal(isPromptBudgetError(400, '{"error":{"code":"token_limit_exceeded"}}'), true);
  assert.equal(isPromptBudgetError(400, 'invalid model'), false);
  assert.equal(isPromptBudgetError(429, 'rate limited'), false);
});

test('with a 32k budget, memories and the companion\'s own details come before older messages', () => {
  const ctx = longCtx();
  const big = fitChatPrompt({ sections: chatSections(ctx, false), history: longHistory, finalUserMessage: 'Ari: hi', budgetTokens: 32000 });
  const small = fitChatPrompt({ sections: chatSections(ctx, false), history: longHistory, finalUserMessage: 'Ari: hi', budgetTokens: 6000 });
  assert.equal(big.overBudget, false);
  assert.ok(big.estimatedTokens <= 32000);
  const bigDroppedMemory = big.dropped.filter((d) => /^(memories|memories_older|memory_vault|life_story|user_facts|partner_facts|lifestyle)\b/.test(d));
  assert.deepEqual(bigDroppedMemory, [], `memory sections kept at 32k: ${big.dropped.join(', ')}`);
  assert.ok(big.historyKept >= small.historyKept, 'a bigger budget never keeps fewer messages');
  assert.ok(big.historyKept >= 12, `32k keeps a long stretch of conversation (${big.historyKept})`);
});

test('a refused prompt cascades 32k -> 16k -> 12k -> 6k, then stops', () => {
  const steps: number[] = [];
  let b: number | null = promptBudgetForModel('deepseek/deepseek-v3.2', {});
  while (b !== null) { steps.push(b); b = nextPromptBudget(b, {}); }
  assert.deepEqual(steps, [32000, 16000, 12000, 6000]);
  // At the global budget nothing smaller is left to try.
  assert.equal(nextPromptBudget(6000, {}), null);
  // A custom global budget above 12k still ends the cascade there.
  assert.deepEqual([nextPromptBudget(16000, { CHAT_MAX_PROMPT_TOKENS: '14000' }), nextPromptBudget(14000, { CHAT_MAX_PROMPT_TOKENS: '14000' })], [14000, 12000]);
});

test('explicit chain (Dolphin, Cydonia, UnslopNemo) gets 24k, cascades on refusal, and follows CHAT_MODELS_OPENROUTER', () => {
  const steps: number[] = [];
  let b: number | null = promptBudgetForModel('cognitivecomputations/dolphin-mistral-24b-venice-edition', {});
  while (b !== null) { steps.push(b); b = nextPromptBudget(b, {}); }
  assert.deepEqual(steps, [24000, 16000, 12000, 6000]);
  assert.deepEqual(DEFAULT_OPENROUTER_CHAT_MODELS.slice(0, 3), [
    'cognitivecomputations/dolphin-mistral-24b-venice-edition', 'thedrummer/cydonia-24b-v4.1', 'thedrummer/unslopnemo-12b',
  ]);
  assert.equal(promptBudgetForModel('cognitivecomputations/dolphin-mistral-24b-venice-edition', { CHAT_EXPLICIT_MAX_PROMPT_TOKENS: '16000' }), 16000);
  assert.equal(promptBudgetForModel('cognitivecomputations/dolphin-mistral-24b-venice-edition', { CHAT_EXPLICIT_MAX_PROMPT_TOKENS: '999999' }), 32000);
  // A model only listed by env gets the explicit budget; a model taken out of the list drops to the global one.
  assert.equal(promptBudgetForModel('x/custom-rp', { CHAT_MODELS_OPENROUTER: 'x/custom-rp' }), 24000);
  assert.equal(promptBudgetForModel('cognitivecomputations/dolphin-mistral-24b-venice-edition', { CHAT_MODELS_OPENROUTER: 'x/custom-rp' }), 6000);
  // Novita / ModelsLab unchanged.
  assert.equal(promptBudgetForModel('gryphe/mythomax-l2-13b', {}), 3000);
  assert.equal(promptBudgetForModel('uncensored-chat', {}), 6000);
  // Stheno is gone from Novita (404 MODEL_NOT_FOUND on every call).
  assert.ok(!DEFAULT_NOVITA_CHAT_MODELS.some((m) => /stheno/i.test(m)));
});

test('at 24k an explicit turn keeps memories and a long stretch of the conversation', () => {
  const fit = fitChatPrompt({ sections: chatSections(longCtx(), true), history: longHistory, finalUserMessage: 'Ari: more', budgetTokens: 24000 });
  assert.equal(fit.overBudget, false);
  assert.ok(fit.estimatedTokens <= 24000);
  const droppedMemory = fit.dropped.filter((d) => /^(memories|memories_older|memory_vault|life_story|user_facts|partner_facts)\b/.test(d));
  assert.deepEqual(droppedMemory, [], fit.dropped.join(', '));
  assert.ok(fit.historyKept >= 12, `history kept ${fit.historyKept}`);
});
