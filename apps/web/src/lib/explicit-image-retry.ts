/**
 * Explicit image retries after a failed apparent-age check (Zanmi+/admin only).
 *
 * The age check itself is NOT changed here (25+, adult confidence >= 0.9, see image-age-check).
 * When an explicit image fails it, we retry on the NEXT ModelsLab model in the explicit cascade
 * (Flux NSFW Unlocked v2 > CyberRealistic Pony > Juggernaut XL Ragnarok), never Segmind/Fal,
 * with a weaker face-match (IP-Adapter) strength and a stronger, older adult anchor in the prompt.
 * Up to 3 tries in total, inside a 90s generation budget. Failed tries are never stored or counted.
 */

/** Total explicit tries (first try + 2 retries). */
export const EXPLICIT_MAX_ATTEMPTS = 3;

/** Generation budget for explicit requests (the /api/chat/image route allows 120s). */
export const EXPLICIT_IMAGE_GEN_BUDGET_MS = 90_000;

/** Explicit ModelsLab cascade, in order. Keep in sync with explicitModelsLabModels in actions/chat.ts. */
export const EXPLICIT_MODELSLAB_MODEL_IDS = [
    'flux-nsfw-unlocked-v-2-0-fp16',
    'cyberrealistic-pony',
    'juggernaut-xl-ragnarok-by-rundiffusion',
] as const;

/** ModelsLab explicit models not yet excluded by a failed age check, in cascade order. */
export function remainingExplicitModelsLabModels(excluded: ReadonlySet<string>): string[] {
    return EXPLICIT_MODELSLAB_MODEL_IDS.filter(id => !excluded.has(id));
}

/** IP-Adapter (face match) strength: base on the first try, then weaker on each retry (0.6 -> 0.4 -> 0.25). */
export function explicitRetryIpAdapterScale(base: number, retryLevel: number): number {
    if (retryLevel <= 0) return base;
    if (retryLevel === 1) return Math.min(base, 0.4);
    return Math.min(base, 0.25);
}

/** Age used in the prompt anchor: unchanged on the first try, then at least 36, then at least 40. */
export function explicitRetryAnchorAge(baseAnchorAge: number, retryLevel: number): number {
    if (retryLevel <= 0) return baseAnchorAge;
    return Math.max(baseAnchorAge, retryLevel === 1 ? 36 : 40);
}

/**
 * Extra weighted adult lead-in for SDXL/Pony prompts on a retry (empty on the first try).
 * Stated positively so the model renders a clearly adult face.
 */
export function explicitRetryAdultLead(gender: string, anchorAge: number, retryLevel: number, isJoint: boolean): string {
    if (retryLevel <= 0) return '';
    const w = retryLevel === 1 ? '1.3' : '1.4';
    if (isJoint) return `(two mature adults in their late 30s:${w}), (${anchorAge} years old:1.2), adult faces, visible smile lines, `;
    const noun = gender === 'm' ? 'man' : gender === 'nb' ? 'adult person' : 'woman';
    return `(mature ${noun} in their late 30s:${w}), (${anchorAge} years old:1.2), adult face, adult bone structure, visible smile lines, `;
}

/**
 * Prompt-age floor per explicit ModelsLab model, applied whenever that model runs (first try, cascade or race):
 * CyberRealistic Pony 36+, Juggernaut XL Ragnarok 40+. Flux NSFW Unlocked v2 keeps the base anchor.
 */
export const EXPLICIT_MODEL_MIN_ANCHOR_AGE: Readonly<Record<string, number>> = {
    'cyberrealistic-pony': 36,
    'juggernaut-xl-ragnarok-by-rundiffusion': 40,
};

/** Age used in a model's explicit prompt: the (retry) anchor, raised to the model's own floor. */
export function explicitModelAnchorAge(anchorAge: number, modelId: string): number {
    return Math.max(anchorAge, EXPLICIT_MODEL_MIN_ANCHOR_AGE[modelId] ?? 0);
}
