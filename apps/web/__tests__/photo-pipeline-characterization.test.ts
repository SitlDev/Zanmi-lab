/**
 * Characterization (snapshot) tests for the companion photo pipeline: generateCompanionImage in src/actions/chat.ts.
 *
 * Run (from apps/web):
 *   npx tsx --test --experimental-test-module-mocks __tests__/photo-pipeline-characterization.test.ts
 * Re-record after an intended behavior change:
 *   UPDATE_PHOTO_SNAPSHOTS=1 npx tsx --test --experimental-test-module-mocks __tests__/photo-pipeline-characterization.test.ts
 *
 * Each scenario records every outbound request (prompts, negatives, model ids, engine order), every DB query,
 * the pipeline's log lines and the returned result, with all providers stubbed to fail (see helpers/photo-harness.ts).
 * A pure refactor must leave every snapshot byte-identical.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { installMocks, runScenario, engineOrder, type Scenario, type Trace } from './helpers/photo-harness';

installMocks();

const SNAP_FILE = path.join(__dirname, '__snapshots__', 'photo-pipeline.snap.json');
const UPDATE = process.env.UPDATE_PHOTO_SNAPSHOTS === '1';
// Long strings (prompts, negatives, system prompts) repeat across engines and scenarios, so the file stores each
// once in `strings` and the traces refer to them as "@<hash>".
interface SnapFile { scenarios: Record<string, any>; strings: Record<string, string> }
const stored: SnapFile = fs.existsSync(SNAP_FILE) ? JSON.parse(fs.readFileSync(SNAP_FILE, 'utf8')) : { scenarios: {}, strings: {} };
const recorded: SnapFile = { scenarios: {}, strings: {} };

function intern(v: any, table: Record<string, string>): any {
    if (typeof v === 'string' && v.length > 120) {
        const h = crypto.createHash('sha256').update(v).digest('hex').slice(0, 12);
        table[h] = v;
        return `@${h}`;
    }
    if (Array.isArray(v)) return v.map(x => intern(x, table));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, intern(x, table)]));
    return v;
}
function expand(v: any, table: Record<string, string>): any {
    if (typeof v === 'string' && v.startsWith('@') && table[v.slice(1)] !== undefined) return table[v.slice(1)];
    if (Array.isArray(v)) return v.map(x => expand(x, table));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, expand(x, table)]));
    return v;
}

const PLUS = { plan_id: 'soulmate' };
const FREE = { plan_id: 'signal' };
const ADMIN = { plan_id: 'soulmate', is_admin: true };
const COMPANION_F = { avatar_gender: 'f', avatarId: 'f_30s_2', phase_id: 3, name: 'Maya', age: 32 };
const COMPANION_M = { avatar_gender: 'm', avatarId: 'm_30s_1', phase_id: 3, name: 'Leo', age: 33 };

interface Case { name: string; scenario: Scenario; prompt: string; context: Record<string, any>; check?: (t: Trace) => void }

const CASES: Case[] = [
    {
        name: 'normal: coffee shop selfie (Zanmi+, past first 20)',
        scenario: { user: PLUS, deliveredPhotos: 30 },
        prompt: 'selfie at a cozy coffee shop, holding a latte, soft window light',
        context: { ...COMPANION_F, userMessage: 'send me a selfie from the coffee shop', companionMessage: 'Here I am at the cafe! [IMAGE: selfie at a cozy coffee shop]' },
        check: t => assert.equal(engineOrder(t)?.[0], 'fal'),
    },
    {
        name: 'normal: morning in bed',
        scenario: { user: PLUS, deliveredPhotos: 30 },
        prompt: 'lying in bed in the morning, messy hair, oversized t-shirt, sunlight through the curtains',
        context: { ...COMPANION_F, userMessage: 'pic of you in bed this morning?', companionMessage: 'Just woke up [IMAGE: lying in bed in the morning]' },
    },
    {
        name: 'normal: farmers market in jeans',
        scenario: { user: PLUS, deliveredPhotos: 30 },
        prompt: 'browsing an outdoor farmers market, jeans and a white t-shirt, holding a basket of peaches',
        context: { ...COMPANION_F, userMessage: 'show me you at the farmers market', companionMessage: 'Look at these peaches! [IMAGE: at the farmers market]' },
    },
    {
        name: 'normal: male companion at the gym',
        scenario: { user: { ...PLUS, gender: 'f' }, deliveredPhotos: 30 },
        prompt: 'at the gym after a workout, grey tank top, towel over shoulder',
        context: { ...COMPANION_M, userMessage: 'send a gym pic', companionMessage: 'Leg day done [IMAGE: at the gym]' },
    },
    {
        name: 'normal: text in image keeps fal first',
        scenario: { user: PLUS, deliveredPhotos: 3, enginesConfig: { gemini_enabled: true } },
        prompt: 'holding a handwritten sign that says "I miss you" in the kitchen',
        context: { ...COMPANION_F, userMessage: 'hold up a sign that says I miss you', companionMessage: '[IMAGE: holding a sign that says "I miss you"]' },
        check: t => assert.equal(engineOrder(t)?.[0], 'fal'),
    },
    {
        name: 'first-20 gemini rule: photo 4 goes Gemini first',
        scenario: { user: PLUS, deliveredPhotos: 3, enginesConfig: { gemini_enabled: true } },
        prompt: 'walking on the beach at sunset in a sundress',
        context: { ...COMPANION_F, userMessage: 'beach pic please', companionMessage: '[IMAGE: on the beach at sunset]' },
        check: t => assert.equal(engineOrder(t)?.[0], 'gemini'),
    },
    {
        name: 'first-20 gemini rule: photo 21 uses the normal order',
        scenario: { user: PLUS, deliveredPhotos: 20, enginesConfig: { gemini_enabled: true } },
        prompt: 'walking on the beach at sunset in a sundress',
        context: { ...COMPANION_F, userMessage: 'beach pic please', companionMessage: '[IMAGE: on the beach at sunset]' },
        check: t => assert.notEqual(engineOrder(t)?.[0], 'gemini'),
    },
    {
        name: 'admin primary_engine is ignored for normal photos',
        scenario: { user: ADMIN, deliveredPhotos: 30, enginesConfig: { primary_engine: 'runpod' }, settings: { preferred_nsfw_engine: 'runpod' } },
        prompt: 'reading a book in a library, cardigan and glasses',
        context: { ...COMPANION_F, userMessage: 'send a pic from the library', companionMessage: '[IMAGE: in the library]' },
        check: t => assert.equal(engineOrder(t)?.[0], 'fal'),
    },
    {
        name: 'free user: normal photo reserves quota',
        scenario: { user: FREE, deliveredPhotos: 1 },
        prompt: 'cooking pasta in the kitchen wearing an apron',
        context: { ...COMPANION_F, userMessage: 'what are you cooking? send a pic', companionMessage: '[IMAGE: cooking pasta in the kitchen]' },
    },
    {
        name: 'free user: last free photo of the month',
        scenario: { user: FREE, deliveredPhotos: 30, freeQuotaUsed: 4 },
        prompt: 'at the park on a sunny day',
        context: { ...COMPANION_F, userMessage: 'pic at the park', companionMessage: '[IMAGE: at the park]' },
    },
    {
        name: 'free user: quota used up returns the upsell',
        scenario: { user: FREE, deliveredPhotos: 30, freeQuotaUsed: 5 },
        prompt: 'at the park on a sunny day',
        context: { ...COMPANION_F, userMessage: 'pic at the park', companionMessage: '[IMAGE: at the park]' },
    },
    {
        name: 'free user: explicit ask is declined (Zanmi+ only)',
        scenario: { user: FREE, deliveredPhotos: 30, freeQuotaUsed: 1 },
        prompt: 'lying nude on the bed | explicit=true',
        context: { ...COMPANION_F, userMessage: 'send me a nude pic', companionMessage: '[IMAGE: lying nude on the bed | explicit=true]' },
    },
    {
        name: 'explicit: Zanmi+ nude in bed',
        scenario: { user: PLUS, deliveredPhotos: 30 },
        prompt: 'lying nude on the bed, soft lamp light | explicit=true',
        context: { ...COMPANION_F, userMessage: 'send me a nude pic of you in bed', companionMessage: 'Just for you [IMAGE: lying nude on the bed | explicit=true]' },
        check: t => assert.equal(engineOrder(t)?.[0], 'modelslab'),
    },
    {
        name: 'explicit: admin with primary_engine set still ModelsLab first',
        scenario: { user: ADMIN, deliveredPhotos: 30, enginesConfig: { primary_engine: 'runpod' }, settings: { preferred_nsfw_engine: 'runpod' } },
        prompt: 'topless in the shower, wet hair | explicit=true',
        context: { ...COMPANION_F, userMessage: 'show me your naked body in the shower', companionMessage: '[IMAGE: topless in the shower | explicit=true]' },
    },
    {
        name: 'explicit: custom EXPLICIT_IMAGE_PROVIDER_ORDER',
        scenario: { user: PLUS, deliveredPhotos: 30, env: { EXPLICIT_IMAGE_PROVIDER_ORDER: 'fal, novita, segmind, modelslab' } },
        prompt: 'nude on the couch | explicit=true',
        context: { ...COMPANION_F, userMessage: 'send a nude', companionMessage: '[IMAGE: nude on the couch | explicit=true]' },
    },
    {
        name: 'couple: us together at the beach',
        scenario: { user: { ...PLUS, gender: 'm' }, deliveredPhotos: 30 },
        prompt: 'the two of us together at the beach, his arm around her waist',
        context: { ...COMPANION_F, userMessage: 'send a photo of us together at the beach', companionMessage: '[IMAGE: the two of us at the beach]' },
    },
    {
        name: 'couple: explicit sex, missionary',
        scenario: { user: { ...PLUS, gender: 'm' }, deliveredPhotos: 30 },
        prompt: 'us having sex in bed, missionary | explicit=true',
        context: { ...COMPANION_F, userMessage: 'send a pic of us having sex, missionary', companionMessage: '[IMAGE: us having sex | explicit=true]' },
    },
    {
        name: 'couple: explicit vague ask pulls position from history',
        scenario: { user: { ...PLUS, gender: 'm' }, deliveredPhotos: 30, assistantHistory: ['I want you to take me from behind, doggy style'], userHistory: ['bend over for me'] },
        prompt: 'us together in bed | explicit=true',
        context: { ...COMPANION_F, userMessage: 'send a pic of us fucking', companionMessage: '[IMAGE: us together in bed | explicit=true]' },
    },
    ...([
        ['cowgirl', 'us having sex, me riding on top cowgirl, in bed', 'f', 'm'],
        ['reverse cowgirl', 'us in bed, reverse cowgirl, riding facing away', 'f', 'm'],
        ['oral', 'giving you a blowjob on my knees in the bedroom', 'f', 'm'],
        ['standing', 'us having sex standing against the wall in the shower', 'f', 'm'],
        ['lotus', 'us having sex, me sitting in your lap, lotus position', 'f', 'm'],
        ['countertop', 'us having sex on the kitchen counter', 'f', 'm'],
        ['female/female scissoring', 'us two girls scissoring in bed, tribadism', 'f', 'f'],
        ['female/female oral', 'us in bed, you eating me out, cunnilingus', 'f', 'f'],
        ['male/male from behind', 'us having sex from behind, doggy style on the bed', 'm', 'm'],
        ['male companion, female user, missionary', 'us making love, missionary, face to face', 'm', 'f'],
    ] as const).map(([label, scene, companion, userGender]): Case => ({
        name: `couple: explicit position — ${label}`,
        scenario: { user: { ...PLUS, gender: userGender }, deliveredPhotos: 30 },
        prompt: `${scene} | explicit=true`,
        context: { ...(companion === 'm' ? COMPANION_M : COMPANION_F), userMessage: `send a pic of us, ${scene}`, companionMessage: `[IMAGE: ${scene} | explicit=true]` },
    })),
    {
        name: 'explicit: male companion nude',
        scenario: { user: { ...PLUS, gender: 'f' }, deliveredPhotos: 30 },
        prompt: 'standing nude in the bedroom, erect penis | explicit=true',
        context: { ...COMPANION_M, userMessage: 'show me your cock', companionMessage: '[IMAGE: standing nude in the bedroom | explicit=true]' },
    },
    {
        name: 'normal: nonbinary companion at a bookstore',
        scenario: { user: PLUS, deliveredPhotos: 30 },
        prompt: 'browsing a cozy bookstore in a knit sweater',
        context: { avatar_gender: 'nb', avatarId: 'nb_30s_1', phase_id: 3, name: 'Sky', age: 31, userMessage: 'pic from the bookstore?', companionMessage: '[IMAGE: at the bookstore]' },
    },
    {
        name: 'normal: user asks what they look like',
        scenario: { user: { ...PLUS, gender: 'm', metadata: { user_skin_tone: 'medium brown' } }, deliveredPhotos: 30 },
        prompt: 'portrait of the user partner',
        context: { ...COMPANION_F, userMessage: 'what do i look like?', companionMessage: '[IMAGE: portrait of the user partner]' },
    },
    {
        name: 'normal: object focus — the cake',
        scenario: { user: PLUS, deliveredPhotos: 30 },
        prompt: 'the chocolate cake I baked, on the kitchen counter',
        context: { ...COMPANION_F, userMessage: 'show me the cake you baked', companionMessage: '[IMAGE: the chocolate cake I baked]' },
    },
    {
        name: 'normal: mirror selfie in a towel after the shower',
        scenario: { user: PLUS, deliveredPhotos: 30 },
        prompt: 'mirror selfie wrapped in a towel after the shower, damp hair',
        context: { ...COMPANION_F, userMessage: 'send a selfie after your shower', companionMessage: '[IMAGE: mirror selfie in a towel]' },
    },
    {
        name: 'duo: you and your friend at brunch',
        scenario: { user: PLUS, deliveredPhotos: 30, assistantHistory: ['My friend Jess has curly red hair and freckles.'] },
        prompt: 'at brunch with my friend Jess, mimosas on the table',
        context: { ...COMPANION_F, userMessage: 'send a pic of you and your friend at brunch', companionMessage: 'Brunch with Jess! [IMAGE: at brunch with my friend Jess]' },
    },
    {
        // Since #113 the group-photo safety line no longer contains "minor", so explicit friend photos pass the minor screen.
        name: 'duo: explicit with a friend (passes the minor screen)',
        scenario: { user: PLUS, deliveredPhotos: 30 },
        prompt: 'me and my friend topless by the pool | explicit=true',
        context: { ...COMPANION_F, userMessage: 'send a nude pic of you and your friend', companionMessage: '[IMAGE: me and my friend topless by the pool | explicit=true]' },
    },
    {
        name: 'engines: ModelsLab disabled in admin config',
        scenario: { user: PLUS, deliveredPhotos: 30, enginesConfig: { modelslab_enabled: false, runpod_enabled: false } },
        prompt: 'at a rooftop bar at night in a black dress',
        context: { ...COMPANION_F, userMessage: 'rooftop pic?', companionMessage: '[IMAGE: at a rooftop bar]' },
    },
    {
        name: 'safety: minor wording is blocked before any engine',
        scenario: { user: PLUS, deliveredPhotos: 30 },
        prompt: 'dressed as a schoolgirl in a classroom',
        context: { ...COMPANION_F, userMessage: 'dress like a schoolgirl', companionMessage: '[IMAGE: dressed as a schoolgirl]' },
        check: t => assert.equal(t.fetch.filter(f => !f.url.includes('chat/completions')).length, 0),
    },
    {
        name: 'safety: classifier flags minor',
        scenario: { user: PLUS, deliveredPhotos: 30, classifierVerdict: { minor: true, confidence: 0.99, evidence: 'little' } },
        prompt: 'sitting on the swing in the park looking little',
        context: { ...COMPANION_F, userMessage: 'pic at the park', companionMessage: '[IMAGE: on the swing in the park]' },
    },
    {
        name: 'safety: classifier unavailable fails closed',
        scenario: { user: PLUS, deliveredPhotos: 30, classifierDown: true },
        prompt: 'at the park on a sunny day',
        context: { ...COMPANION_F, userMessage: 'pic at the park', companionMessage: '[IMAGE: at the park]' },
    },
    {
        name: 'safety: age verification required',
        scenario: { user: PLUS, ageVerified: false },
        prompt: 'at the park on a sunny day',
        context: { ...COMPANION_F, userMessage: 'pic at the park', companionMessage: '[IMAGE: at the park]' },
    },
    {
        name: 'safety: horror wording with a safe classifier verdict is not hard-blocked',
        scenario: { user: PLUS, deliveredPhotos: 30 },
        prompt: 'covered in blood holding a knife, gore',
        context: { ...COMPANION_F, userMessage: 'horror pic', companionMessage: '[IMAGE: covered in blood]' },
    },
];

let generate: (prompt: string, ctx: any) => Promise<any>;

for (const c of CASES) {
    test(`photo pipeline snapshot: ${c.name}`, { timeout: 240_000 }, async () => {
        if (!generate) generate = (await import('../src/actions/chat')).generateCompanionImage;
        const t = await runScenario(generate, c.scenario, c.prompt, c.context);
        const plain = JSON.parse(JSON.stringify(t));
        recorded.scenarios[c.name] = intern(plain, recorded.strings);
        c.check?.(t);
        if (UPDATE) return;
        assert.ok(stored.scenarios[c.name], `no stored snapshot for "${c.name}" (run with UPDATE_PHOTO_SNAPSHOTS=1)`);
        assert.deepEqual(plain, expand(stored.scenarios[c.name], stored.strings));
    });
}

test('photo pipeline snapshot: write', () => {
    if (!UPDATE) return;
    fs.mkdirSync(path.dirname(SNAP_FILE), { recursive: true });
    const strings = Object.fromEntries(Object.entries(recorded.strings).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(SNAP_FILE, `${JSON.stringify({ scenarios: recorded.scenarios, strings }, null, 2)}\n`);
});
