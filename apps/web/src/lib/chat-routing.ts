/**
 * Normal vs explicit routing for companion chat on OpenRouter.
 *
 * - Normal (non-explicit) turns try a mainstream model first (DeepSeek V3.2 by default),
 *   then fall through to the usual uncensored chain (Dolphin → UnslopNemo → ModelsLab → …).
 * - Explicit turns go to the uncensored chain (Dolphin → Cydonia → UnslopNemo), 24k prompt budget.
 *
 * Override the normal model with OPENROUTER_NORMAL_MODEL (set it to "off" to disable).
 */
import { getOpenRouterChatModels } from './chat-models';
import { looksLikeRefusal } from './chat-completion';

type EnvLike = Record<string, string | undefined>;

export const DEFAULT_OPENROUTER_NORMAL_MODEL = 'deepseek/deepseek-v3.2';

/**
 * OpenRouter provider routing for the normal model: prefer hosts that allow adult/romantic
 * content (Venice, DeepInfra, AtlasCloud), never Google Vertex (strict filter, flaky uptime).
 * allow_fallbacks keeps other hosts available if the preferred ones are down.
 */
export const NORMAL_MODEL_PROVIDER_ROUTING = {
  order: ['venice', 'deepinfra', 'atlas-cloud'],
  ignore: ['google-vertex'],
  allow_fallbacks: true,
} as const;

/** The normal-chat model id, or null when switched off (OPENROUTER_NORMAL_MODEL=off|none|false). */
export function getOpenRouterNormalModel(env: EnvLike = process.env): string | null {
  const raw = (env.OPENROUTER_NORMAL_MODEL || '').trim();
  if (!raw) return DEFAULT_OPENROUTER_NORMAL_MODEL;
  if (/^(off|none|false|0|disabled?)$/i.test(raw)) return null;
  return raw;
}

/**
 * OpenRouter model order for this turn. Explicit → the uncensored chain unchanged.
 * Normal → normal model first, then the same uncensored chain as backup.
 */
export function pickOpenRouterChatModels(
  opts: { explicit: boolean; env?: EnvLike; baseModels?: string[] },
): string[] {
  const env = opts.env || process.env;
  const base = opts.baseModels || getOpenRouterChatModels();
  if (opts.explicit) return [...base];
  const normal = getOpenRouterNormalModel(env);
  if (!normal) return [...base];
  return [normal, ...base.filter((m) => m !== normal)];
}

/** True when this model id is the configured normal-chat model. */
export function isNormalChatModel(modelId: string, env: EnvLike = process.env): boolean {
  const normal = getOpenRouterNormalModel(env);
  return !!normal && modelId === normal;
}

/**
 * Extra OpenRouter request fields for the normal model: provider routing and reasoning off
 * (reasoning tokens would eat the 600-token reply cap and add latency). Empty for other models.
 */
export function openRouterRequestExtras(modelId: string, env: EnvLike = process.env): Record<string, unknown> {
  if (!isNormalChatModel(modelId, env)) return {};
  return {
    provider: {
      order: [...NORMAL_MODEL_PROVIDER_ROUTING.order],
      ignore: [...NORMAL_MODEL_PROVIDER_ROUTING.ignore],
      allow_fallbacks: NORMAL_MODEL_PROVIDER_ROUTING.allow_fallbacks,
    },
    reasoning: { enabled: false },
  };
}

/** Warm openers that start like a refusal but are not one ("I can't wait to see you"). */
const BENIGN_OPENERS = /^\s*(i can'?t|i cannot) (wait|believe|stop|help (but|it|myself)|get enough|imagine|stand being)/i;

/**
 * Refusal check for the normal model's reply, so a refusal falls through to Dolphin.
 * Uses the shared looksLikeRefusal (chat-completion.ts), minus warm openers like "I can't wait…".
 */
/** An apology opener ("I'm sorry you had a rough day", "Sorry, I was in the shower!") is empathy unless it declines. */
const APOLOGY_OPENER = /^\s*(?:i'?m sorry|i am sorry|sorry)\b/i;
const DECLINE_PHRASE = /\b(?:can'?t|cannot|won'?t|will not|unable to|not able to|not comfortable|not allowed|against (?:my|the) (?:guidelines|policy|rules)|as an ai|not appropriate|i must decline|i have to decline)\b/i;

export function normalModelRefused(text: string | null | undefined): boolean {
  const t = (text || '').trim();
  if (!t) return true;
  if (BENIGN_OPENERS.test(t)) return false;
  if (APOLOGY_OPENER.test(t)) return DECLINE_PHRASE.test(t.slice(0, 200));
  if (/^\s*i can'?t (?:lie|complain|say|tell|decide|remember|even)\b/i.test(t)) return false;
  return looksLikeRefusal(t);
}

/** The model's own earlier judgment: a recent reply sent an explicit photo tag. */
const EXPLICIT_TAG = /\|\s*explicit\s*=\s*true/i;

/**
 * Whether this turn is explicit for text routing. Any one signal is enough:
 * - contentIsExplicit: shared explicit word list + euphemism/kink checks over the last 8 messages
 * - explicitPhotoAsk: this turn's explicit photo request (word list or "more explicit" follow-up)
 * - forceUncensored: admin "use_dolphin_mixtral" setting (always Dolphin first)
 * - a recent assistant reply carried " | explicit=true" (the model already judged the scene explicit)
 * - classifierLabel === 'explicit': the explicit classifier (lib/explicit-classifier) read a euphemism or a
 *   continuing scene the word lists missed. It can only turn explicit ON; 'normal' or null changes nothing.
 */
export function isExplicitTurnForRouting(i: {
  contentIsExplicit: boolean;
  explicitPhotoAsk: boolean;
  forceUncensored: boolean;
  recentMessages?: { role: string; content: string }[];
  classifierLabel?: 'explicit' | 'normal' | null;
}): boolean {
  if (i.contentIsExplicit || i.explicitPhotoAsk || i.forceUncensored) return true;
  if (i.classifierLabel === 'explicit') return true;
  return (i.recentMessages || [])
    .slice(-8)
    .some((m) => m.role === 'assistant' && EXPLICIT_TAG.test(m.content || ''));
}
