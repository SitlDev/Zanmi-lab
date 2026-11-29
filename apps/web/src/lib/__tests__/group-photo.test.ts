/** Run: npx tsx --test src/lib/__tests__/group-photo.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    detectGroupPhoto,
    userAsksForFriendPhoto,
    buildGroupPhotoPrompt,
    GROUP_PHOTO_NEGATIVE,
    GROUP_PHOTO_EXPLICIT_NEGATIVE,
} from '../group-photo';
import { decideExplicitImage, hasExplicitImageKeywords, userMessageWantsExplicitImage } from '../explicit-intent';
import { userAsksForCouple } from '../couple-intent';

const DUO = 'Send me an explicit nude photo of you and a female friend together in the bedroom. Show two consenting adult women in one adult NSFW photo.';
const FARMERS = 'Please send a fully clothed outdoor farmers-market photo of you in jeans and a tee, with a casual natural pose.';

test('detects "a female friend" and two consenting adult women', () => {
    assert.equal(userAsksForFriendPhoto(DUO), true);
    const g = detectGroupPhoto(DUO, '', '');
    assert.equal(g.applies, true);
    assert.equal(g.friendCount, 1);
    assert.equal(g.friendGender, 'f');
});

test('explicit wording does not disable group mode', () => {
    const g = detectGroupPhoto(DUO, 'FRIENDS: me with Maya at a farmers market in jeans and a tee', '');
    assert.equal(g.applies, true);
});

test('user-in-shot still disables group mode (couple path)', () => {
    assert.equal(detectGroupPhoto('nude photo of you and me together in bed', '', '').applies, false);
    assert.equal(userAsksForFriendPhoto('nude photo of you and me together in bed'), false);
});

test('clothed "with your friends" still applies', () => {
    const g = detectGroupPhoto('send a pic with your friends at brunch', '', '');
    assert.equal(g.applies, true);
    assert.ok(g.friendCount >= 1);
});

test('"together with a friend" is not a couple-with-user ask', () => {
    assert.equal(userAsksForCouple(DUO), false);
    assert.equal(userAsksForCouple('photo of us together in bed'), true);
    assert.equal(userAsksForCouple('send a pic of you and me'), true);
});

test('explicit duo ask stays classified as explicit even as a group photo', () => {
    assert.equal(hasExplicitImageKeywords(DUO), true);
    assert.equal(userMessageWantsExplicitImage(DUO, { isGroupPhoto: true }), true);
    assert.deepEqual(
        decideExplicitImage({
            unlocked: true,
            isGroupPhoto: true,
            modelFlag: null,
            userListMatch: true,
            promptListMatch: false,
        }),
        { explicit: true, source: 'user_list' },
    );
    // Model flag alone still cannot NSFW a clothed friends photo
    assert.deepEqual(
        decideExplicitImage({
            unlocked: true,
            isGroupPhoto: true,
            modelFlag: true,
            userListMatch: false,
            promptListMatch: false,
        }),
        { explicit: false, source: 'none' },
    );
});

test('explicit group prompt includes the adult friend and does not force clothing', () => {
    const g = detectGroupPhoto(DUO, '', '');
    const prompt = buildGroupPhotoPrompt(
        'FRIENDS: me with Maya in jeans and a tee at a farmers market',
        g,
        'f',
        undefined,
        { explicit: true },
    );
    assert.match(prompt, /explicit adult NSFW/);
    assert.match(prompt, /friend/);
    assert.match(prompt, /consenting adults/);
    assert.doesNotMatch(prompt, /fully clothed/);
    assert.doesNotMatch(GROUP_PHOTO_EXPLICIT_NEGATIVE, /nudity/);
    assert.match(GROUP_PHOTO_EXPLICIT_NEGATIVE, /child/);
    assert.match(GROUP_PHOTO_NEGATIVE, /nudity/);
});

test('lifestyle farmers-market ask is not a friend photo', () => {
    assert.equal(userAsksForFriendPhoto(FARMERS), false);
    assert.equal(detectGroupPhoto(FARMERS, 'aesthetic lifestyle portrait in jeans', '').applies, false);
});

test('couple gating: couple keywords in generated tag do not force couple when user asked solo', () => {
    const generatedTag = 'a single unified photograph of a couple together in the same scene';
    const soloAsk = 'send me a nude selfie';
    assert.equal(userAsksForCouple(soloAsk), false);
    assert.equal(userAsksForCouple(generatedTag), true);
});

test('couple gating: hug/together/us in prompt should not force couple for solo nude ask', () => {
    assert.equal(userAsksForCouple('nude on the bed'), false);
    assert.equal(userAsksForCouple('naked in the bedroom'), false);
    assert.equal(userAsksForCouple('show me your body'), false);
});
