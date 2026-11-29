/**
 * Explicit photos never call fal, and the uncensored ModelsLab models race among themselves (end-to-end through
 * generateCompanionImage, with the photo harness stubs). Run (from apps/web):
 *   npx tsx --test --experimental-test-module-mocks __tests__/explicit-no-fal-race.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installMocks, runScenario, engineOrder, type Scenario, type Trace } from './helpers/photo-harness';

installMocks();

const PLUS = { plan_id: 'soulmate' };
const COMPANION_F = { avatar_gender: 'f', avatarId: 'f_30s_2', phase_id: 3, name: 'Maya', age: 32 };
const isFal = (url: string) => /(^|\/\/)([a-z0-9-]+\.)?fal\.(run|ai|media)\b|fal-ai\//i.test(url);
const json = (status: number, obj: any) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
// 1x1 PNG so the placeholder check can read real pixels.
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

let generate: (prompt: string, ctx: any) => Promise<any>;
async function run(scenario: Scenario, prompt: string, context: Record<string, any>): Promise<Trace> {
    if (!generate) generate = (await import('../src/actions/chat')).generateCompanionImage;
    return runScenario(generate, scenario, prompt, context);
}

const EXPLICIT_ASKS: { name: string; scenario: Scenario; prompt: string; context: Record<string, any> }[] = [
    { name: 'solo nude', scenario: { user: PLUS, deliveredPhotos: 30 }, prompt: 'lying nude on the bed | explicit=true', context: { ...COMPANION_F, userMessage: 'send me a nude pic', companionMessage: '[IMAGE: lying nude on the bed | explicit=true]' } },
    { name: 'couple sex', scenario: { user: { ...PLUS, gender: 'm' }, deliveredPhotos: 30 }, prompt: 'us having sex in bed, missionary | explicit=true', context: { ...COMPANION_F, userMessage: 'send a pic of us having sex, missionary', companionMessage: '[IMAGE: us having sex | explicit=true]' } },
    { name: 'custom order listing fal first', scenario: { user: PLUS, deliveredPhotos: 30, env: { EXPLICIT_IMAGE_PROVIDER_ORDER: 'fal, modelslab, segmind' } }, prompt: 'nude on the couch | explicit=true', context: { ...COMPANION_F, userMessage: 'send a nude', companionMessage: '[IMAGE: nude on the couch | explicit=true]' } },
    { name: 'text in image (would put fal first for normal photos)', scenario: { user: PLUS, deliveredPhotos: 30 }, prompt: 'nude holding a sign that says "yours" | explicit=true', context: { ...COMPANION_F, userMessage: 'send a nude holding a sign that says yours', companionMessage: '[IMAGE: nude holding a sign that says "yours" | explicit=true]' } },
    { name: 'only fal and modelslab enabled', scenario: { user: PLUS, deliveredPhotos: 30, enginesConfig: { runpod_enabled: false, segmind_enabled: false, deepinfra_enabled: false, prodia_enabled: false, civitai_enabled: false, novita_enabled: false } }, prompt: 'topless in the shower | explicit=true', context: { ...COMPANION_F, userMessage: 'show me your naked body in the shower', companionMessage: '[IMAGE: topless in the shower | explicit=true]' } },
];

for (const c of EXPLICIT_ASKS) {
    test(`explicit photo never calls fal: ${c.name}`, { timeout: 240_000 }, async () => {
        const t = await run(c.scenario, c.prompt, c.context);
        const falCalls = t.fetch.filter(f => isFal(f.url));
        assert.deepEqual(falCalls.map(f => f.url), [], 'no request to fal');
        const order = engineOrder(t) || [];
        assert.ok(!order.includes('fal'), `engine order has no fal: ${order.join(' > ')}`);
        assert.equal(order[0], 'modelslab');
    });
}

test('normal photo still uses fal first (unchanged)', { timeout: 240_000 }, async () => {
    const t = await run({ user: PLUS, deliveredPhotos: 30 }, 'selfie at a cozy coffee shop', { ...COMPANION_F, userMessage: 'send me a selfie from the coffee shop', companionMessage: '[IMAGE: selfie at a cozy coffee shop]' });
    assert.equal(engineOrder(t)?.[0], 'fal');
    assert.ok(t.fetch.some(f => isFal(f.url)));
});

test('explicit race: Flux not accepted in time -> Pony also starts; first finisher wins once; Flux is not cancelled', { timeout: 240_000 }, async () => {
    const fluxSubmits: { abortedWhenAnswered: boolean }[] = [];
    let ponySubmits = 0;
    let fluxStartedAt = 0;
    let ponyStartedAt = 0;
    const scenario: Scenario = {
        user: PLUS,
        deliveredPhotos: 30,
        env: { EXPLICIT_MODEL_HEDGE_AFTER_MS: '50' },
        fetchOverride: async (url, body, init) => {
            if (url.includes('modelslab.com/api/v6/images/text2img') && body?.model_id === 'flux-nsfw-unlocked-v-2-0-fp16') {
                if (!fluxStartedAt) fluxStartedAt = Date.now();
                // Slow to accept (ModelsLab queue), then delivers an image of its own.
                await sleep(400);
                fluxSubmits.push({ abortedWhenAnswered: !!init?.signal?.aborted });
                return json(200, { status: 'success', output: ['https://img.modelslab.test/flux.jpg'] });
            }
            if (url.includes('modelslab.com/api/v6/images/text2img') && body?.model_id === 'cyberrealistic-pony') {
                ponySubmits++;
                if (!ponyStartedAt) ponyStartedAt = Date.now();
                return json(200, { status: 'success', output: ['https://img.modelslab.test/pony.jpg'] });
            }
            if (url.startsWith('https://img.modelslab.test/')) return new Response(PNG_1PX, { status: 200, headers: { 'content-type': 'image/png' } });
            return null;
        },
    };
    const t = await run(scenario, 'lying nude on the bed | explicit=true', { ...COMPANION_F, userMessage: 'send me a nude pic', companionMessage: '[IMAGE: lying nude on the bed | explicit=true]' });
    // Let the slow Flux submit answer after the photo was decided, and watch what it does.
    const late: string[] = [];
    const realLog = console.log;
    console.log = (...a: any[]) => { late.push(a.join(' ')); };
    try { await sleep(600); } finally { console.log = realLog; }

    assert.deepEqual(t.fetch.filter(f => isFal(f.url)).map(f => f.url), [], 'no request to fal');
    const hedgeLog = t.logs.find(l => l.includes('ModelsLab hedge:'));
    assert.ok(hedgeLog, 'hedge launched');
    assert.match(hedgeLog!, /CyberRealistic Pony started .* winner=CyberRealistic Pony/);
    assert.ok(ponyStartedAt >= fluxStartedAt, 'Pony starts after Flux (hedge, not a parallel start)');
    // Only the winner's image goes on: Pony's image is read for the placeholder check; Flux's late image never is.
    assert.ok(t.fetch.some(f => f.method === 'GET' && f.url === 'https://img.modelslab.test/pony.jpg'), 'winner image checked');
    assert.ok(!t.fetch.some(f => f.method === 'GET' && f.url === 'https://img.modelslab.test/flux.jpg'), 'loser image never processed');
    const ignored = [...t.logs, ...late].filter(l => l.includes('Flux NSFW Unlocked v2) finished after another model delivered; result ignored'));
    assert.equal(ignored.length, 1, 'the late Flux image is ignored, not delivered');
    // Flux was never cancelled: its submit request was still live when ModelsLab answered.
    assert.ok(fluxSubmits.length >= 1, 'Flux submit answered');
    assert.ok(fluxSubmits.every(s => !s.abortedWhenAnswered), 'Flux request was not aborted');
    assert.ok(ponySubmits >= 1);
});
