/** Run: npx tsx --test src/lib/__tests__/explicit-intent.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    containsExplicitWording, hasExplicitImageKeywords, isMaleGenitaliaPrompt, normalizeImageTagExplicitFlags,
    parseImageTagExplicitFlag, promptDepictsNudity, promptIsExplicitImage, userMessageWantsExplicitImage, withExplicitFlag,
} from '../explicit-intent';

test('user message: slang and phrases count', () => {
    const yes = [
        'send nudes', 'send me a nude', 'show me your tits', 'I wanna see your boobies', 'titties pic pls', 'topless selfie?',
        'strip for me', 'take your clothes off', 'take off your bra', 'bra off babe', 'get naked for me', 'pic in your birthday suit',
        'show me your pussy', 'show me your cock', 'nsfw pic', 'send something explicit', 'a photo of your bare breasts',
        'show me your ass', 'send a pic of your butt', 'pic of us having sex', 'show me your dick', 'photo of us making love',
        'send me a blowjob pic', 'you in the nude',
    ];
    for (const m of yes) assert.equal(hasExplicitImageKeywords(m), true, m);
});

test('user message: false positives do not count', () => {
    const no = [
        'a photo of you walking barefoot with bare feet', 'bare walls in my new place', 'that was a kick ass photo', 'you kick ass',
        "you're such a badass", 'send a pic, you have so much sex appeal', 'pic from the opposite sex section lol', 'what a pain in the ass, send a selfie',
        'show me the comic strip', 'pic of the vegas strip', 'send me a selfie from the cafe', 'show me your outfit', 'my ass is tired from the gym',
        'class photo', 'be explicit about where you are, send a pic', 'pic of my oral presentation', 'sexes', 'top off my coffee',
    ];
    for (const m of no) assert.equal(hasExplicitImageKeywords(m), false, m);
});

test('broad words need photo wording in a user message', () => {
    assert.equal(hasExplicitImageKeywords('I love your ass'), false);
    assert.equal(hasExplicitImageKeywords('we should have sex'), false);
    assert.equal(hasExplicitImageKeywords('show me that ass'), true);
    assert.equal(containsExplicitWording('we should have sex'), true); // conversation-level check is broader
    assert.equal(containsExplicitWording('kick ass'), false);
});

test('escalation and group photos', () => {
    assert.equal(userMessageWantsExplicitImage('a little more explicit than that', { recentPhoto: true }), true);
    assert.equal(userMessageWantsExplicitImage('show more skin', { recentPhoto: false }), false);
    // Direct explicit wording still counts for a friends photo ("nude with a friend").
    assert.equal(userMessageWantsExplicitImage('send me a topless pic', { isGroupPhoto: true }), true);
    assert.equal(userMessageWantsExplicitImage(
        'Send me an explicit nude photo of you and a female friend together in the bedroom. Show two consenting adult women in one adult NSFW photo.',
        { isGroupPhoto: true },
    ), true);
    // Escalation-only follow-ups still do not flip a clothed friends photo.
    assert.equal(userMessageWantsExplicitImage('show more skin', { recentPhoto: true, isGroupPhoto: true }), false);
});

test('image prompts', () => {
    assert.equal(promptIsExplicitImage('lying on white sheets, completely naked, soft light'), true);
    assert.equal(promptIsExplicitImage('COUPLE: intimate passionate moment, natural bare skin'), true);
    assert.equal(promptIsExplicitImage('couple having sex in bed'), true);
    assert.equal(promptIsExplicitImage('walking on the beach, bare feet in the sand, sundress'), false);
    assert.equal(promptIsExplicitImage('portrait full of sex appeal, red dress'), false);
    assert.equal(promptIsExplicitImage('wearing a cowgirl hat at the rodeo with her doggy'), false);
    assert.equal(isMaleGenitaliaPrompt('man with an erect posture holding tennis balls'), false);
    assert.equal(isMaleGenitaliaPrompt('nude man, erect penis visible'), true);
    assert.equal(promptDepictsNudity('explicit details of the city skyline'), false);
    assert.equal(promptDepictsNudity('topless on the balcony'), true);
});

test('tag flag parsing', () => {
    assert.deepEqual(parseImageTagExplicitFlag('naked on the bed | explicit=true'), { prompt: 'naked on the bed', explicit: true });
    assert.deepEqual(parseImageTagExplicitFlag('explicit=true: naked on the bed'), { prompt: 'naked on the bed', explicit: true });
    assert.deepEqual(parseImageTagExplicitFlag('[IMAGE explicit=true: naked on the bed]'), { prompt: 'naked on the bed', explicit: true });
    assert.deepEqual(parseImageTagExplicitFlag('cafe selfie | explicit=false'), { prompt: 'cafe selfie', explicit: false });
    assert.deepEqual(parseImageTagExplicitFlag('COUPLE: dinner date'), { prompt: 'COUPLE: dinner date', explicit: null });
    assert.deepEqual(parseImageTagExplicitFlag('naked on the bed [EXPLICIT]'), { prompt: 'naked on the bed', explicit: true });
    assert.equal(withExplicitFlag('x', true), 'x | explicit=true');
    assert.equal(withExplicitFlag('x', false), 'x');
});

test('tag normalization (backward compatible)', () => {
    const plain = 'hey babe [IMAGE: COUPLE: dinner date, candlelight]';
    assert.deepEqual(normalizeImageTagExplicitFlags(plain, true), { text: plain, flagged: false });
    assert.deepEqual(
        normalizeImageTagExplicitFlags('for you [IMAGE explicit=true: lying on sheets, naked]', true),
        { text: 'for you [IMAGE: lying on sheets, naked | explicit=true]', flagged: true },
    );
    assert.deepEqual(
        normalizeImageTagExplicitFlags('mm [IMAGE: COUPLE: in bed together | explicit=true]', true),
        { text: 'mm [IMAGE: COUPLE: in bed together | explicit=true]', flagged: true },
    );
    assert.deepEqual(
        normalizeImageTagExplicitFlags('look [IMAGE: on the bed, naked] [EXPLICIT]', true),
        { text: 'look [IMAGE: on the bed, naked | explicit=true]', flagged: true },
    );
    // free users: flag dropped
    assert.deepEqual(
        normalizeImageTagExplicitFlags('[IMAGE: on the bed | explicit=true]', false),
        { text: '[IMAGE: on the bed]', flagged: false },
    );
    assert.deepEqual(normalizeImageTagExplicitFlags('[IMAGE: cafe | explicit=false]', true), { text: '[IMAGE: cafe]', flagged: false });
});
