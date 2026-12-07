/**
 * Prompt Director: Pre-generation Scene & Wardrobe Compiler
 *
 * Translates conversational image requests into structured, photorealistic
 * photographic prompts, enforcing wardrobe sanity (e.g. clothing under aprons),
 * cinematic camera/lighting, and spatial framing before diffusion.
 */

import { completeWithChatChain, parseJsonObject, type ChainDeps } from './chat-completion';

export interface PromptDirectorInput {
  rawPrompt: string;
  dialogueContext?: string;
  /** This turn's user message only — wins over leftover IMAGE-tag scene/outfit. */
  userMessage?: string;
  companionName?: string;
  companionAnchor?: string;
  companionGender?: 'm' | 'f' | 'nb' | string;
  userAnchor?: string;
  userGender?: string;
  isCouple?: boolean;
  isExplicit?: boolean;
  timeOfDay?: string;
  location?: string;
}

export interface CompiledScenePrompt {
  compiledPrompt: string;
  wardrobe: string;
  setting: string;
  framing: 'close-up' | 'medium' | 'full-body' | 'environmental';
  cameraAndLighting: string;
  isEnvironmentalShot: boolean;
  isFullBodyShot: boolean;
  modestyNegatives: string;
  /** Extra scene tags the LLM director picked (props, details); empty for the deterministic compiler. */
  additionalTags?: string;
}

const CASUAL_MODESTY_NEGATIVES =
  'low-cut, revealing, deep cleavage, exposed breasts, plunging neckline, lingerie, sheer, translucent, shirtless, bare chest, provocative, evening gown, nightgown';

/**
 * Intelligent deterministic fallback compiler (0ms latency).
 * Guarantees high-fidelity scene formatting even if external LLMs are unreachable or slow.
 */
export function compileSceneDeterministic(
  input: PromptDirectorInput
): CompiledScenePrompt {
  const {
    rawPrompt,
    dialogueContext = '',
    userMessage = '',
    companionAnchor = '',
    userAnchor = '',
    isCouple = false,
    isExplicit = false,
    companionGender = 'f',
  } = input;

  const userTurn = (userMessage || '').toLowerCase();
  const combinedText = `${userMessage} ${rawPrompt} ${dialogueContext}`.toLowerCase();
  const userAskedNude = /\b(nude|nudes|naked|unclothed|explicit|nsfw|no clothes)\b/i.test(userTurn);
  // Prefer this-turn user wording so a leftover farmers-market IMAGE tag cannot
  // beat "nude bedroom" / a newly named setting.
  const sceneSource = userTurn.trim() && (userAskedNude || /\b(bed|bedroom|market|outdoor|kitchen|cafe|café)\b/i.test(userTurn))
    ? userTurn
    : combinedText;

  // 1. Detect Framing
  const isFullBody =
    /\b(full[- ]body|full[- ]length|head[- ]to[- ]toe|standing shot|entire body|shoes|feet)\b/i.test(
      combinedText
    );
  const isEnvironmental =
    /\b(mountain|trail|hike|hiking|outdoor|outside|outdoors|sidewalk|café|cafe|beach|kitchen|cooking|street|park|lake|forest|garden|city|rooftop|patio|balcony|market|farmers?)\b/i.test(
      sceneSource
    ) && !/\b(bed|bedroom)\b/i.test(userTurn);
  const isCloseUp =
    /\b(close[- ]up|portrait|face shot|eyes|smile|whisper|headshot)\b/i.test(
      combinedText
    );

  const framing: 'close-up' | 'medium' | 'full-body' | 'environmental' =
    isFullBody
      ? 'full-body'
      : isEnvironmental
      ? 'environmental'
      : isCloseUp
      ? 'close-up'
      : 'medium';

  // 2. Resolve Wardrobe with strict Sanity Rules
  let wardrobe = isExplicit || userAskedNude
    ? 'completely nude, unclothed, bare skin'
    : 'tasteful modern casual daytime outfit';
  if (isExplicit || userAskedNude) {
    // Do not copy jeans/tee/apron from a leftover lifestyle IMAGE tag.
  } else if (/\b(apron)\b/i.test(sceneSource)) {
    wardrobe =
      'casual crewneck top and dark denim jeans underneath a clean canvas kitchen apron, fully clothed';
  } else if (/\bjeans?\b/i.test(sceneSource) && /\b(tee|t-?shirt|tshirt)\b/i.test(sceneSource)) {
    wardrobe =
      'blue denim jeans and a casual crewneck t-shirt, fully clothed, everyday daytime outfit';
  } else if (/\b(hike|hiking|mountain|trail)\b/i.test(combinedText)) {
    wardrobe =
      'practical outdoor hiking attire, casual jacket, fitted pants, sturdy trail boots';
  } else if (/\b(café|cafe|coffee|sidewalk)\b/i.test(combinedText)) {
    wardrobe =
      'stylish chic daytime street attire, light sweater or casual top, well-tailored pants';
  } else if (/\b(beach|coastal|ocean)\b/i.test(combinedText)) {
    wardrobe =
      'breezy summer linen sundress, sun hat, light coastal beach attire';
  } else if (/\b(pajamas?|sleepwear|morning)\b/i.test(combinedText)) {
    wardrobe = isExplicit
      ? 'sensual sleepwear'
      : 'cozy oversized cotton t-shirt and pajama pants, comfortable morning loungewear';
  } else if (/\b(suit|dress|elegant|formal|dinner)\b/i.test(combinedText)) {
    wardrobe =
      companionGender === 'm'
        ? 'sharp modern tailored blazer and dress trousers'
        : 'elegant contemporary cocktail dress with tasteful neckline';
  }

  // 3. Resolve Setting & Props
  let setting = 'natural modern indoor environment with authentic details';
  if (/\b(bed|bedroom)\b/i.test(sceneSource)) {
    setting = 'in a private adult bedroom with rumpled sheets and warm indoor lighting';
  } else if (/\b(?:farmer'?s?[-\s]?market|farmers?[-\s]?market|outdoor[-\s]?market|open-air market|street market|flea market|produce market|market stall)\b/i.test(sceneSource)) {
    setting =
      'at a busy outdoor farmers market, open-air produce stalls, fruit and vegetable crates, canvas awnings, daylight, outdoor market aisle';
  } else if (/\b(mountain|trail|hiking)\b/i.test(sceneSource)) {
    setting =
      'on a scenic rugged mountain hiking trail overlooking breathtaking alpine mountain peaks and expansive open sky';
  } else if (/\b(outdoor|outside|outdoors)\b/i.test(sceneSource) && !/\b(indoor|inside|indoors)\b/i.test(sceneSource)) {
    setting = 'outdoors in natural daylight, authentic outdoor setting';
  } else if (/\b(kitchen|cooking|pasta)\b/i.test(sceneSource)) {
    setting =
      'in a warm inviting kitchen actively cooking pasta by the stove with pots, gentle steam, fresh herbs, and olive oil on the countertop';
  } else if (/\b(café|cafe|coffee)\b/i.test(sceneSource)) {
    setting =
      'seated at an outdoor sidewalk café table with a warm ceramic coffee cup and fresh pastries against a picturesque street background';
  } else if (/\b(beach|coastal)\b/i.test(sceneSource)) {
    setting =
      'walking along a serene sandy shoreline with gentle ocean waves and coastal sea breeze';
  } else if (/\b(book|reading|library)\b/i.test(sceneSource)) {
    setting =
      'in a cozy sunlit reading nook holding an open book, surrounded by bookshelves';
  }

  // 4. Resolve Camera & Lighting
  let cameraAndLighting =
    '35mm natural photography, soft ambient lighting, natural depth of field, authentic textures';
  if (isFullBody || isEnvironmental) {
    cameraAndLighting =
      '35mm wide lens, f/4 aperture, deep depth of field with sharp background scenery, expansive natural daylight';
  } else if (isCloseUp) {
    cameraAndLighting =
      '85mm portrait lens, f/1.8 aperture, soft cinematic bokeh, gentle natural window light catching the eyes';
  } else {
    cameraAndLighting =
      '50mm portrait lens, f/2.8 aperture, balanced natural lighting, rich atmospheric tone';
  }

  // 5. Assemble Tokens
  const promptTokens: string[] = [];
  if (isCouple) {
    promptTokens.push(
      'two distinct people together, authentic natural couple interaction'
    );
    if (companionAnchor) promptTokens.push(companionAnchor);
    if (userAnchor) promptTokens.push(`(${userAnchor}:1.3)`);
  } else {
    if (companionAnchor) promptTokens.push(companionAnchor);
  }

  promptTokens.push(wardrobe);
  promptTokens.push(setting);
  promptTokens.push(cameraAndLighting);
  promptTokens.push('photorealistic, 8k uhd, RAW photo, fine skin texture');

  const compiledPrompt = promptTokens.filter(Boolean).join(', ');

  return {
    compiledPrompt,
    wardrobe,
    setting,
    framing,
    cameraAndLighting,
    isEnvironmentalShot: isEnvironmental,
    isFullBodyShot: isFullBody,
    modestyNegatives: isExplicit ? '' : CASUAL_MODESTY_NEGATIVES,
  };
}

/**
 * Executes fast LLM-directed scene compilation with strict timeouts.
 * Each model gets PROMPT_DIRECTOR_PER_MODEL_TIMEOUT_MS inside a PROMPT_DIRECTOR_DEADLINE_MS budget.
 * Gemini is reserved PROMPT_DIRECTOR_GEMINI_RESERVE_MS so OpenRouter → ModelsLab → Novita cannot
 * spend the whole window. Falls back to the deterministic compiler when nothing usable comes back.
 */
export const PROMPT_DIRECTOR_PER_MODEL_TIMEOUT_MS = 1400;
export const PROMPT_DIRECTOR_DEADLINE_MS = 6000;
/** Leave this much of the deadline so Gemini still gets a turn after Dolphin / ModelsLab / Novita. */
export const PROMPT_DIRECTOR_GEMINI_RESERVE_MS = 1400;

export async function compileSceneWithPromptDirector(
  input: PromptDirectorInput,
  chainDeps?: ChainDeps
): Promise<CompiledScenePrompt> {
  const deterministicFallback = compileSceneDeterministic(input);

  // If explicit, the deterministic expander / LLM in chat.ts handles adult mechanics
  if (input.isExplicit) {
    return deterministicFallback;
  }

  try {
    const systemPrompt = `You are a photographic scene director for an AI companion visual pipeline.
Your job is to convert conversational dialogue requests into an impeccable photorealistic scene specification.
CRITICAL RULES:
1. SCENE FIDELITY: Keep the user's stated location, outfit, and pose. Do not replace them with a generic indoor studio, character-sheet clothing, or a different activity. If they asked for an outdoor farmers market in jeans and a t-shirt, setting MUST be that outdoor market and wardrobe MUST be jeans and a t-shirt.
2. WARDROBE SANITY: Ensure complete, realistic, contextually appropriate attire. If in an apron or cooking, ALWAYS specify casual clothing underneath (e.g. "casual top and jeans under a clean canvas kitchen apron, fully clothed"). For outdoor hiking, specify hiking apparel and trail boots. For daytime cafes, specify tasteful daytime clothing. NEVER allow revealing or inappropriate clothing in casual daytime scenes.
3. CAMERA & LIGHTING: Ingest the scene setting to specify authentic camera lenses (35mm environmental, 50mm natural, 85mm portrait), natural lighting (golden hour, soft diffuse daylight), and depth of field.
4. FRAMING: Categorize framing strictly as one of: "close-up", "medium", "full-body", or "environmental".
5. OUTPUT FORMAT: Respond ONLY with valid JSON matching this schema:
{
  "setting": "detailed environmental description",
  "wardrobe": "complete tasteful outfit description",
  "cameraAndLighting": "camera lens, lighting and depth of field",
  "framing": "close-up" | "medium" | "full-body" | "environmental",
  "additionalPromptTags": "comma-separated photographic tags"
}`;

    const userPrompt = `SCENE REQUEST: ${input.rawPrompt}
THIS TURN USER ASK (wins over leftover tags or earlier photos): ${input.userMessage || '(none)'}
${input.dialogueContext ? `CHAT CONTEXT: ${input.dialogueContext}` : ''}
COMPANION: ${input.companionAnchor || input.companionName || 'Companion'} (${input.companionGender || 'female'})
COUPLE PHOTO: ${input.isCouple ? `YES (Partner: ${input.userAnchor || 'Partner'})` : 'NO (Solo companion)'}
RULE: Use the THIS TURN USER ASK for location, outfit, and person count. Do not reuse jeans, t-shirt, farmers market, or any earlier-turn scene unless the user asked for it this turn.`;

    // Chat provider chain (OpenRouter first, then ModelsLab → Novita → Gemini → Cohere): one model per
    // provider. Per-provider cap + Gemini reserve so a hung Dolphin/ModelsLab/Novita cascade cannot
    // spend the whole budget before Gemini gets a turn. Unparseable replies fall back to deterministic.
    const result = await completeWithChatChain({
      system: systemPrompt,
      user: userPrompt,
      surface: 'Prompt Director',
      temperature: 0.4,
      maxTokens: 500,
      timeoutMs: PROMPT_DIRECTOR_PER_MODEL_TIMEOUT_MS,
      deadlineMs: PROMPT_DIRECTOR_DEADLINE_MS,
      maxModelsPerProvider: 1,
      reserveForProvider: { id: 'gemini', ms: PROMPT_DIRECTOR_GEMINI_RESERVE_MS },
      accept: (content) => parseJsonObject(content) !== null,
    }, chainDeps);
    const parsed = result ? parseJsonObject(result.content) : null;
    if (parsed) {
      return formatDirectorResult(parsed, input, deterministicFallback);
    }

    return deterministicFallback;
  } catch {
    return deterministicFallback;
  }
}

function formatDirectorResult(
  parsed: any,
  input: PromptDirectorInput,
  fallback: CompiledScenePrompt
): CompiledScenePrompt {
  const wardrobe = parsed.wardrobe?.trim() || fallback.wardrobe;
  const setting = parsed.setting?.trim() || fallback.setting;
  const cameraAndLighting =
    parsed.cameraAndLighting?.trim() || fallback.cameraAndLighting;
  const framing: 'close-up' | 'medium' | 'full-body' | 'environmental' = [
    'close-up',
    'medium',
    'full-body',
    'environmental',
  ].includes(parsed.framing)
    ? parsed.framing
    : fallback.framing;

  const isFullBodyShot =
    framing === 'full-body' || fallback.isFullBodyShot;
  const isEnvironmentalShot =
    framing === 'environmental' || fallback.isEnvironmentalShot;

  const tags = parsed.additionalPromptTags?.trim() || '';

  const promptTokens: string[] = [];
  if (input.isCouple) {
    promptTokens.push('two distinct people together, authentic natural interaction');
    if (input.companionAnchor) promptTokens.push(input.companionAnchor);
    if (input.userAnchor) promptTokens.push(`(${input.userAnchor}:1.3)`);
  } else {
    if (input.companionAnchor) promptTokens.push(input.companionAnchor);
  }

  promptTokens.push(wardrobe);
  promptTokens.push(setting);
  promptTokens.push(cameraAndLighting);
  if (tags) promptTokens.push(tags);
  promptTokens.push('photorealistic, 8k uhd, RAW photo, fine skin texture');

  const compiledPrompt = promptTokens.filter(Boolean).join(', ');

  return {
    compiledPrompt,
    wardrobe,
    setting,
    framing,
    cameraAndLighting,
    isEnvironmentalShot,
    isFullBodyShot,
    modestyNegatives: CASUAL_MODESTY_NEGATIVES,
    additionalTags: tags,
  };
}
