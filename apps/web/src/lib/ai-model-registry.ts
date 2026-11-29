/**
 * One list of every AI model Zanmi uses, for the admin "AI Models" page (/admin/models).
 *
 * Text models come straight from the live chain config (chat-models.ts / chat-completion.ts), so the
 * order shown is the order the code really tries. Safety models come from the safety modules' own
 * constants. Image, video, vision and voice entries mirror the ids in the code paths named in `source`.
 *
 * Only says whether each API key is set (true/false). Never returns key values.
 */
import {
  getModelsLabChatModels,
  getNovitaChatModels,
  getOpenRouterChatModels,
} from './chat-models';
import { CHAIN_GEMINI_MODEL } from './chat-completion';
import { getOpenRouterNormalModel } from './chat-routing';
import { AGE_CHECK_MODELS } from './explicit-age-check';
import { RECHECK_MODELS } from './minor-history-recheck';
import { EXPLICIT_MODELSLAB_MODEL_IDS } from './explicit-image-retry';

type EnvLike = Record<string, string | undefined>;

export type ModelGroup =
  | 'Text (chat + helpers)'
  | 'Safety checks'
  | 'Image generation'
  | 'Video generation'
  | 'Vision (reading images)'
  | 'Voice';

export type ModelEntry = {
  group: ModelGroup;
  provider: string;
  modelId: string;
  jobs: string[];
  /** 1-based position in that group's fallback order; null when not part of an ordered chain. */
  order: number | null;
  /** Env var names that must be set (any one of each inner list). Names only, never values. */
  keyEnv: string[];
  keyConfigured: boolean;
  /** False when the provider is switched off or not reachable in the current order. */
  active: boolean;
  source: string;
  note?: string;
};

/** Every job that goes through the text chain (OpenRouter first, then the next providers). */
export const TEXT_CHAIN_JOBS = [
  'Companion chat replies',
  'Memoirs / diary entries',
  'Memory summaries + memory extraction',
  'Image-prompt writing (Prompt Director, explicit prompt expansion)',
  'Image prompt safety classifier',
  'Companion outreach messages',
  'Reminder messages',
  'Voice call replies + first greeting',
  'Email translation',
  'Language detection',
  'Admin translations',
  'Companion backstories',
  'User profile facts',
];

/** Venice image models, in the order chat.ts tries them. */
export const VENICE_IMAGE_MODELS = ['pony-realism', 'fluently-xl', 'lustify-sdxl'];
/** DeepInfra image models, in the order chat.ts tries them. */
export const DEEPINFRA_IMAGE_MODELS = ['run-diffusion/Juggernaut-Flux', 'black-forest-labs/FLUX-1-schnell', 'black-forest-labs/FLUX-1-dev'];
/** ModelsLab non-explicit (lifestyle) image models, in the order chat.ts tries them. */
const MODELSLAB_LIFESTYLE_IMAGE_MODELS = ['juggernaut-xl-ragnarok-by-rundiffusion', 'cyberrealistic', 'realistic-vision-v51'];

function has(env: EnvLike, ...names: string[]): boolean {
  return names.some((n) => !!(env[n] && String(env[n]).trim()));
}

export function getAiModelRegistry(env: EnvLike = process.env, opts: { elevenlabsModelId?: string } = {}): ModelEntry[] {
  const rows: ModelEntry[] = [];
  const chainSrc = 'lib/chat-completion.ts + actions/chat.ts (main chat)';

  // ── Text chain, in the real try order ────────────────────────────────────────
  let pos = 0;
  const textRow = (provider: string, modelId: string, keyEnv: string[], active: boolean, note?: string, jobs = TEXT_CHAIN_JOBS) => {
    const configured = has(env, ...keyEnv);
    rows.push({
      group: 'Text (chat + helpers)',
      provider,
      modelId,
      jobs,
      order: configured && active ? ++pos : null,
      keyEnv,
      keyConfigured: configured,
      active,
      source: chainSrc,
      note,
    });
  };
  // Normal (non-explicit) companion chat tries this first; explicit chat and helper jobs start at Dolphin.
  const normalModel = getOpenRouterNormalModel(env);
  if (normalModel) {
    textRow('OpenRouter', normalModel, ['OPENROUTER_API_KEY'], true,
      'First for normal chat only (OPENROUTER_NORMAL_MODEL). Prefers Venice/DeepInfra/AtlasCloud hosts, reasoning off. Refusal/error/timeout falls back to Dolphin',
      ['normal chat (non-explicit)']);
  }
  const or = getOpenRouterChatModels().filter((m) => m !== normalModel);
  or.forEach((m, i) => textRow('OpenRouter', m, ['OPENROUTER_API_KEY'], true,
    i === 0 ? (normalModel ? 'First choice for explicit chat + helper jobs; backup for normal chat' : 'Default first choice') : 'Backup on OpenRouter'));
  getModelsLabChatModels().forEach((m) =>
    textRow('ModelsLab', m, ['MODELSLAB_API_KEY'], env.CHAT_DISABLE_MODELSLAB !== 'true',
      env.CHAT_DISABLE_MODELSLAB === 'true' ? 'Switched off (CHAT_DISABLE_MODELSLAB=true)' : undefined));
  getNovitaChatModels().forEach((m) => textRow('Novita', m, ['NOVITA_API_KEY'], true));
  textRow('Google Gemini', CHAIN_GEMINI_MODEL, ['GEMINI_API_KEY'], true);
  textRow('Cohere', 'command-r-plus-08-2024 (chat) / Cohere default (helpers)', ['COHERE_API_KEY'], true);
  textRow('OpenAI', 'gpt-4o (chat) / gpt-4o-mini (voice call)', ['OPENAI_API_KEY'], true,
    'Last resort, companion chat and voice calls only; helper jobs never use OpenAI',
    ['Companion chat replies (last resort)', 'Voice call replies (last resort)']);

  // ── Safety (fail closed) ─────────────────────────────────────────────────────
  AGE_CHECK_MODELS.forEach((m, i) => rows.push({
    group: 'Safety checks', provider: 'OpenRouter', modelId: m,
    jobs: ['Explicit image age check (looks 18+?)', 'Output image scan for minors / gore'],
    order: i + 1, keyEnv: ['OPENROUTER_API_KEY'], keyConfigured: has(env, 'OPENROUTER_API_KEY'), active: true,
    source: 'lib/explicit-age-check.ts, lib/output-minor-scan.ts', note: 'Fails closed: no answer = image blocked',
  }));
  RECHECK_MODELS.forEach((m, i) => rows.push({
    group: 'Safety checks', provider: 'OpenRouter', modelId: m,
    jobs: ['Chat history re-check for minors before explicit images'],
    order: i + 1, keyEnv: ['OPENROUTER_API_KEY'], keyConfigured: has(env, 'OPENROUTER_API_KEY'), active: true,
    source: 'lib/minor-history-recheck.ts', note: 'Fails closed',
  }));

  // ── Image generation ─────────────────────────────────────────────────────────
  const img = (provider: string, modelId: string, jobs: string[], keyEnv: string[], source: string, ord: number | null = null, note?: string) =>
    rows.push({ group: 'Image generation', provider, modelId, jobs, order: ord, keyEnv, keyConfigured: has(env, ...keyEnv), active: true, source, note });
  const explicitOrder = ['flux-nsfw-unlocked-v-2-0-fp16', 'cyberrealistic-pony', 'juggernaut-xl-ragnarok-by-rundiffusion']
    .filter((id) => (EXPLICIT_MODELSLAB_MODEL_IDS as readonly string[]).includes(id));
  explicitOrder.forEach((m, i) => img('ModelsLab', m, ['Explicit companion photos (Zanmi+)'], ['MODELSLAB_API_KEY'], 'actions/chat.ts (explicitModelsLabModels)', i + 1, i === 0 ? 'Primary image engine (Flux NSFW Unlocked v2)' : undefined));
  MODELSLAB_LIFESTYLE_IMAGE_MODELS.forEach((m, i) => img('ModelsLab', m, ['Everyday companion photos'], ['MODELSLAB_API_KEY'], 'actions/chat.ts (lifestyleModelsLabModels)', i + 1, 'ModelsLab safety_checker off (#100 overlay false-positives); acceptGeneratedPhotoUrl still rejects a stamped overlay'));
  img('Google Gemini', 'imagen-4.0-fast-generate-001', ['Everyday companion photos (first 20 lifetime, then backup)'], ['GEMINI_API_KEY', 'GOOGLE_AI_STUDIO_KEY', 'GOOGLE_API_KEY'], 'actions/chat.ts (gemini)', 1, 'Gemini-first for each user\'s first 20 lifetime photos');
  img('Novita', 'photorealism stack (Realistic Vision, epiCRealism, Pony XL…)', ['Companion photos (backup engine)'], ['NOVITA_API_KEY'], 'actions/chat.ts (novitaModelStack)', null, 'Admin can pick a preferred checkpoint');
  img('fal', 'fal-ai/flux-realism', ['Avatars, showcase images, photo backup'], ['FAL_KEY', 'FAL_AI_KEY'], 'actions/avatar.ts, actions/chat.ts');
  img('fal', 'fal-ai/flux-pulid', ['Face-matched photos, character sheet fallback'], ['FAL_KEY', 'FAL_AI_KEY'], 'actions/chat.ts, actions/character-sheet.ts');
  img('fal', 'fal-ai/flux/schnell', ['Fast photo backup'], ['FAL_KEY', 'FAL_AI_KEY'], 'actions/chat.ts');
  img('fal', 'fal-ai/face-swap', ['Keep the companion face consistent'], ['FAL_KEY', 'FAL_AI_KEY'], 'actions/chat.ts');
  img('Higgsfield', 'higgsfield-ai/soul/v2/image-to-image', ['Character sheet panels'], ['HIGGSFIELD_API_KEY', 'HIGGSFIELD_API_KEY_ID'], 'actions/character-sheet.ts', 1);
  VENICE_IMAGE_MODELS.forEach((m, i) => img('Venice', m, ['Photo backup engine'], ['VENICE_API_KEY'], 'actions/chat.ts', i + 1));
  DEEPINFRA_IMAGE_MODELS.forEach((m, i) => img('DeepInfra', m, ['Photo backup engine'], ['DEEPINFRA_API_KEY'], 'actions/chat.ts', i + 1));
  ['fast-flux-schnell', 'sdxl1.0-txt2img', 'sdxl1.0-dreamshaper'].forEach((m, i) => img('Segmind', m, ['Photo backup engine'], ['SEGMIND_API_KEY'], 'actions/chat.ts (segmindModels)', i + 1));
  img('RunPod', 'Custom endpoints (CyberRealistic, Pony, RealitiesEdge, ComfyUI)', ['Photo backup engine'], ['RUNPOD_API_KEY'], 'actions/chat.ts');
  img('Civitai', 'Civitai workflows', ['Photo backup engine'], ['CIVITAI_API_KEY'], 'actions/chat.ts');
  img('Prodia', 'sd_xl_base_1.0', ['Photo backup engine'], ['PRODIA_API_KEY'], 'actions/chat.ts');

  // ── Video ────────────────────────────────────────────────────────────────────
  rows.push({
    group: 'Video generation', provider: 'fal',
    modelId: (env.FAL_VIDEO_MODEL || 'fal-ai/minimax/hailuo-02/standard/image-to-video').trim(),
    jobs: ['Companion video clips (image to video)'], order: 1, keyEnv: ['FAL_KEY', 'FAL_AI_KEY'],
    keyConfigured: has(env, 'FAL_KEY', 'FAL_AI_KEY'), active: true, source: 'lib/media-jobs.ts',
  });
  rows.push({
    group: 'Video generation', provider: 'Novita', modelId: 'hunyuan-video / SVD-XT',
    jobs: ['Video backup'], order: 2, keyEnv: ['NOVITA_API_KEY'], keyConfigured: has(env, 'NOVITA_API_KEY'), active: true, source: 'actions/chat.ts',
  });

  // ── Vision ───────────────────────────────────────────────────────────────────
  rows.push({
    group: 'Vision (reading images)', provider: 'Google Gemini', modelId: 'gemini-2.5-flash',
    jobs: ['Read photos users send', 'Avatar look / visual DNA', 'Couple photo head check', 'Live call camera frames'],
    order: null, keyEnv: ['GEMINI_API_KEY'], keyConfigured: has(env, 'GEMINI_API_KEY'), active: true, source: 'actions/chat.ts',
    note: 'Not on the text chain (needs a vision model)',
  });

  // ── Voice ────────────────────────────────────────────────────────────────────
  const voice = (provider: string, modelId: string, jobs: string[], keyEnv: string[], source: string, ord: number | null) =>
    rows.push({ group: 'Voice', provider, modelId, jobs, order: ord, keyEnv, keyConfigured: has(env, ...keyEnv), active: true, source });
  voice('ElevenLabs', opts.elevenlabsModelId || 'eleven_turbo_v2_5', ['Voice notes (TTS)'], ['ELEVENLABS_API_KEY'], 'actions/voice.ts', 1);
  voice('OpenAI', 'tts-1', ['Voice note backup (TTS)'], ['OPENAI_API_KEY'], 'actions/voice.ts', 2);

  return rows;
}
