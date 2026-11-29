import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pollWithCap, formatImageGenLog, MODELSLAB_MODEL_WAIT_MS, MODELSLAB_FIRST_MODEL_WAIT_MS, MODELSLAB_HEDGE_AFTER_MS, MODELSLAB_POLL_INTERVAL_MS, withDelayedHedge, type PollOutcome } from '../modelslab-poll';

function fakeClock() {
    let t = 1_000_000;
    return { now: () => t, sleep: async (ms: number) => { t += ms; }, elapsed: (s: number) => t - s };
}

test('defaults: ~20s cap, 2-3s interval', () => {
    assert.equal(MODELSLAB_MODEL_WAIT_MS, 20_000);
    assert.equal(MODELSLAB_FIRST_MODEL_WAIT_MS, 12_000);
    assert.equal(MODELSLAB_HEDGE_AFTER_MS, 8_000);
    assert.ok(MODELSLAB_FIRST_MODEL_WAIT_MS < MODELSLAB_MODEL_WAIT_MS);
    assert.ok(MODELSLAB_POLL_INTERVAL_MS >= 2000 && MODELSLAB_POLL_INTERVAL_MS <= 3000);
});

test('stuck "processing" gives up within 20s and returns null (caller falls back)', async () => {
    const c = fakeClock(); const start = c.now(); let calls = 0;
    const r = await pollWithCap(async () => { calls++; return { kind: 'pending' }; }, { now: c.now, sleep: c.sleep });
    assert.equal(r, null);
    assert.ok(c.elapsed(start) <= 20_000, `waited ${c.elapsed(start)}ms`);
    assert.equal(calls, 8); // 8 x 2.5s = 20s
});

test('returns url as soon as ready', async () => {
    const c = fakeClock(); const start = c.now();
    const r = await pollWithCap(async (a) => (a === 3 ? { kind: 'ready', url: 'https://x/img.png' } : { kind: 'pending' }), { now: c.now, sleep: c.sleep });
    assert.equal(r, 'https://x/img.png');
    assert.equal(c.elapsed(start), 7_500);
});

test('error stops polling immediately', async () => {
    const c = fakeClock(); let calls = 0;
    const r = await pollWithCap(async () => { calls++; return { kind: 'error' }; }, { now: c.now, sleep: c.sleep });
    assert.equal(r, null); assert.equal(calls, 1);
});

test('thrown check counts as pending', async () => {
    const c = fakeClock(); let calls = 0;
    const r = await pollWithCap(async () => { calls++; if (calls < 2) throw new Error('net'); return { kind: 'ready', url: 'u' }; }, { now: c.now, sleep: c.sleep });
    assert.equal(r, 'u');
});

test('outer hard deadline wins when sooner than cap', async () => {
    const c = fakeClock(); const start = c.now();
    const r = await pollWithCap(async () => ({ kind: 'pending' }), { now: c.now, sleep: c.sleep, hardStopAt: start + 6_000 });
    assert.equal(r, null); assert.ok(c.elapsed(start) <= 6_000);
});

test('fallback order: stuck Juggernaut -> CyberRealistic Pony succeeds, total under cap+', async () => {
    const c = fakeClock(); const start = c.now();
    const models: Record<string, (a: number) => PollOutcome> = {
        'Juggernaut': () => ({ kind: 'pending' }),
        'CyberRealistic Pony': (a) => (a === 2 ? { kind: 'ready', url: 'pony.png' } : { kind: 'pending' }),
        'Flux': () => ({ kind: 'ready', url: 'flux.png' }),
    };
    const tried: string[] = []; let got: string | null = null;
    for (const [name, fn] of Object.entries(models)) {
        tried.push(name);
        got = await pollWithCap(async (a) => fn(a), { now: c.now, sleep: c.sleep });
        if (got) break;
    }
    assert.deepEqual(tried, ['Juggernaut', 'CyberRealistic Pony']);
    assert.equal(got, 'pony.png');
    assert.equal(c.elapsed(start), 25_000);
});

test('hedge: prefers a late primary result over an earlier hedge', async () => {
    let hedgeStarted = false;
    const r = await withDelayedHedge(
        async () => { await new Promise((res) => setTimeout(res, 40)); return 'modelslab'; },
        async () => { hedgeStarted = true; return 'fal'; },
        { hedgeAfterMs: 10 },
    );
    assert.equal(hedgeStarted, true);
    assert.equal(r.source, 'primary');
    assert.equal(r.value, 'modelslab');
});

test('hedge: uses fal when ModelsLab never returns', async () => {
    const r = await withDelayedHedge(
        async () => { await new Promise((res) => setTimeout(res, 40)); return null; },
        async () => 'fal',
        { hedgeAfterMs: 10 },
    );
    assert.equal(r.source, 'hedge');
    assert.equal(r.value, 'fal');
});

test('hedge: does not start fal if primary already finished', async () => {
    let hedgeStarted = false;
    const r = await withDelayedHedge(
        async () => 'modelslab',
        async () => { hedgeStarted = true; return 'fal'; },
        { hedgeAfterMs: 30 },
    );
    assert.equal(r.source, 'primary');
    assert.equal(r.value, 'modelslab');
    assert.equal(hedgeStarted, false);
});

test('final log truncates prompt and has no identifiers', () => {
    const line = formatImageGenLog('a '.repeat(600), 'modelslab/juggernaut', 12345.6);
    assert.match(line, /model=modelslab\/juggernaut totalMs=12346 prompt="/);
    const p = line.split('prompt="')[1];
    assert.ok(p.length <= 503);
});

// ── Race mode tests ──

test('hedge race mode: uses whichever finishes first with a usable result (hedge wins)', async () => {
    const r = await withDelayedHedge(
        async () => { await new Promise((res) => setTimeout(res, 50)); return 'modelslab'; },
        async () => { await new Promise((res) => setTimeout(res, 5)); return 'fal'; },
        { hedgeAfterMs: 10, mode: 'race' },
    );
    assert.equal(r.source, 'hedge');
    assert.equal(r.value, 'fal');
});

test('hedge race mode: uses whichever finishes first with a usable result (primary wins)', async () => {
    const r = await withDelayedHedge(
        async () => { await new Promise((res) => setTimeout(res, 5)); return 'modelslab'; },
        async () => { await new Promise((res) => setTimeout(res, 50)); return 'fal'; },
        { hedgeAfterMs: 10, mode: 'race' },
    );
    assert.equal(r.source, 'primary');
    assert.equal(r.value, 'modelslab');
});

test('hedge race mode: skips null result, uses next finisher', async () => {
    const r = await withDelayedHedge(
        async () => { await new Promise((res) => setTimeout(res, 15)); return null; },
        async () => { await new Promise((res) => setTimeout(res, 25)); return 'fal'; },
        { hedgeAfterMs: 10, mode: 'race' },
    );
    assert.equal(r.source, 'hedge');
    assert.equal(r.value, 'fal');
});

test('hedge race mode: returns none when both return null', async () => {
    const r = await withDelayedHedge(
        async () => { await new Promise((res) => setTimeout(res, 5)); return null; },
        async () => { await new Promise((res) => setTimeout(res, 5)); return null; },
        { hedgeAfterMs: 10, mode: 'race' },
    );
    assert.equal(r.source, 'none');
    assert.equal(r.value, null);
});

test('hedge prefer-primary mode: prefers slower primary over faster hedge', async () => {
    const r = await withDelayedHedge(
        async () => { await new Promise((res) => setTimeout(res, 50)); return 'modelslab'; },
        async () => { await new Promise((res) => setTimeout(res, 5)); return 'fal'; },
        { hedgeAfterMs: 10, mode: 'prefer-primary' },
    );
    assert.equal(r.source, 'primary');
    assert.equal(r.value, 'modelslab');
});
