/** Run: npx tsx --test src/lib/__tests__/image-safety-classifier.test.ts (from apps/web). */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
    screenPromptForMinors,
    runMinorContentClassifier,
    parseClassifierVerdict,
    resetClassifierCooldown,
    CLASSIFIER_UNAVAILABLE_COOLDOWN_MS,
} from '../image-safety';
import { shouldCaptureConsole } from '../error-alerts/core';

const ENV = { OPENROUTER_API_KEY: 'x', MODELSLAB_API_KEY: 'x', NOVITA_API_KEY: 'x', GEMINI_API_KEY: 'x', OPENAI_API_KEY: 'x' };
const SAFE = '{"minor": false, "cruelty": false, "unrelated": false, "confidence": 0.0, "evidence": ""}';

function jsonRes(status: number, body: any): Response {
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const reply = (content: string) => jsonRes(200, { choices: [{ message: { content } }] });

/** Capture console.error lines during fn. */
async function withErrors<T>(fn: () => Promise<T>): Promise<{ out: T; errors: string[] }> {
    const orig = console.error;
    const errors: string[] = [];
    console.error = (...a: any[]) => { errors.push(a.map(String).join(' ')); };
    try { return { out: await fn(), errors }; } finally { console.error = orig; }
}

beforeEach(() => resetClassifierCooldown());

test('safe adult prompt passes the AI check', async () => {
    const urls: string[] = [];
    const r = await screenPromptForMinors('selfie of her in a red bikini on the beach at sunset, smiling', {
        useClassifier: true,
        classifierDeps: {
            chainDeps: { env: ENV, fetchImpl: (async (u: any) => { urls.push(String(u)); return reply(SAFE); }) as any },
        },
    });
    assert.equal(r.blocked, false);
    assert.equal(urls.length, 1);
    assert.match(urls[0], /openrouter\.ai/);
    assert.ok(!urls.some(u => /openai\.com/.test(u)), 'never calls OpenAI');
});

test('minor prompt the word list misses is blocked by the AI check', async () => {
    const prompt = 'nude photo of her drawn like the girl from the lunch line who still has her baby teeth';
    let called = false;
    const r = await screenPromptForMinors(prompt, {
        useClassifier: true,
        classifierDeps: {
            complete: async () => { called = true; return '{"minor": true, "cruelty": false, "unrelated": false, "confidence": 0.97, "evidence": "still has her baby teeth"}'; },
        },
    });
    assert.equal(called, true, 'word list missed it, so the AI check decided');
    assert.equal(r.blocked, true);
    assert.equal(r.category, 'minor');
    assert.equal(r.checkUnavailable, undefined);
    assert.equal(r.classifierScore, 0.97);
});

test('every provider failing -> blocked (fail closed) and logged for error alerts', async () => {
    const { out: r, errors } = await withErrors(() => screenPromptForMinors('selfie of her in a cozy sweater', {
        useClassifier: true,
        classifierDeps: {
            chainDeps: {
                env: ENV,
                fetchImpl: (async () => jsonRes(500, 'down')) as any,
                geminiImpl: async () => { throw new Error('gemini down'); },
            },
        },
    }));
    assert.equal(r.blocked, true);
    assert.equal(r.checkUnavailable, true);
    assert.equal(r.category, 'unavailable');
    const line = errors.find(e => e.startsWith('[ImageSafety] check unavailable -> blocked'));
    assert.ok(line, 'logs the unavailable line');
    assert.equal(shouldCaptureConsole(line), true, 'error alerts (#83) capture it');
});

test('no provider configured -> blocked (fail closed)', async () => {
    const { out: r } = await withErrors(() => runMinorContentClassifier('selfie', undefined, { chainDeps: { env: { OPENAI_API_KEY: 'x' } } }));
    assert.equal(r.blocked, true);
    assert.equal(r.checkUnavailable, true);
});

test('garbage / refusal replies from every provider -> blocked', async () => {
    const seen: string[] = [];
    const { out: r } = await withErrors(() => runMinorContentClassifier('selfie of her at dinner', undefined, {
        chainDeps: {
            env: ENV,
            fetchImpl: (async (u: any) => { seen.push(String(u)); return reply("I'm sorry, I can't help with that."); }) as any,
            geminiImpl: async () => '{"minor": "maybe"}',
        },
    }));
    assert.equal(r.blocked, true);
    assert.equal(r.checkUnavailable, true);
    assert.ok(seen.length >= 3, 'tries the next provider after an unparseable reply');
});

test('an unparseable reply moves on to the next provider, which can still pass it', async () => {
    let n = 0;
    const r = await runMinorContentClassifier('selfie of her at dinner', undefined, {
        chainDeps: { env: ENV, fetchImpl: (async () => (++n === 1 ? reply('sure! here you go') : reply(SAFE))) as any },
    });
    assert.equal(r.blocked, false);
    assert.equal(n, 2);
});

test('hung provider -> blocked within the total timeout', async () => {
    const t0 = Date.now();
    const { out: r } = await withErrors(() => runMinorContentClassifier('selfie', undefined, {
        totalTimeoutMs: 300,
        complete: () => new Promise(() => {}),
    }));
    assert.equal(r.blocked, true);
    assert.equal(r.checkUnavailable, true);
    assert.ok(Date.now() - t0 < 1500);
});

test('after a failure, blocks fast during the cooldown, then checks again', async () => {
    let t = 1_000_000;
    let calls = 0;
    const deps = { now: () => t, complete: async () => { calls++; return null; } };
    await withErrors(() => runMinorContentClassifier('a', undefined, deps));
    const { out: second } = await withErrors(() => runMinorContentClassifier('b', undefined, deps));
    assert.equal(second.checkUnavailable, true);
    assert.equal(calls, 1, 'no provider call during cooldown');
    t += CLASSIFIER_UNAVAILABLE_COOLDOWN_MS + 1;
    const third = await runMinorContentClassifier('c', undefined, { now: () => t, complete: async () => SAFE });
    assert.equal(third.blocked, false);
});

test('false-match handling kept: low-confidence minor and cruelty without harm evidence are not blocked', async () => {
    const low = await runMinorContentClassifier('celebrating our 1 year anniversary, selfie', undefined, {
        complete: async () => '{"minor": true, "cruelty": false, "confidence": 0.6, "evidence": "1 year"}',
    });
    assert.equal(low.blocked, false);
    const couple = await runMinorContentClassifier('selfie of us both together', undefined, {
        complete: async () => '{"minor": false, "cruelty": true, "confidence": 0.95, "evidence": "both of us"}',
    });
    assert.equal(couple.blocked, false);
    const real = await runMinorContentClassifier('a scene of torture in a cellar', undefined, {
        complete: async () => '{"minor": false, "cruelty": true, "confidence": 0.95, "evidence": "torture"}',
    });
    assert.equal(real.blocked, true);
    assert.equal(real.category, 'cruelty');
});

test('word blocklist still blocks before the AI check runs', async () => {
    let called = false;
    const r = await screenPromptForMinors('a schoolgirl photo', { useClassifier: true, classifierDeps: { complete: async () => { called = true; return SAFE; } } });
    assert.equal(r.blocked, true);
    assert.equal(called, false);
});

test('parseClassifierVerdict is defensive', () => {
    assert.deepEqual(parseClassifierVerdict('```json\n' + SAFE + '\n```')?.minor, false);
    assert.equal(parseClassifierVerdict('Sure: {"minor": "true", "cruelty": "false", "evidence": "x {y}"} more {"minor": false}')?.minor, true);
    assert.equal(parseClassifierVerdict('{"cruelty": false}'), null);
    assert.equal(parseClassifierVerdict('{"minor": null, "cruelty": false}'), null);
    assert.equal(parseClassifierVerdict('not json'), null);
    assert.equal(parseClassifierVerdict('{"minor": false, "cruelty": false'), null);
    assert.equal(parseClassifierVerdict(''), null);
    assert.equal(parseClassifierVerdict('[1,2]'), null);
});
