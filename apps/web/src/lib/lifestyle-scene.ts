import { hasExplicitImageKeywords } from './explicit-intent';

/**
 * Lifestyle (non-explicit) photo prompt fidelity.
 *
 * Direct asks like "outdoor farmers-market photo of you in jeans and a tee" were
 * landing as indoor default scenes with character-sheet clothing because:
 *   - setting extraction had no market / outdoor-market patterns
 *   - user-intent merge ignored jeans / tee / outdoor / market
 *   - Prompt Director filled "natural modern indoor environment"
 *   - IP-Adapter / PuLID copied the reference outfit
 *
 * This-turn lock: a later explicit / bedroom / friend ask must NOT inherit jeans+tee
 * or farmers-market tokens from an earlier lifestyle turn (or from an IMAGE tag that
 * copied visual memory). overlayThisTurnUserScene / mergeThisTurnUserScene prefer
 * the current user message.
 */

export const GEMINI_GENERATE_TIMEOUT_MS = 18_000;
/** Start Fal while Gemini Imagen is still running so a 15–25s Gemini miss does not eat the budget. */
export const GEMINI_HEDGE_AFTER_MS = 8_000;

/** Single short refine attempt for lifestyle. Explicit path keeps the 14s+16s fail-closed retries. */
export const LIFESTYLE_FACE_SWAP_TIMEOUTS_MS = [10_000] as const;

const STOPWORDS = new Set([
    'please', 'send', 'take', 'show', 'give', 'generate', 'snap', 'with', 'that', 'this',
    'from', 'just', 'your', 'you', 'photo', 'picture', 'selfie', 'image', 'pic', 'fully',
    'clothed', 'natural', 'casual',
]);

/** Outdoor farmers / produce / open-air market (hyphenated or spaced). */
export const MARKET_SETTING_RE =
    /\b(?:farmer'?s?[-\s]?market|farmers?[-\s]?market|outdoor[-\s]?market|open-air market|street market|flea market|produce market|market stall)\b/i;

export function extractLifestyleSetting(text: string): string | null {
    const t = text || '';
    if (MARKET_SETTING_RE.test(t)) {
        return 'at a busy outdoor farmers market, open-air produce stalls, fruit and vegetable crates, canvas awnings, daylight, outdoor market aisle';
    }
    if (/\b(bed|bedroom)\b/i.test(t)) {
        return 'in a private adult bedroom with rumpled sheets and warm indoor lighting';
    }
    if (/\b(outdoor|outside|outdoors)\b/i.test(t) && !/\b(indoor|inside|indoors)\b/i.test(t)) {
        return 'outdoors, natural daylight, authentic outdoor location';
    }
    return null;
}

/** Jeans + tee/t-shirt even when the user writes "in jeans and a tee". */
export function extractLifestyleAttire(text: string): string | null {
    const t = text || '';
    if (/\b(?:in|wearing)\s+(?:a\s+)?(?:jeans?\s+and\s+(?:a\s+)?(?:tee|t-?shirt|tshirt)|(?:tee|t-?shirt|tshirt)\s+and\s+(?:some\s+)?jeans?)\b/i.test(t)
        || (/\bjeans?\b/i.test(t) && /\b(tee|t-?shirt|tshirt)\b/i.test(t))) {
        return 'blue denim jeans and a casual crewneck t-shirt, fully clothed, everyday daytime outfit';
    }
    return null;
}

export function extractLifestyleAction(text: string): string | null {
    const t = text || '';
    if (/\b(casual natural pose|natural pose|casual pose|natural standing pose)\b/i.test(t)) {
        return 'casual natural standing pose, looking at camera';
    }
    return null;
}

export function hasUserSpecifiedSetting(text: string): boolean {
    return /\b(in an?|in the|at an?|at the|on an?|on the|inside|outside|outdoors?|indoors?|room|bed|kitchen|caf[eé]|bar|restaurant|beach|park|street|city|office|car|gym|pool|garden|balcony|rooftop|forest|trail|lake|studio|library|home|apartment|hotel|market|farmers?|stall|sidewalk|aisle|plaza|patio|boardwalk|harbor|harbour|mountain|hike|hiking)\b/i.test(text || '');
}

export function hasUserSpecifiedWardrobe(text: string): boolean {
    return /\b(wearing|dressed|dress|shirt|top|sweater|cardigan|jeans|pants|trousers|skirt|blouse|outfit|jacket|coat|blazer|hoodie|t-?shirt|tee|tank|suit|apron|robe|pajamas?|loungewear|gown|shorts|leggings|lingerie|bikini|swimsuit|sundress|nude|naked|topless|unclothed)\b/i.test(text || '');
}

export function isSpecificLifestyleSceneAsk(text: string): boolean {
    return /\b(wearing|dressed in|in a|in jeans|in pants|at the|on the|holding|beach|cafe|café|car|paris|tokyo|kitchen|bed|bikini|dress|sundress|suit|jacket|mountains?|sunset|rain|night|snow|pasta|cooking|apron|glasses|spectacles|sunglasses|hiking|trail|full[- ]body|full[- ]length|jeans|tee|t-?shirt|outdoor|outside|outdoors|market|farmers?|pose|casual|fully clothed)\b/i.test(text || '');
}

export function stripPhotoAskPrefix(userMsg: string): string {
    return (userMsg || '')
        .replace(/^(can you |could you |please |hey |babe |baby |honey |,|\s)+/i, '')
        .replace(/\b(send me a (pic|photo|selfie) of|take a (pic|photo|selfie) of|show me|give me a (pic|photo)|generate a (pic|photo))\b/i, '')
        .replace(/^(send|take|show|give|generate|snap)(?:\s+me)?\s+(?:a\s+)?/i, '')
        .trim();
}

export function buildLifestyleSceneLock(opts: {
    attire: string | null;
    setting: string | null;
    action?: string | null;
}): string {
    const parts = [
        opts.setting,
        opts.attire ? `wearing ${opts.attire}` : null,
        opts.action || null,
    ].filter(Boolean);
    if (!parts.length) return '';
    return `(${parts.join(', ')}:1.45)`;
}

/** Tokens that fight a jeans+tee daytime look copied from the character sheet. */
export function outfitConflictNegatives(attire: string | null, isExplicit: boolean): string {
    if (isExplicit || !attire) return '';
    const t = attire.toLowerCase();
    if (/\b(jeans|t-?shirt|tee|hoodie|sweater)\b/.test(t)) {
        return 'crop top, cropped sweater, evening gown, cocktail dress, lingerie, bikini, ballgown, formal gown, pinstripe dress pants, matching set from reference photo';
    }
    return '';
}

/** Lower IP-Adapter / PuLID when the user named an outfit so clothing can change. */
export function lifestyleIpAdapterScale(base: number, userSpecifiedOutfit: boolean): number {
    if (!userSpecifiedOutfit) return base;
    return Math.min(base, 0.42);
}

export function lifestylePulidIdWeight(base: number, userSpecifiedOutfit: boolean): number {
    if (!userSpecifiedOutfit) return base;
    return Math.min(base, 0.55);
}

export function shouldSkipPromptDirectorLlm(userSpecifiedSetting: boolean, userSpecifiedWardrobe: boolean): boolean {
    return userSpecifiedSetting && userSpecifiedWardrobe;
}

export function sceneKeywordsMissingFromPrompt(userMessage: string, plannedPrompt: string): string[] {
    const prompt = (plannedPrompt || '').toLowerCase();
    const words = stripPhotoAskPrefix(userMessage)
        .toLowerCase()
        .split(/[^a-z0-9]+/i)
        .filter((w) => w.length > 3 && !STOPWORDS.has(w));
    const extra: string[] = [];
    if (MARKET_SETTING_RE.test(userMessage) && !/\bmarket\b/i.test(plannedPrompt)) extra.push('market');
    if (/\bjeans?\b/i.test(userMessage) && !/\bjeans?\b/i.test(plannedPrompt)) extra.push('jeans');
    if (/\b(tee|t-?shirt|tshirt)\b/i.test(userMessage) && !/\b(tee|t-?shirt|tshirt)\b/i.test(plannedPrompt)) extra.push('t-shirt');
    if (/\b(outdoor|outdoors|outside)\b/i.test(userMessage) && !/\b(outdoor|outdoors|outside)\b/i.test(plannedPrompt)) extra.push('outdoor');
    const missing = words.filter((w) => !prompt.includes(w));
    return [...new Set([...extra, ...missing])];
}

export function shouldMergeUserLifestyleIntent(userMessage: string, plannedPrompt: string): boolean {
    if (!userMessage || userMessage.trim().length < 4) return false;
    if (!isSpecificLifestyleSceneAsk(userMessage) && !extractLifestyleSetting(userMessage) && !extractLifestyleAttire(userMessage)) {
        return false;
    }
    return sceneKeywordsMissingFromPrompt(userMessage, plannedPrompt).length >= 1;
}

/**
 * Prepend a high-weight lock of the user's setting/outfit when the planned
 * [IMAGE:] tag (or a retry prompt) dropped them.
 */
export function mergeLifestyleUserScene(plannedPrompt: string, userMessage: string): {
    prompt: string;
    merged: boolean;
    lock: string;
} {
    if (hasExplicitImageKeywords(userMessage)) {
        return { prompt: plannedPrompt, merged: false, lock: '' };
    }
    const setting = extractLifestyleSetting(userMessage);
    const attire = extractLifestyleAttire(userMessage);
    const action = extractLifestyleAction(userMessage);
    const lock = buildLifestyleSceneLock({ attire, setting, action });
    const should = shouldMergeUserLifestyleIntent(userMessage, plannedPrompt) || !!lock;
    if (!should) return { prompt: plannedPrompt, merged: false, lock: '' };

    const alreadyLocked = lock && plannedPrompt.startsWith(lock);
    if (alreadyLocked) return { prompt: plannedPrompt, merged: false, lock };

    if (lock) {
        return { prompt: `${lock}, ${plannedPrompt}`, merged: true, lock };
    }
    const leftover = stripPhotoAskPrefix(userMessage);
    if (leftover.length > 3) {
        return { prompt: `${plannedPrompt}, ${leftover}`, merged: true, lock: '' };
    }
    return { prompt: plannedPrompt, merged: false, lock: '' };
}

const STALE_MARKET_RE =
    /\b(?:farmer'?s?[-\s]?market|farmers?[-\s]?market|outdoor[-\s]?market|open-air market|produce stalls?|canvas awnings?|market aisle|market stall)\b/gi;
const STALE_JEANS_TEE_RE =
    /\b(?:blue denim jeans|denim jeans|jeans and a (?:casual )?(?:crewneck )?(?:t-shirt|tee)|casual crewneck t-shirt|everyday daytime outfit|fully clothed)\b/gi;

/** Drop leftover farmers-market / jeans+tee tokens when THIS turn asked for a different scene. */
export function stripStaleLifestyleTokens(prompt: string, userMessage: string): string {
    const user = userMessage || '';
    const userNamedMarket = MARKET_SETTING_RE.test(user);
    const userNamedJeans = !!(extractLifestyleAttire(user));
    const replacingScene = hasExplicitImageKeywords(user) || /\b(bed|bedroom|nude|naked|unclothed)\b/i.test(user);
    if (!replacingScene) return prompt;
    let out = prompt || '';
    if (!userNamedMarket) out = out.replace(STALE_MARKET_RE, '');
    if (!userNamedJeans && (hasExplicitImageKeywords(user) || /\b(nude|naked|unclothed)\b/i.test(user))) {
        out = out.replace(STALE_JEANS_TEE_RE, '');
    }
    return out.replace(/\s{2,}/g, ' ').replace(/,\s*,+/g, ', ').replace(/^\s*,\s*/, '').replace(/,\s*$/, '').trim();
}

export function overlayThisTurnUserScene(userMessage: string): {
    setting: string | null;
    attire: string | null;
    action: string | null;
    clearLifestyleAttire: boolean;
} {
    const t = userMessage || '';
    const explicit = hasExplicitImageKeywords(t) || /\b(nude|naked|unclothed|no clothes)\b/i.test(t);
    const setting = extractLifestyleSetting(t);
    const action = extractLifestyleAction(t);
    if (explicit) {
        return {
            setting,
            attire: 'completely nude, unclothed, bare skin, no clothes',
            action,
            clearLifestyleAttire: true,
        };
    }
    return { setting, attire: extractLifestyleAttire(t), action, clearLifestyleAttire: false };
}

export function isStaleLifestyleSetting(extracted: string | null, userMessage: string): boolean {
    if (!extracted) return false;
    if (MARKET_SETTING_RE.test(userMessage) || /\b(outdoor|outside|outdoors|market|farmers?)\b/i.test(userMessage)) return false;
    return /farmers market|outdoor market|produce stalls|canvas awnings/i.test(extracted);
}

/**
 * Lock THIS turn's setting / outfit / person-count cues, including explicit bedroom+friend
 * asks after a prior jeans+tee lifestyle photo. Lifestyle merge is skipped for explicit
 * wording so jeans/market cannot be re-injected.
 */
export function mergeThisTurnUserScene(plannedPrompt: string, userMessage: string): {
    prompt: string;
    merged: boolean;
    lock: string;
} {
    const overlay = overlayThisTurnUserScene(userMessage);
    if (overlay.clearLifestyleAttire) {
        const stripped = stripStaleLifestyleTokens(plannedPrompt, userMessage);
        const lock = buildLifestyleSceneLock({
            attire: overlay.attire,
            setting: overlay.setting,
            action: overlay.action,
        });
        if (lock && !stripped.startsWith(lock)) {
            return { prompt: `${lock}, ${stripped}`, merged: true, lock };
        }
        return { prompt: stripped, merged: stripped !== plannedPrompt, lock };
    }
    return mergeLifestyleUserScene(plannedPrompt, userMessage);
}

export function decideLifestyleFaceRefine(opts: {
    isExplicit: boolean;
    isEnvironmentalShot: boolean;
    isFullBodyShot: boolean;
    isJointImage: boolean;
}): { run: boolean; requireCompanionSwap: boolean; skipVisionDetect: boolean; timeouts: readonly number[] } {
    const run = opts.isFullBodyShot || opts.isEnvironmentalShot || opts.isJointImage;
    if (opts.isExplicit) {
        return {
            run,
            requireCompanionSwap: true,
            skipVisionDetect: true, // explicit already bypasses Gemini vision
            timeouts: [14_000, 16_000],
        };
    }
    return {
        run,
        // Lifestyle: deliver the already-scanned base photo if refine misses.
        // Fail-closed companion swap stays on the explicit path.
        requireCompanionSwap: false,
        skipVisionDetect: true,
        timeouts: LIFESTYLE_FACE_SWAP_TIMEOUTS_MS,
    };
}
