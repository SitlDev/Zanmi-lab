/**
 * Token budget for the uncensored chat providers (OpenRouter → ModelsLab → Novita).
 *
 * Why: the full companion prompt is ~19–20k tokens. OpenRouter answered
 * `402 Prompt tokens limit exceeded` (allowance ~8–9k for Dolphin, ~4k for UnslopNemo),
 * ModelsLab `uncensored-chat` answers 400 "Invalid response format" once the prompt is
 * past ~11k tokens (it is an 8B Llama 3.1 finetune), and Novita Stheno has an 8k window.
 * Every turn fell through to Gemini.
 *
 * The fitter keeps the essentials (persona core, safety rules, tier/paywall rules, time
 * awareness, this turn's photo/intent directives and the newest messages) and trims
 * memories, older history and background detail until the request fits.
 */
import type { PromptSection } from '@zanmi/core/ai/compact-prompt';
import { isNormalChatModel } from './chat-routing';
import { getOpenRouterChatModels } from './chat-models';

export type { PromptSection };

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * Reply cap for companion chat on OpenRouter / ModelsLab / Novita. OpenRouter reserves
 * max_tokens × completion price against the key's remaining credit before a request runs,
 * so a smaller cap leaves more room for the prompt. Replies are 1–3 short sentences.
 */
export const CHAT_REPLY_MAX_TOKENS = 600;

/** Default max input (prompt) tokens per request. Override with CHAT_MAX_PROMPT_TOKENS. */
export const DEFAULT_CHAT_MAX_PROMPT_TOKENS = 6000;
const MIN_PROMPT_TOKENS = 1500;
const MAX_PROMPT_TOKENS = 32000;

/**
 * Per-model input caps (tokens) below the global budget, for models with small windows or
 * small provider allowances. Matched case-insensitively on a substring of the model id.
 */
export const MODEL_PROMPT_TOKEN_CAPS: ReadonlyArray<{ match: string; maxPromptTokens: number }> = [
  // Mistral-Nemo 12B finetune: answers well up to ~16k; the old 3.5k cap came from the key's credit
  // allowance (OpenRouter 402), which the 402 cascade now handles.
  { match: 'unslopnemo', maxPromptTokens: 12000 },
  // Novita L3 8B: 8k context; leave room for the 800-token reply.
  { match: 'stheno', maxPromptTokens: 6000 },
  // MythoMax L2 13B: 4k context.
  { match: 'mythomax', maxPromptTokens: 3000 },
  // ModelsLab uncensored-chat: 10.8k prompt tokens worked, ~11k+ returned 400; keep margin.
  { match: 'uncensored-chat', maxPromptTokens: 8000 },
];

/** Conservative estimate: ~3.5 chars per token (real prompts measure ~3.5–4), +4 per message. */
export function estimateTokens(text: string): number {
  return Math.ceil((text || '').length / 3.5);
}

export function estimateMessagesTokens(messages: ChatMessage[]): number {
  return messages.reduce((sum, m) => sum + estimateTokens(m.content) + 4, 0);
}

export function getChatMaxPromptTokens(env: Record<string, string | undefined> = process.env): number {
  const raw = Number.parseInt((env.CHAT_MAX_PROMPT_TOKENS || '').trim(), 10);
  if (!Number.isFinite(raw) || raw <= 0) return DEFAULT_CHAT_MAX_PROMPT_TOKENS;
  return Math.min(MAX_PROMPT_TOKENS, Math.max(MIN_PROMPT_TOKENS, raw));
}

/**
 * Prompt budget for the normal-chat model (DeepSeek V3.2: 164k context, $0.26/M input).
 * The 6k global budget exists because OpenRouter answered 402 for ~8–9k-token Dolphin prompts:
 * OpenRouter checks each request's estimated cost (input tokens + max_tokens) against an in-flight
 * budget that is a fraction of the account's credit balance. A 32k DeepSeek prompt costs ~$0.008,
 * so it fits once the balance is a few dollars; if it does not, the caller retries the same model
 * at 16k, then 12k, then the global budget (see isPromptBudgetError, nextPromptBudget). Override with CHAT_NORMAL_MAX_PROMPT_TOKENS.
 */
export const DEFAULT_NORMAL_MODEL_PROMPT_TOKENS = 32000;

export function getNormalModelPromptTokens(env: Record<string, string | undefined> = process.env): number {
  const raw = Number.parseInt((env.CHAT_NORMAL_MAX_PROMPT_TOKENS || '').trim(), 10);
  if (!Number.isFinite(raw) || raw <= 0) return DEFAULT_NORMAL_MODEL_PROMPT_TOKENS;
  return Math.min(MAX_PROMPT_TOKENS, Math.max(MIN_PROMPT_TOKENS, raw));
}

/**
 * Prompt budget for the uncensored OpenRouter models (Dolphin, Cydonia, UnslopNemo): the explicit-turn
 * chain and the normal model's backups. Dolphin Venice Edition has a 128k window at $0.20/M input, so a
 * 24k prompt costs about half a cent; the 6k cap only existed because of OpenRouter's in-flight credit
 * check (402), and a 402 now retries the same model at 16k, 12k, then 6k (nextPromptBudget).
 * 24k rather than DeepSeek's 32k: Mistral-Small-sized models lose track past ~24k and every extra
 * token adds prefill time. Override with CHAT_EXPLICIT_MAX_PROMPT_TOKENS.
 */
export const DEFAULT_UNCENSORED_MODEL_PROMPT_TOKENS = 24000;

export function getUncensoredModelPromptTokens(env: Record<string, string | undefined> = process.env): number {
  const raw = Number.parseInt((env.CHAT_EXPLICIT_MAX_PROMPT_TOKENS || '').trim(), 10);
  if (!Number.isFinite(raw) || raw <= 0) return DEFAULT_UNCENSORED_MODEL_PROMPT_TOKENS;
  return Math.min(MAX_PROMPT_TOKENS, Math.max(MIN_PROMPT_TOKENS, raw));
}

/** True for an OpenRouter refusal caused by the prompt's size or cost, so a smaller prompt may pass. */
export function isPromptBudgetError(status: number, body: string): boolean {
  const b = (body || '').toLowerCase();
  if (status === 402) return true;
  return status === 400 && /token[_ ]limit|prompt tokens limit|context[_ ]length|too many tokens|maximum context/.test(b);
}

/** Fallback budgets, largest first, when the normal model's larger prompt is refused (Ari: 32k -> 16k -> 12k -> 6k). */
export const NORMAL_MODEL_FALLBACK_PROMPT_TOKENS = [16000, 12000] as const;

/**
 * Next smaller budget to retry with after a budget refusal (OpenRouter 402 / token limit), or null.
 * Cascade: the model's budget (32k) -> 16k -> 12k -> global budget (6k).
 */
export function nextPromptBudget(current: number, env: Record<string, string | undefined> = process.env): number | null {
  const global = getChatMaxPromptTokens(env);
  const smaller = [...NORMAL_MODEL_FALLBACK_PROMPT_TOKENS, global].filter((b) => b < current);
  return smaller.length ? Math.max(...smaller) : null;
}

/**
 * The prompt budget for one model:
 *  - the normal-chat model (DeepSeek): CHAT_NORMAL_MAX_PROMPT_TOKENS (32k);
 *  - the uncensored OpenRouter chain (CHAT_MODELS_OPENROUTER, Dolphin first): CHAT_EXPLICIT_MAX_PROMPT_TOKENS
 *    (24k), lowered by the model's cap;
 *  - everything else (ModelsLab, Novita): min(global budget, model cap).
 */
export function promptBudgetForModel(model: string, env: Record<string, string | undefined> = process.env): number {
  if (isNormalChatModel(model, env)) return getNormalModelPromptTokens(env);
  const id = (model || '').toLowerCase();
  const cap = MODEL_PROMPT_TOKEN_CAPS.find((c) => id.includes(c.match));
  const isUncensoredOpenRouter = getOpenRouterChatModels(env).some((m) => m.toLowerCase() === id);
  const base = isUncensoredOpenRouter
    ? Math.max(getUncensoredModelPromptTokens(env), getChatMaxPromptTokens(env))
    : getChatMaxPromptTokens(env);
  return cap ? Math.min(base, cap.maxPromptTokens) : base;
}

export interface FitChatPromptInput {
  /** System prompt sections, in the order they should appear. */
  sections: PromptSection[];
  /** Prior turns (oldest → newest), excluding the final user message. */
  history: { role: 'user' | 'assistant'; content: string }[];
  /** Final user message (already including any per-turn tail directive). Always sent. */
  finalUserMessage: string;
  budgetTokens: number;
  /** Newest history messages always tried first (default 4). */
  minHistory?: number;
  /** Max history messages (default 24). */
  maxHistory?: number;
  /** Each history message is clipped to this many chars (default 700). */
  maxHistoryMessageChars?: number;
  /**
   * Fill all memory/background sections (the companion's own details, long-term memories, facts)
   * before growing history past `minHistory`. Default: on when the budget is 12k+ tokens, where older
   * messages still fit afterwards; small budgets keep the old order so a few memories don't crowd out
   * the recent conversation.
   */
  memoryFirst?: boolean;
}

export interface FitChatPromptResult {
  messages: ChatMessage[];
  estimatedTokens: number;
  /** Section keys dropped or trimmed, e.g. ["friends", "memories:12/40"]. */
  dropped: string[];
  historyKept: number;
  /** True when even the essentials + final message exceed the budget: skip this model. */
  overBudget: boolean;
}

const clipMessage = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

/**
 * Greedy fit. Order of inclusion:
 *   essentials → last `minHistory` messages → priority-1 sections → history up to 12 →
 *   priority-2 sections → history up to `maxHistory`.
 * List sections (items) keep their newest items first. History stays contiguous (newest kept).
 */
export function fitChatPrompt(input: FitChatPromptInput): FitChatPromptResult {
  const {
    sections,
    history,
    finalUserMessage,
    budgetTokens,
    minHistory = 4,
    maxHistory = 24,
    maxHistoryMessageChars = 700,
  } = input;
  const memoryFirst = input.memoryFirst ?? budgetTokens >= 12000;

  const hist = history
    .filter((m) => m && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: clipMessage(m.content, maxHistoryMessageChars) }));
  const histTokens = hist.map((m) => estimateTokens(m.content) + 4);

  // How many items (newest) of each section are included; -1 = whole text section included, 0 = excluded.
  const included = new Map<string, number>();
  const renderSection = (s: PromptSection, n: number): string => {
    if (!s.items) return s.text;
    const items = s.items.slice(Math.max(0, s.items.length - n));
    return `${s.text}\n${items.join('\n')}`;
  };
  const sectionCost = (s: PromptSection, n: number) => estimateTokens(renderSection(s, n)) + 1; // +1 for the separator

  let used = estimateTokens(finalUserMessage) + 4 + 4; // final user message + system message overhead
  for (const s of sections) {
    if (s.essential && s.text.trim()) {
      const n = s.items ? s.items.length : -1;
      included.set(s.key, n);
      used += sectionCost(s, n);
    }
  }
  const overBudget = used > budgetTokens;

  let historyKept = 0;
  const growHistory = (target: number) => {
    const limit = Math.min(target, hist.length);
    while (historyKept < limit) {
      const cost = histTokens[hist.length - 1 - historyKept];
      if (used + cost > budgetTokens) return;
      used += cost;
      historyKept += 1;
    }
  };

  const addOptional = (priority: 1 | 2) => {
    for (const s of sections) {
      if (s.essential || (s.priority ?? 2) !== priority || !s.text.trim()) continue;
      if (!s.items) {
        const cost = sectionCost(s, -1);
        if (used + cost <= budgetTokens) {
          included.set(s.key, -1);
          used += cost;
        }
        continue;
      }
      let n = 0;
      let cost = 0;
      while (n < s.items.length) {
        const next = sectionCost(s, n + 1);
        if (used + next > budgetTokens) break;
        n += 1;
        cost = next;
      }
      if (n > 0) {
        included.set(s.key, n);
        used += cost;
      }
    }
  };

  if (!overBudget) {
    growHistory(minHistory);
    addOptional(1);
    if (memoryFirst) {
      addOptional(2);
      growHistory(maxHistory);
    } else {
      growHistory(12);
      addOptional(2);
      growHistory(maxHistory);
    }
  }

  const dropped: string[] = [];
  const parts: string[] = [];
  for (const s of sections) {
    if (!s.text.trim()) continue;
    const n = included.get(s.key);
    if (n === undefined || n === 0) {
      dropped.push(s.key);
      continue;
    }
    if (s.items && n < s.items.length) dropped.push(`${s.key}:${n}/${s.items.length}`);
    parts.push(renderSection(s, n));
  }

  const messages: ChatMessage[] = [
    { role: 'system', content: parts.join('\n\n') },
    ...hist.slice(hist.length - historyKept),
    { role: 'user', content: finalUserMessage },
  ];
  return {
    messages,
    estimatedTokens: estimateMessagesTokens(messages),
    dropped,
    historyKept,
    overBudget,
  };
}
