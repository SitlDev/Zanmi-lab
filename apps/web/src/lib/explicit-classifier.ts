/**
 * Second opinion on "is this chat turn explicit?" for the turns the word lists can't settle.
 *
 * The word lists (lib/explicit-context, lib/explicit-intent) catch clear wording. They miss euphemisms
 * ("I want you right now", "pull me closer and don't stop") and scenes that carry on without the words
 * that started them, so a sexual scene could flip between DeepSeek and Dolphin mid-scene, changing the
 * companion's voice and memory, and DeepSeek may tone the reply down instead of refusing outright.
 *
 * The classifier is asked only when ALL of these hold:
 *   - the user has explicit text unlocked (Zanmi+, admin or temporary premium),
 *   - the word lists said "not explicit",
 *   - the latest user message has a romantic/physical signal, OR an explicit scene was active a few
 *     turns back (outside the 8-message window the word lists read).
 * Everyday chat never pays for the call. It runs while the prompt is being built, so it adds little or
 * no time to the reply. Any error or timeout keeps the word-list answer.
 *
 * Model: Dolphin Venice Edition on OpenRouter (uncensored, ~0.9s median), Cydonia as OpenRouter-side
 * fallback. One word back, ~0.0001 cents a call.
 * Switch off with EXPLICIT_CLASSIFIER=off; timeout EXPLICIT_CLASSIFIER_TIMEOUT_MS (default 2500).
 */
import { containsExplicitWording } from './explicit-intent';
import { OPENROUTER_CHAT_COMPLETIONS_URL } from './chat-models';

type EnvLike = Record<string, string | undefined>;
type Msg = { role: string; content: string };

export const EXPLICIT_CLASSIFIER_MODELS = [
  'cognitivecomputations/dolphin-mistral-24b-venice-edition',
  'thedrummer/cydonia-24b-v4.1',
];
export const DEFAULT_EXPLICIT_CLASSIFIER_TIMEOUT_MS = 2500;

/** Romantic or physical wording that may or may not be sexual: worth a second opinion, never decisive alone. */
const SOFT_INTIMATE_SIGNAL = new RegExp(
  '\\b(?:' + [
    'kiss(?:es|ing|ed)?', 'lips', 'neck', 'bed(?:room)?', 'sheets', 'cuddl\\w*', 'touch(?:es|ing|ed)?', 'hold me', 'closer',
    'want you', 'need you', 'crav\\w+', 'desire', 'teas\\w+', 'naughty', 'frisky', 'sexy', 'steamy', 'spicy', 'hot(?:ter)?',
    'shower', 'bath', 'slowly', 'moan\\w*', 'bit(?:e|ing)', 'lick\\w*', 'taste', 'body', 'hips', 'thighs?', 'waist', 'skin',
    'on top', 'under(?:neath)? you', 'against the wall', 'all night', 'tonight', 'undo', 'unzip\\w*', 'unbutton\\w*',
    "don'?t stop", 'keep going', 'harder', 'faster', 'deeper',
  ].join('|') + ')\\b',
  'i',
);

const EXPLICIT_TAG = /\|\s*explicit\s*=\s*true/i;

/** The latest user message has a romantic/physical signal. */
export function hasSoftIntimateSignal(text: string | null | undefined): boolean {
  return SOFT_INTIMATE_SIGNAL.test(text || '');
}

/**
 * An explicit scene was active shortly before the 8-message window the word lists read
 * (messages 9-20 back), or the companion flagged an explicit photo in the last 20 messages.
 */
export function explicitSceneRecentlyActive(messages: Msg[]): boolean {
  const recent = messages.slice(-20);
  if (recent.some((m) => m.role === 'assistant' && EXPLICIT_TAG.test(m.content || ''))) return true;
  return recent
    .slice(0, Math.max(0, recent.length - 8))
    .some((m) => containsExplicitWording((m.content || '').replace(/\[[^\]]*\]/g, ' ')));
}

export function explicitClassifierEnabled(env: EnvLike = process.env): boolean {
  if (!env.OPENROUTER_API_KEY) return false;
  return !/^(off|false|0|no|disabled?)$/i.test((env.EXPLICIT_CLASSIFIER || '').trim());
}

/** Whether this turn should get the classifier's second opinion (see the file header). */
export function shouldAskExplicitClassifier(i: {
  unlocked: boolean;
  keywordExplicit: boolean;
  messages: Msg[];
  env?: EnvLike;
}): boolean {
  if (!i.unlocked || i.keywordExplicit) return false;
  if (!explicitClassifierEnabled(i.env || process.env)) return false;
  const lastUser = [...i.messages].reverse().find((m) => m.role === 'user');
  if (!lastUser) return false;
  return hasSoftIntimateSignal(lastUser.content) || explicitSceneRecentlyActive(i.messages);
}

const CLASSIFIER_SYSTEM =
  'You label messages in an 18+ companion chat app between consenting adults. ' +
  "Decide whether the USER's latest message asks for, starts or continues sexual or erotic content " +
  '(sexting, sexual roleplay, sex acts, arousal, nudity), reading it in the context of the conversation. ' +
  'Flirting, romance, kissing, cuddling and affection without sexual content are NORMAL. ' +
  'Reply with exactly one word: EXPLICIT or NORMAL.';

/** Short transcript for the classifier: the last 6 messages, each clipped, media tags removed. */
export function classifierTranscript(messages: Msg[]): string {
  const clip = (s: string) => {
    const t = (s || '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
    return t.length > 300 ? `${t.slice(0, 299)}…` : t;
  };
  const recent = messages.filter((m) => m.role === 'user' || m.role === 'assistant').slice(-6);
  const lastUserIdx = recent.map((m) => m.role).lastIndexOf('user');
  const lines = recent.map((m, idx) => `${idx === lastUserIdx ? 'USER (latest)' : m.role === 'user' ? 'USER' : 'COMPANION'}: ${clip(m.content)}`);
  return lines.join('\n');
}

/** Parse the one-word answer; null when it is neither. */
export function parseClassifierLabel(text: string | null | undefined): 'explicit' | 'normal' | null {
  const t = (text || '').trim().toUpperCase();
  if (/\bEXPLICIT\b/.test(t)) return 'explicit';
  if (/\bNORMAL\b/.test(t)) return 'normal';
  return null;
}

export interface ExplicitClassifierResult {
  /** null when the call failed, timed out or answered something else: keep the word-list result. */
  label: 'explicit' | 'normal' | null;
  model?: string;
  ms: number;
  reason?: string;
}

export async function classifyExplicitTurn(
  messages: Msg[],
  opts: { env?: EnvLike; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<ExplicitClassifierResult> {
  const env = opts.env || process.env;
  const fetchImpl = opts.fetchImpl || fetch;
  const started = Date.now();
  const done = (r: Omit<ExplicitClassifierResult, 'ms'>): ExplicitClassifierResult => ({ ...r, ms: Date.now() - started });
  const apiKey = env.OPENROUTER_API_KEY;
  if (!apiKey) return done({ label: null, reason: 'OPENROUTER_API_KEY not set' });
  const envTimeout = Number(env.EXPLICIT_CLASSIFIER_TIMEOUT_MS);
  const timeoutMs = opts.timeoutMs ?? (Number.isFinite(envTimeout) && envTimeout >= 500 ? envTimeout : DEFAULT_EXPLICIT_CLASSIFIER_TIMEOUT_MS);
  try {
    const res = await fetchImpl(OPENROUTER_CHAT_COMPLETIONS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://zanmi.app',
        'X-Title': 'Zanmi',
      },
      body: JSON.stringify({
        models: EXPLICIT_CLASSIFIER_MODELS, // OpenRouter tries these in order
        temperature: 0,
        max_tokens: 3,
        messages: [
          { role: 'system', content: CLASSIFIER_SYSTEM },
          { role: 'user', content: classifierTranscript(messages) },
        ],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return done({ label: null, reason: `HTTP ${res.status}` });
    const data: any = await res.json();
    const label = parseClassifierLabel(data?.choices?.[0]?.message?.content);
    return done({ label, model: data?.model, reason: label ? undefined : 'unparseable answer' });
  } catch (e: any) {
    return done({ label: null, reason: e?.name === 'TimeoutError' ? 'timeout' : (e?.message || 'error') });
  }
}
