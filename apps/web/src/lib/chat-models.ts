/**
 * Shared uncensored chat model cascade for companion replies, memory summaries,
 * and explicit image-prompt expansion.
 *
 * Override with comma-separated env vars (no spaces required):
 *   CHAT_MODELS_OPENROUTER=id1,id2,id3
 *   CHAT_MODELS_NOVITA=id1,id2
 *
 * Defaults verified against live OpenRouter / Novita model pages (Dec 2026).
 * Order: Dolphin → Cydonia → UnslopNemo (OpenRouter) → ModelsLab → Novita → Gemini (caller).
 * Per-model prompt (input) token caps live in ./chat-prompt-budget.ts.
 */

export const DEFAULT_OPENROUTER_CHAT_MODELS = [
  // Primary — Venice-hosted Dolphin Venice Edition (uncensored)
  'cognitivecomputations/dolphin-mistral-24b-venice-edition',
  // (Sao10K Euryale 70B removed Oct 2026 — OpenRouter now returns 404 for it.)
  // (Hermes 4 70B: no OpenRouter provider since Oct 9 2026, so not used.)
  // Backup — Cydonia 24B v4.1 (TheDrummer roleplay finetune of Mistral Small, same size class as
  // Dolphin): 131k context, Parasail, $0.30/M in, $0.50/M out (OpenRouter page, Dec 7 2026).
  'thedrummer/cydonia-24b-v4.1',
  // Last OpenRouter backup — UnslopNemo 12B (uncensored Mistral-Nemo finetune), Parasail upstream.
  // Smaller model; capped at 12k prompt tokens in chat-prompt-budget.ts.
  'thedrummer/unslopnemo-12b',
] as const;

export const DEFAULT_NOVITA_CHAT_MODELS = [
  // (Stheno L3 8B removed Dec 2026 — Novita answers 404 MODEL_NOT_FOUND for it on every call.)
  // MythoMax — classic RP; may 429 under load but is listed and reachable
  'gryphe/mythomax-l2-13b',
] as const;

/** Prefer the documented OpenAI-compatible base (v3 path still works for some models). */
export const NOVITA_CHAT_COMPLETIONS_URL =
  'https://api.novita.ai/openai/v1/chat/completions';

export const OPENROUTER_CHAT_COMPLETIONS_URL =
  'https://openrouter.ai/api/v1/chat/completions';

function parseCommaList(raw: string | undefined): string[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getOpenRouterChatModels(env: Record<string, string | undefined> = process.env): string[] {
  const fromEnv = parseCommaList(env.CHAT_MODELS_OPENROUTER);
  return fromEnv.length > 0 ? fromEnv : [...DEFAULT_OPENROUTER_CHAT_MODELS];
}

export function getNovitaChatModels(): string[] {
  const fromEnv = parseCommaList(process.env.CHAT_MODELS_NOVITA);
  return fromEnv.length > 0 ? fromEnv : [...DEFAULT_NOVITA_CHAT_MODELS];
}

/** 404/403 mean the model is gone or forbidden — skip immediately, never retry. */
export function isPermanentModelHttpError(status: number): boolean {
  return status === 404 || status === 403;
}

export function logChatModelAnswered(
  surface: string,
  provider: 'modelslab' | 'openrouter' | 'novita' | 'gemini' | 'cohere',
  modelId: string
): void {
  console.log(`[${surface}] Answered by ${provider} model: ${modelId}`);
}

// ── ModelsLab (2nd, after OpenRouter) ────────────────────────────────────────────────────────
/** ModelsLab OpenAI-compatible LLM endpoint; same MODELSLAB_API_KEY as images (Bearer auth). */
export const MODELSLAB_CHAT_COMPLETIONS_URL =
  'https://modelslab.com/api/v7/llm/chat/completions';

/** ModelsLab self-hosted uncensored model (no third-party moderation layer). */
export const DEFAULT_MODELSLAB_CHAT_MODELS = ['uncensored-chat'] as const;

export function getModelsLabChatModels(): string[] {
  const fromEnv = parseCommaList(process.env.CHAT_MODELS_MODELSLAB);
  return fromEnv.length > 0 ? fromEnv : [...DEFAULT_MODELSLAB_CHAT_MODELS];
}

/** Per-request timeout so a dead provider fails fast (override CHAT_PROVIDER_TIMEOUT_MS). */
export function getChatProviderTimeoutMs(): number {
  const n = Number(process.env.CHAT_PROVIDER_TIMEOUT_MS);
  return Number.isFinite(n) && n >= 3000 ? n : 25000;
}

/** 401 = key revoked/invalid: every model on that provider will fail too, so skip the provider. */
export function isAuthHttpError(status: number): boolean {
  return status === 401;
}

export type ChatProviderId = 'modelslab' | 'openrouter' | 'novita' | 'gemini' | 'cohere' | 'openai';
type EnvLike = Record<string, string | undefined>;

/** Ordered uncensored cascade: OpenRouter → ModelsLab → Novita → Gemini, keeping only configured ones. */
export function getChatProviderOrder(env: EnvLike = process.env): ChatProviderId[] {
  const order: ChatProviderId[] = [];
  if (env.OPENROUTER_API_KEY) order.push('openrouter');
  if (env.MODELSLAB_API_KEY && env.CHAT_DISABLE_MODELSLAB !== 'true') order.push('modelslab');
  if (env.NOVITA_API_KEY) order.push('novita');
  if (env.GEMINI_API_KEY) order.push('gemini');
  return order;
}

/** First provider to try; falls back to the caller's provider (or gemini) when none are configured. */
export function initialChatProvider(env: EnvLike = process.env, callerProvider?: string): string {
  return getChatProviderOrder(env)[0] || callerProvider || 'gemini';
}

/** Provider to try after `current` failed, or null when nothing is left. */
export function nextChatProvider(current: string, env: EnvLike = process.env): ChatProviderId | null {
  const order = getChatProviderOrder(env);
  const idx = order.indexOf(current as ChatProviderId);
  if (idx >= 0 && idx < order.length - 1) return order[idx + 1];
  if (current !== 'cohere' && current !== 'openai' && env.COHERE_API_KEY) return 'cohere';
  if (current !== 'openai' && env.OPENAI_API_KEY) return 'openai';
  return null;
}
