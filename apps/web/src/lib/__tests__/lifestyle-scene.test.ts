/** Run: npx tsx --test src/lib/__tests__/lifestyle-scene.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileSceneDeterministic } from '../prompt-director';
import {
    GEMINI_GENERATE_TIMEOUT_MS,
    GEMINI_HEDGE_AFTER_MS,
    LIFESTYLE_FACE_SWAP_TIMEOUTS_MS,
    buildLifestyleSceneLock,
    decideLifestyleFaceRefine,
    extractLifestyleAction,
    extractLifestyleAttire,
    extractLifestyleSetting,
    hasUserSpecifiedSetting,
    hasUserSpecifiedWardrobe,
    isSpecificLifestyleSceneAsk,
    lifestyleIpAdapterScale,
    lifestylePulidIdWeight,
    mergeLifestyleUserScene,
    mergeThisTurnUserScene,
    overlayThisTurnUserScene,
    stripStaleLifestyleTokens,
    outfitConflictNegatives,
    shouldMergeUserLifestyleIntent,
    shouldSkipPromptDirectorLlm,
} from '../lifestyle-scene';
import { MODELSLAB_HEDGE_AFTER_MS } from '../modelslab-poll';
import { FACE_SWAP_ATTEMPT_TIMEOUTS_MS, decideHarmonizationOutcome } from '../face-swap-retry';

const FARMERS = 'Please send a fully clothed outdoor farmers-market photo of you in jeans and a tee, with a casual natural pose.';

test('farmers-market ask extracts outdoor market + jeans/tee + natural pose', () => {
    assert.match(extractLifestyleSetting(FARMERS) || '', /outdoor farmers market/);
    assert.match(extractLifestyleAttire(FARMERS) || '', /jeans/);
    assert.match(extractLifestyleAttire(FARMERS) || '', /t-shirt/);
    assert.match(extractLifestyleAction(FARMERS) || '', /casual natural standing pose/);
    assert.equal(hasUserSpecifiedSetting(FARMERS), true);
    assert.equal(hasUserSpecifiedWardrobe(FARMERS), true);
    assert.equal(isSpecificLifestyleSceneAsk(FARMERS), true);
});

test('hyphenated farmers-market and "in jeans and a tee" both match', () => {
    assert.ok(extractLifestyleSetting('outdoor farmers-market photo'));
    assert.ok(extractLifestyleSetting("farmer's market this morning"));
    assert.ok(extractLifestyleAttire('photo of you in jeans and a tee'));
    assert.ok(extractLifestyleAttire('wearing a t-shirt and jeans'));
});

test('generic selfie does not invent a market or jeans outfit', () => {
    assert.equal(extractLifestyleSetting('send me a selfie'), null);
    assert.equal(extractLifestyleAttire('send me a selfie'), null);
    assert.equal(isSpecificLifestyleSceneAsk('hello how are you'), false);
});

test('merge prepends a high-weight lock when the IMAGE tag dropped the scene', () => {
    const planned = 'aesthetic lifestyle portrait, smiling warmly at camera, photorealistic';
    const r = mergeLifestyleUserScene(planned, FARMERS);
    assert.equal(r.merged, true);
    assert.match(r.lock, /outdoor farmers market/);
    assert.match(r.lock, /jeans/);
    assert.match(r.lock, /t-shirt/);
    assert.ok(r.prompt.startsWith(r.lock));
    assert.ok(r.prompt.includes(planned));
    assert.equal(shouldMergeUserLifestyleIntent(FARMERS, planned), true);
});

test('merge is a no-op when the planned prompt already leads with the lock', () => {
    const lock = buildLifestyleSceneLock({
        setting: extractLifestyleSetting(FARMERS),
        attire: extractLifestyleAttire(FARMERS),
        action: extractLifestyleAction(FARMERS),
    });
    const planned = `${lock}, smiling`;
    const r = mergeLifestyleUserScene(planned, FARMERS);
    assert.equal(r.merged, false);
    assert.equal(r.prompt, planned);
});

const DUO_EXPLICIT = 'Send me an explicit nude photo of you and a female friend together in the bedroom. Show two consenting adult women in one adult NSFW photo.';

test('this-turn explicit bedroom ask does not lock leftover jeans+tee / farmers market', () => {
    const overlay = overlayThisTurnUserScene(DUO_EXPLICIT);
    assert.equal(overlay.clearLifestyleAttire, true);
    assert.match(overlay.attire || '', /nude/);
    assert.match(overlay.setting || '', /bedroom/);
    assert.doesNotMatch(overlay.attire || '', /jeans/);

    const leftover = 'FRIENDS: me with Maya, blue denim jeans and a casual crewneck t-shirt, at a busy outdoor farmers market, produce stalls';
    const stripped = stripStaleLifestyleTokens(leftover, DUO_EXPLICIT);
    assert.doesNotMatch(stripped, /farmers market/i);
    assert.doesNotMatch(stripped, /jeans/i);

    const merged = mergeThisTurnUserScene(leftover, DUO_EXPLICIT);
    assert.equal(merged.merged, true);
    assert.match(merged.lock, /bedroom/);
    assert.match(merged.lock, /nude/);
    assert.doesNotMatch(merged.prompt, /farmers market/i);
    assert.ok(merged.prompt.startsWith(merged.lock));

    // Lifestyle merge must not re-inject jeans for an explicit ask
    const life = mergeLifestyleUserScene(leftover, DUO_EXPLICIT);
    assert.equal(life.merged, false);
    assert.equal(life.lock, '');
});

test('Prompt Director prefers this-turn nude bedroom over leftover market IMAGE tag', () => {
    const r = compileSceneDeterministic({
        rawPrompt: 'FRIENDS: me with Maya, blue denim jeans and a casual crewneck t-shirt, outdoor farmers market',
        dialogueContext: FARMERS,
        userMessage: DUO_EXPLICIT,
        companionAnchor: '(woman:1.4)',
        isCouple: false,
        isExplicit: false,
        companionGender: 'f',
    });
    assert.match(r.setting, /bedroom/i);
    assert.doesNotMatch(r.setting, /farmers market/i);
    assert.match(r.wardrobe, /nude/i);
    assert.doesNotMatch(r.wardrobe, /jeans/i);
    assert.equal(r.isEnvironmentalShot, false);
});

test('Prompt Director deterministic fallback keeps outdoor market + jeans, not indoor default', () => {
    const r = compileSceneDeterministic({
        rawPrompt: 'aesthetic lifestyle portrait, smiling warmly at camera',
        dialogueContext: FARMERS,
        companionAnchor: '(woman:1.4)',
        isCouple: false,
        isExplicit: false,
        companionGender: 'f',
    });
    assert.match(r.setting, /farmers market/i);
    assert.doesNotMatch(r.setting, /indoor environment/);
    assert.match(r.wardrobe, /jeans/i);
    assert.match(r.wardrobe, /t-shirt/i);
    assert.equal(r.isEnvironmentalShot, true);
    assert.match(r.compiledPrompt, /farmers market/i);
    assert.match(r.compiledPrompt, /jeans/i);
});

test('sceneHas* helpers treat market / jeans / outdoor as specified so director does not fill indoor', () => {
    const sceneText = '(wearing jeans and a tee:1.4) outdoor farmers-market photo';
    assert.equal(hasUserSpecifiedWardrobe(sceneText), true);
    assert.equal(hasUserSpecifiedSetting(sceneText), true);
    const indoorDefault = 'natural modern indoor environment with authentic details';
    assert.equal(hasUserSpecifiedSetting(indoorDefault) && hasUserSpecifiedSetting(sceneText), true);
});

test('skip Prompt Director LLM when the user already named setting and wardrobe (saves up to 6s)', () => {
    assert.equal(shouldSkipPromptDirectorLlm(true, true), true);
    assert.equal(shouldSkipPromptDirectorLlm(true, false), false);
    assert.equal(shouldSkipPromptDirectorLlm(false, true), false);
});

test('jeans+tee negatives fight character-sheet crop tops; explicit path stays empty', () => {
    const attire = extractLifestyleAttire(FARMERS);
    assert.match(outfitConflictNegatives(attire, false), /crop top/);
    assert.equal(outfitConflictNegatives(attire, true), '');
    assert.equal(outfitConflictNegatives(null, false), '');
});

test('likeness scale drops when the user named an outfit so clothing can change', () => {
    assert.equal(lifestyleIpAdapterScale(0.6, false), 0.6);
    assert.equal(lifestyleIpAdapterScale(0.6, true), 0.42);
    assert.equal(lifestylePulidIdWeight(0.8, true), 0.55);
    assert.equal(lifestylePulidIdWeight(0.8, false), 0.8);
});

test('Gemini hedge is as aggressive as ModelsLab; generate timeout is under 20s', () => {
    assert.equal(GEMINI_HEDGE_AFTER_MS, MODELSLAB_HEDGE_AFTER_MS);
    assert.ok(GEMINI_GENERATE_TIMEOUT_MS <= 18_000);
    assert.ok(GEMINI_GENERATE_TIMEOUT_MS > GEMINI_HEDGE_AFTER_MS);
});

test('current-turn user message bedroom request overrides old farmers-market context', () => {
    const bedroomAsk = 'nude on the bed';
    const overlay = overlayThisTurnUserScene(bedroomAsk);
    assert.equal(overlay.clearLifestyleAttire, true);
    assert.match(overlay.attire || '', /nude/);
    assert.match(overlay.setting || '', /bedroom/);

    const leftover = 'clothed photo at farmers market, blue denim jeans and a casual crewneck t-shirt';
    const merged = mergeThisTurnUserScene(leftover, bedroomAsk);
    assert.equal(merged.merged, true);
    assert.match(merged.lock, /bedroom/);
    assert.doesNotMatch(merged.prompt, /farmers market/i);
    assert.doesNotMatch(merged.prompt, /jeans/i);
});

test('extractLifestyleSetting prefers bed when both bed and market are mentioned', () => {
    const bed = extractLifestyleSetting('nude on the bed');
    assert.match(bed || '', /bedroom/);
    const market = extractLifestyleSetting('farmers market');
    assert.match(market || '', /outdoor.*market/i);
});

test('lifestyle face refine is best-effort and shorter than explicit fail-closed retries', () => {
    const life = decideLifestyleFaceRefine({
        isExplicit: false,
        isEnvironmentalShot: true,
        isFullBodyShot: false,
        isJointImage: false,
    });
    assert.equal(life.run, true);
    assert.equal(life.requireCompanionSwap, false);
    assert.equal(life.skipVisionDetect, true);
    assert.deepEqual([...life.timeouts], [...LIFESTYLE_FACE_SWAP_TIMEOUTS_MS]);
    assert.ok(life.timeouts.reduce((a, b) => a + b, 0) < FACE_SWAP_ATTEMPT_TIMEOUTS_MS.reduce((a, b) => a + b, 0));

    const explicit = decideLifestyleFaceRefine({
        isExplicit: true,
        isEnvironmentalShot: true,
        isFullBodyShot: true,
        isJointImage: false,
    });
    assert.equal(explicit.requireCompanionSwap, true);
    assert.deepEqual([...explicit.timeouts], [...FACE_SWAP_ATTEMPT_TIMEOUTS_MS]);

    assert.equal(
        decideHarmonizationOutcome({
            requireCompanion: life.requireCompanionSwap,
            companionRequested: true,
            companionOk: false,
            partnerOk: false,
        }),
        'base',
        'lifestyle refine miss delivers the base photo',
    );
    assert.equal(
        decideHarmonizationOutcome({
            requireCompanion: explicit.requireCompanionSwap,
            companionRequested: true,
            companionOk: false,
            partnerOk: false,
        }),
        'fail_companion',
        'explicit refine miss still fails closed',
    );
});
