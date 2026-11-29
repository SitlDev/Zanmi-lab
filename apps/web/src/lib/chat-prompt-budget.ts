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
  // OpenRouter allowance ~4k prompt tokens on the current key.
  { match: 'unslopnemo', maxPromptTokens: 3500 },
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

/** The prompt budget for one model: min(global budget, model cap). */
export function promptBudgetForModel(model: string, env: Record<string, string | undefined> = process.env): number {
  const global = getChatMaxPromptTokens(env);
  const id = (model || '').toLowerCase();
  const cap = MODEL_PROMPT_TOKEN_CAPS.find((c) => id.includes(c.match));
  return cap ? Math.min(global, cap.maxPromptTokens) : global;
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
    growHistory(12);
    addOptional(2);
    growHistory(maxHistory);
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
