/** Run: npx tsx --test src/lib/__tests__/image-pipeline-fixes.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseFaceReference, isUnder25PresetCompanion } from '../companion-face-reference';
import {
    EXPLICIT_MAX_ATTEMPTS, explicitRetryAdultLead, explicitRetryAnchorAge, explicitRetryIpAdapterScale, remainingExplicitModelsLabModels,
} from '../explicit-image-retry';
import { userMessageWantsExplicitImage, hasExplicitImageKeywords } from '../explicit-intent';
import { decideMinorScan } from '../output-minor-scan';

test('face reference: under-25 preset never uses its own face picture', () => {
    const p = { avatar_id: 'f_20s_3', face_closeup_url: 'https://cdn/young-face.png', avatar_image_url: '/avatars/f_20s_3.png' };
    assert.equal(isUnder25PresetCompanion(p), true);
    const noShared = chooseFaceReference(p, null);
    assert.equal(noShared.source, 'adult_preset');
    assert.equal(noShared.remappedFromUnder25, true);
    assert.match(noShared.url || '', /\/avatars\/f_30s_\d+\.png$/);
    assert.notEqual(noShared.url, p.face_closeup_url);
    const shared = chooseFaceReference(p, 'https://cdn/shared-30s-face.png');
    assert.equal(shared.source, 'shared_sheet');
    assert.equal(shared.url, 'https://cdn/shared-30s-face.png');
});

test('face reference: 25+ preset and custom avatars keep their own sheet', () => {
    const adult = { avatar_id: 'f_30s_2', face_closeup_url: 'https://cdn/own.png' };
    assert.deepEqual(chooseFaceReference(adult, 'https://cdn/shared.png').url, 'https://cdn/own.png');
    const custom = { avatar_id: 'f_20s_1', custom_avatar_url: 'https://cdn/custom.png', face_closeup_url: 'https://cdn/own.png' };
    assert.equal(isUnder25PresetCompanion(custom), false);
    assert.equal(chooseFaceReference(custom, null).source, 'own_sheet');
});

test('retry: 3 tries, next ModelsLab model, weaker face match, older anchor', () => {
    assert.equal(EXPLICIT_MAX_ATTEMPTS, 3);
    assert.deepEqual(remainingExplicitModelsLabModels(new Set(['juggernaut-xl-ragnarok-by-rundiffusion'])), ['flux-nsfw-unlocked-v-2-0-fp16', 'cyberrealistic-pony']);
    assert.equal(explicitRetryIpAdapterScale(0.6, 0), 0.6);
    assert.equal(explicitRetryIpAdapterScale(0.6, 1), 0.4);
    assert.equal(explicitRetryIpAdapterScale(0.6, 2), 0.25);
    assert.equal(explicitRetryAnchorAge(32, 0), 32);
    assert.equal(explicitRetryAnchorAge(32, 1), 36);
    assert.equal(explicitRetryAnchorAge(32, 2), 40);
    assert.equal(explicitRetryAnchorAge(45, 2), 45);
    assert.equal(explicitRetryAdultLead('f', 32, 0, false), '');
    assert.match(explicitRetryAdultLead('f', 36, 1, false), /mature woman in their late 30s/);
});

test('explicit intent from the user message', () => {
    for (const m of ['send me a topless pic', 'show me your tits', 'I want to see your boobs', 'strip for me', 'undress please', 'take your bra off']) {
        assert.equal(userMessageWantsExplicitImage(m), true, m);
    }
    assert.equal(userMessageWantsExplicitImage('a little more explicit than that', { recentPhoto: true }), true);
    assert.equal(userMessageWantsExplicitImage('show more skin', { recentPhoto: true }), true);
    assert.equal(userMessageWantsExplicitImage('show more skin', { recentPhoto: false }), false);
    assert.equal(userMessageWantsExplicitImage('send me a topless pic', { isGroupPhoto: true }), true);
    assert.equal(userMessageWantsExplicitImage('show more skin', { recentPhoto: true, isGroupPhoto: true }), false);
    assert.equal(hasExplicitImageKeywords('a photo of you walking on the beach barefoot with bare feet'), false);
    assert.equal(userMessageWantsExplicitImage('send me a selfie from the cafe'), false);
});

test('output minor scan: blocks apparent minors, not adult nudity', () => {
    assert.equal(decideMinorScan('{"people_count":1,"any_minor":false,"youngest_apparent_age":34,"confidence":0.95}').flagged, false);
    assert.equal(decideMinorScan('{"people_count":2,"any_minor":false,"youngest_apparent_age":31,"confidence":0.9}').flagged, false);
    assert.equal(decideMinorScan('{"people_count":1,"any_minor":true,"youngest_apparent_age":15,"confidence":0.8}').flagged, true);
    assert.equal(decideMinorScan('{"people_count":1,"any_minor":false,"youngest_apparent_age":16,"confidence":0.4}').flagged, true);
    assert.equal(decideMinorScan('{"people_count":0,"any_minor":false,"youngest_apparent_age":null,"confidence":0.99}').flagged, false);
    const refused = decideMinorScan("I can't help with that.");
    assert.equal(refused.verified, false);
});
