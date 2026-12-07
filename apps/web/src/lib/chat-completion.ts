/**
 * One-shot text completion that walks the SAME provider chain the companion chat uses
 * (OpenRouter → ModelsLab uncensored-chat → Novita → Gemini → Cohere), with the same
 * per-request timeout (CHAT_PROVIDER_TIMEOUT_MS), 401 = skip the whole provider, and
 * 404/403 = skip that model. OpenAI is deliberately NOT used, so callers (e.g. memoir
 * generation) never depend on OPENAI_API_KEY.
 *
 * For background/system jobs (memoirs, summaries). Companion chat keeps its own richer loop
 * in actions/chat.ts; both read provider order, models, URLs and timeouts from chat-models.ts.
 */
import {
  getChatProviderTimeoutMs,
  getModelsLabChatModels,
  getNovitaChatModels,
  getOpenRouterChatModels,
  initialChatProvider,
  isAuthHttpError,
  isPermanentModelHttpError,
  logChatModelAnswered,
  MODELSLAB_CHAT_COMPLETIONS_URL,
  nextChatProvider,
  NOVITA_CHAT_COMPLETIONS_URL,
  OPENROUTER_CHAT_COMPLETIONS_URL,
} from './chat-models';
import { pickOpenRouterChatModels, openRouterRequestExtras } from './chat-routing';

type EnvLike = Record<string, string | undefined>;

export type ChainSurface =
  | 'Memoir AI'
  | 'ImageSafety'
  | 'Memory AI'
  | 'Outreach AI'
  | 'Reminder AI'
  | 'Voice Greeting'
  | 'Voice Call'
  | 'Email Translate'
  | 'Language Detect'
  | 'Prompt Director'
  | 'Prompt Generator'
  | 'Admin Translate'
  | 'Backstory AI'
  | 'Profile Facts';

export type ChainProviderId = 'openrouter' | 'modelslab' | 'novita' | 'gemini' | 'cohere';

/** Gemini model used by the chain's Gemini step (also shown on /admin/models). */
export const CHAIN_GEMINI_MODEL = 'gemini-2.5-flash';

export interface ChainCompletionInput {
  system: string;
  /** Optional user turn; when omitted, the system prompt alone drives the reply. */
  user?: string;
  temperature?: number;
  maxTokens?: number;
  surface: ChainSurface;
  /** Per-request timeout in ms (default CHAT_PROVIDER_TIMEOUT_MS). */
  timeoutMs?: number;
  /** Overall budget in ms across every provider/model; once spent, the chain stops and returns null. */
  deadlineMs?: number;
  /** Try at most this many models per provider (default: all). */
  maxModelsPerProvider?: number;
  /** Reject a reply (e.g. unparseable) so the chain moves on to the next model/provider. */
  accept?: (content: string) => boolean;
  /** Providers to leave out (e.g. the voice call already streamed from OpenRouter and only needs the rest). */
  skipProviders?: ChainProviderId[];
  /**
   * Keep at least this many ms for a later provider (Prompt Director: Gemini).
   * Earlier providers are skipped once the remaining budget would starve it.
   */
  reserveForProvider?: { id: ChainProviderId; ms: number };
  /**
   * Try the normal-chat model (DeepSeek V3.2, OPENROUTER_NORMAL_MODEL) first on OpenRouter, then the usual
   * uncensored models. For non-explicit background work such as memory summaries.
   */
  preferNormalModel?: boolean;
}

export interface ChainCompletionResult {
  content: string;
  provider: ChainProviderId;
  model: string;
}

export interface ChainDeps {
  env?: EnvLike;
  fetchImpl?: typeof fetch;
  /** Gemini call, injectable for tests. Returns text or null. */
  geminiImpl?: (apiKey: string, system: string, user: string | undefined, temperature: number, maxTokens: number, timeoutMs?: number) => Promise<string | null>;
}

/** Providers this helper will try, in the chat's order. Never includes OpenAI. */
export function getChainProviders(env: EnvLike = process.env): string[] {
  const out: string[] = [];
  let p: string | null = initialChatProvider(env);
  const seen = new Set<string>();
  while (p && !seen.has(p) && p !== 'openai') {
    seen.add(p);
    if (p === 'gemini' && !env.GEMINI_API_KEY) break; // initialChatProvider defaults to gemini when nothing is set
    out.push(p);
    p = nextChatProvider(p, env);
  }
  return out;
}

async function defaultGemini(apiKey: string, system: string, user: string | undefined, temperature: number, maxTokens: number, timeoutMs?: number): Promise<string | null> {
  const { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } = await import('@google/generative-ai');
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: CHAIN_GEMINI_MODEL,
    systemInstruction: system,
    safetySettings: [
      { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    ],
    generationConfig: { temperature, maxOutputTokens: maxTokens },
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const result = await Promise.race([
    model.generateContent(user || 'Write it now.'),
    new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new Error('Gemini timeout')), timeoutMs ?? getChatProviderTimeoutMs()); }),
  ]).finally(() => { if (timer) clearTimeout(timer); });
  const text = result.response.text().trim();
  return text || null;
}

/**
 * Returns the first non-empty completion from the chat provider chain, or null if every
 * configured provider failed. Errors are logged (never keys); the caller decides what to show.
 */
export async function completeWithChatChain(
  input: ChainCompletionInput,
  deps: ChainDeps = {}
): Promise<ChainCompletionResult | null> {
  const env = deps.env || process.env;
  const fetchImpl = deps.fetchImpl || fetch;
  const temperature = input.temperature ?? 0.8;
  const maxTokens = input.maxTokens ?? 800;
  const tag = `[${input.surface}]`;
  const messages: { role: string; content: string }[] = [{ role: 'system', content: input.system }];
  if (input.user) messages.push({ role: 'user', content: input.user });

  const perRequestMs = input.timeoutMs && input.timeoutMs > 0 ? input.timeoutMs : getChatProviderTimeoutMs();
  const deadlineAt = input.deadlineMs && input.deadlineMs > 0 ? Date.now() + input.deadlineMs : Infinity;
  /** ms left for the next request (capped at the per-request timeout); <= 0 means the budget is spent. */
  const budget = () => Math.min(perRequestMs, deadlineAt - Date.now());
  const accept = input.accept || (() => true);

  const skip = new Set<string>(input.skipProviders || []);
  const providers = getChainProviders(env).filter((p) => !skip.has(p));
  if (providers.length === 0) {
    console.error(`${tag} No chat provider configured (OpenRouter/ModelsLab/Novita/Gemini/Cohere)`);
    return null;
  }
  const reserved = input.reserveForProvider;
  const reservedStillAhead = (fromIdx: number) =>
    !!reserved && providers.slice(fromIdx).includes(reserved.id);

  for (let pi = 0; pi < providers.length; pi++) {
    const provider = providers[pi];
    if (budget() <= 0) {
      console.warn(`${tag} Time budget spent before ${provider}`);
      break;
    }
    if (
      reserved &&
      provider !== reserved.id &&
      reservedStillAhead(pi) &&
      deadlineAt - Date.now() <= reserved.ms
    ) {
      console.warn(`${tag} Skipping ${provider} to reserve ${reserved.ms}ms for ${reserved.id}`);
      continue;
    }
    try {
      if (provider === 'openrouter' || provider === 'modelslab' || provider === 'novita') {
        const apiKey = provider === 'openrouter' ? env.OPENROUTER_API_KEY : provider === 'modelslab' ? env.MODELSLAB_API_KEY : env.NOVITA_API_KEY;
        if (!apiKey) continue;
        const url = provider === 'openrouter' ? OPENROUTER_CHAT_COMPLETIONS_URL : provider === 'modelslab' ? MODELSLAB_CHAT_COMPLETIONS_URL : NOVITA_CHAT_COMPLETIONS_URL;
        const models = provider === 'openrouter'
          ? (input.preferNormalModel ? pickOpenRouterChatModels({ explicit: false, env }) : getOpenRouterChatModels())
          : provider === 'modelslab' ? getModelsLabChatModels() : getNovitaChatModels();
        const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
        if (provider === 'openrouter') {
          headers['HTTP-Referer'] = 'https://zanmi.app';
          headers['X-Title'] = 'Zanmi';
        }
        const tryModels = input.maxModelsPerProvider && input.maxModelsPerProvider > 0 ? models.slice(0, input.maxModelsPerProvider) : models;
        for (const modelId of tryModels) {
          const left = budget();
          if (left <= 0) break;
          try {
            const res = await fetchImpl(url, {
              method: 'POST',
              signal: AbortSignal.timeout(left),
              headers,
              body: JSON.stringify({ model: modelId, messages, temperature, max_tokens: maxTokens, ...(provider === 'openrouter' ? openRouterRequestExtras(modelId, env) : {}) }),
            });
            if (!res.ok) {
              const errTxt = await res.text().catch(() => '');
              console.warn(`${tag} ${provider} ${modelId} HTTP ${res.status}: ${errTxt.slice(0, 120)}`);
              if (isAuthHttpError(res.status)) break; // key invalid: skip the whole provider
              if (isPermanentModelHttpError(res.status)) console.warn(`${tag} Skipping dead ${provider} model ${modelId}`);
              continue;
            }
            const data: any = await res.json();
            if (data?.error) {
              console.warn(`${tag} ${provider} ${modelId} API error: ${JSON.stringify(data.error).slice(0, 120)}`);
              continue;
            }
            const content = data?.choices?.[0]?.message?.content?.trim();
            if (content && !accept(content)) {
              console.warn(`${tag} ${provider} ${modelId} reply rejected (unusable)`);
              continue;
            }
            if (content) {
              logChatModelAnswered(input.surface, provider, modelId);
              return { content, provider, model: modelId };
            }
            console.warn(`${tag} ${provider} ${modelId} returned empty content`);
          } catch (e: any) {
            console.warn(`${tag} ${provider} ${modelId} exception: ${e?.message || 'unknown error'}`);
          }
        }
      } else if (provider === 'gemini') {
        if (!env.GEMINI_API_KEY) continue;
        const text = await (deps.geminiImpl || defaultGemini)(env.GEMINI_API_KEY, input.system, input.user, temperature, maxTokens, budget());
        if (text && !accept(text)) {
          console.warn(`${tag} gemini reply rejected (unusable)`);
          continue;
        }
        if (text) {
          logChatModelAnswered(input.surface, 'gemini', CHAIN_GEMINI_MODEL);
          return { content: text, provider: 'gemini', model: CHAIN_GEMINI_MODEL };
        }
        console.warn(`${tag} gemini returned empty content`);
      } else if (provider === 'cohere') {
        if (!env.COHERE_API_KEY) continue;
        const res = await fetchImpl('https://api.cohere.ai/v1/chat', {
          method: 'POST',
          signal: AbortSignal.timeout(Math.max(1, budget())),
          headers: { Authorization: `Bearer ${env.COHERE_API_KEY}`, 'Content-Type': 'application/json', 'Request-Source': 'virtual-heart-zanmi' },
          body: JSON.stringify({ preamble: input.system, message: input.user || 'Write it now.', temperature, max_tokens: maxTokens }),
        });
        if (!res.ok) {
          console.warn(`${tag} cohere HTTP ${res.status}`);
          continue;
        }
        const data: any = await res.json();
        const text = typeof data?.text === 'string' ? data.text.trim() : '';
        if (text && !accept(text)) {
          console.warn(`${tag} cohere reply rejected (unusable)`);
          continue;
        }
        if (text) {
          logChatModelAnswered(input.surface, 'cohere', 'cohere-chat');
          return { content: text, provider: 'cohere', model: 'cohere-chat' };
        }
      }
    } catch (e: any) {
      console.warn(`${tag} provider ${provider} failed: ${e?.message || e}`);
    }
  }
  console.error(`${tag} All chat providers failed`);
  return null;
}

/**
 * Pulls the first JSON object out of a model reply (tolerates ```json fences and short preambles).
 * Returns null when there is no parseable object, so callers can use it in `accept`.
 */
export function parseJsonObject<T = any>(text: string | null | undefined): T | null {
  if (!text) return null;
  const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
  try {
    const v = JSON.parse(clean);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as T) : null;
  } catch {
    // fall through to the first {...} block
  }
  const match = clean.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const v = JSON.parse(match[0]);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as T) : null;
  } catch {
    return null;
  }
}

/** True for short "I can't help with that" style replies, so prompt helpers move on to the next model. */
export function looksLikeRefusal(text: string): boolean {
  const head = text.trim().slice(0, 160).toLowerCase();
  return /^(i'?m sorry|sorry,|i can'?t|i cannot|i won'?t|i am unable|i'?m unable|as an ai)/.test(head);
}
