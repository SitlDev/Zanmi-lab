import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPLICIT_MODEL_HEDGE_AFTER_MS, explicitModelHedgeAfterMs, runHedgedModelCascade, type ModelRunHandle } from '../explicit-model-race';
import { EXPLICIT_BANNED_ENGINES, filterExplicitEngineQueue } from '../explicit-engine-queue';
import { EXPLICIT_MODELSLAB_MODEL_IDS, explicitModelAnchorAge } from '../explicit-image-retry';

/** Manual clock: timers fire only when advance() is called. */
function fakeClock() {
    let now = 0;
    let seq = 0;
    const timers = new Map<number, { at: number; fn: () => void }>();
    return {
        setTimer: (fn: () => void, ms: number) => { const id = ++seq; timers.set(id, { at: now + ms, fn }); return id; },
        clearTimer: (h: unknown) => { timers.delete(h as number); },
        async advance(ms: number) {
            now += ms;
            for (const [id, t] of [...timers]) if (t.at <= now) { timers.delete(id); t.fn(); }
            await flush();
        },
        pending: () => timers.size,
    };
}
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
function deferred<T>() {
    let resolve!: (v: T) => void;
    const p = new Promise<T>(r => { resolve = r; });
    return { p, resolve };
}

test('default hedge window is 5s and env-overridable', () => {
    assert.equal(EXPLICIT_MODEL_HEDGE_AFTER_MS, 5000);
    assert.equal(explicitModelHedgeAfterMs({}), 5000);
    assert.equal(explicitModelHedgeAfterMs({ EXPLICIT_MODEL_HEDGE_AFTER_MS: '3000' }), 3000);
    assert.equal(explicitModelHedgeAfterMs({ EXPLICIT_MODEL_HEDGE_AFTER_MS: 'x' }), 5000);
});

test('primary accepted within the window: no hedge, primary delivers', async () => {
    const clock = fakeClock();
    const flux = deferred<string | null>();
    const started: number[] = [];
    const run = runHedgedModelCascade<string>(3, (i, h) => {
        started.push(i);
        if (i === 0) { h.markAccepted(); return flux.p; }
        return Promise.resolve('other');
    }, { hedgeAfterMs: 5000, ...clock });
    await flush();
    await clock.advance(6000);
    assert.deepEqual(started, [0], 'accepted primary is not hedged');
    flux.resolve('flux.jpg');
    const r = await run;
    assert.equal(r.value, 'flux.jpg');
    assert.equal(r.winner, 0);
    assert.equal(r.hedged, null);
});

test('primary not accepted in 5s: next model also starts; first finisher wins; loser keeps running, is ignored, never cancelled', async () => {
    const clock = fakeClock();
    const flux = deferred<string | null>();
    const pony = deferred<string | null>();
    const handles: ModelRunHandle[] = [];
    const started: number[] = [];
    const delivered: string[] = [];
    const run = runHedgedModelCascade<string>(3, (i, h) => {
        started.push(i);
        handles[i] = h;
        return i === 0 ? flux.p : i === 1 ? pony.p : Promise.resolve('jugg');
    }, { hedgeAfterMs: 5000, ...clock }).then(r => { if (r.value) delivered.push(r.value); return r; });
    await flush();
    await clock.advance(4999);
    assert.deepEqual(started, [0], 'no hedge before the window');
    await clock.advance(1);
    assert.deepEqual(started, [0, 1], 'hedge after 5s without acceptance');
    assert.equal(handles[1].isHedge, true);
    pony.resolve('pony.jpg');
    const r = await run;
    assert.equal(r.value, 'pony.jpg');
    assert.equal(r.winner, 1);
    assert.equal(r.hedged, 1);
    assert.equal(handles[0].isSettled(), true, 'loser can see the race is over (skips post-processing)');
    // The loser finishing later changes nothing and no third model is started.
    flux.resolve('flux.jpg');
    await flush();
    await clock.advance(60000);
    assert.deepEqual(delivered, ['pony.jpg'], 'delivered exactly once');
    assert.deepEqual(started, [0, 1], 'stopped launching after the hedge');
});

test('the primary can still win after the hedge starts', async () => {
    const clock = fakeClock();
    const flux = deferred<string | null>();
    const pony = deferred<string | null>();
    const run = runHedgedModelCascade<string>(3, (i) => (i === 0 ? flux.p : i === 1 ? pony.p : Promise.resolve('jugg')), { hedgeAfterMs: 5000, ...clock });
    await flush();
    await clock.advance(5000);
    flux.resolve('flux.jpg');
    const r = await run;
    assert.equal(r.winner, 0);
    pony.resolve('pony.jpg');
    await flush();
});

test('a late acceptance never cancels anything; only one hedge per photo', async () => {
    const clock = fakeClock();
    const jobs = [deferred<string | null>(), deferred<string | null>(), deferred<string | null>()];
    const started: number[] = [];
    const run = runHedgedModelCascade<string>(3, (i, h) => {
        started.push(i);
        if (i === 0) setTimeout(() => h.markAccepted(), 0); // accepted, but late
        return jobs[i].p;
    }, { hedgeAfterMs: 5000, ...clock });
    await flush();
    await clock.advance(5000);
    assert.deepEqual(started, [0, 1]);
    await clock.advance(30000);
    assert.deepEqual(started, [0, 1], 'no second hedge while both run');
    jobs[0].resolve(null); // primary fails; hedge still running -> wait, do not start Juggernaut yet
    await flush();
    assert.deepEqual(started, [0, 1]);
    jobs[1].resolve(null); // both failed -> cascade hands off to the next model
    await flush();
    assert.deepEqual(started, [0, 1, 2]);
    jobs[2].resolve('jugg.jpg');
    const r = await run;
    assert.equal(r.value, 'jugg.jpg');
    assert.equal(r.winner, 2);
});

test('fast failure hands off to the next model (sequential, like before)', async () => {
    const clock = fakeClock();
    const started: number[] = [];
    const r = await runHedgedModelCascade<string>(3, async (i) => { started.push(i); return i === 2 ? 'jugg.jpg' : null; }, { hedgeAfterMs: 5000, ...clock });
    assert.deepEqual(started, [0, 1, 2]);
    assert.equal(r.value, 'jugg.jpg');
    assert.equal(r.hedged, null);
});

test('sequential mode (lifestyle, hedgeAfterMs null) never runs two models at once', async () => {
    const clock = fakeClock();
    const a = deferred<string | null>();
    const started: number[] = [];
    const run = runHedgedModelCascade<string>(3, (i) => { started.push(i); return i === 0 ? a.p : Promise.resolve('b'); }, { hedgeAfterMs: null, ...clock });
    await flush();
    await clock.advance(120000);
    assert.deepEqual(started, [0]);
    assert.equal(clock.pending(), 0);
    a.resolve(null);
    const r = await run;
    assert.deepEqual(started, [0, 1]);
    assert.equal(r.value, 'b');
});

test('time budget: no launch once canLaunch() is false', async () => {
    const clock = fakeClock();
    let ok = true;
    const started: number[] = [];
    const r = await runHedgedModelCascade<string>(3, async (i) => { started.push(i); ok = false; return null; }, { hedgeAfterMs: 5000, canLaunch: () => ok, ...clock });
    assert.deepEqual(started, [0]);
    assert.equal(r.value, null);
    assert.equal(r.stoppedByBudget, true);
    const none = await runHedgedModelCascade<string>(3, async () => 'x', { hedgeAfterMs: 5000, canLaunch: () => false, ...clock });
    assert.equal(none.value, null);
    assert.deepEqual(none.launched, []);
});

test('a throwing model counts as a failure, not a crash', async () => {
    const clock = fakeClock();
    const r = await runHedgedModelCascade<string>(2, async (i) => { if (i === 0) throw new Error('boom'); return 'pony.jpg'; }, { hedgeAfterMs: 5000, ...clock });
    assert.equal(r.value, 'pony.jpg');
});

test('explicit engine queue drops fal (and Novita/Civitai); normal queue unchanged', () => {
    assert.ok(EXPLICIT_BANNED_ENGINES.includes('fal'));
    assert.deepEqual(filterExplicitEngineQueue(['fal', 'modelslab', 'novita', 'runpod', 'civitai', 'segmind'], true), ['modelslab', 'runpod', 'segmind']);
    assert.deepEqual(filterExplicitEngineQueue(['fal', 'modelslab', 'civitai'], false), ['fal', 'modelslab', 'civitai']);
});

test('per-model prompt-age floors: Flux base anchor, Pony 36+, Juggernaut 40+', () => {
    const [flux, pony, jugg] = EXPLICIT_MODELSLAB_MODEL_IDS;
    assert.equal(explicitModelAnchorAge(32, flux), 32);
    assert.equal(explicitModelAnchorAge(32, pony), 36);
    assert.equal(explicitModelAnchorAge(32, jugg), 40);
    assert.equal(explicitModelAnchorAge(45, pony), 45);
    assert.equal(explicitModelAnchorAge(36, jugg), 40);
});
