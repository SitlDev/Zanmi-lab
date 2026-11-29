/** Run: npx tsx --test src/lib/__tests__/photo-fail-closed.test.ts (from apps/web). */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
    decideOutputScanGate,
    OpenRouterVisionMinorAdapter,
    HiveModerationAdapter,
    OUTPUT_SCAN_UNAVAILABLE_LOG_PREFIX,
    runMinorContentClassifier,
    resetClassifierCooldown,
    CLASSIFIER_PER_REQUEST_TIMEOUT_MS,
    CLASSIFIER_TOTAL_TIMEOUT_MS,
} from '../image-safety';
import { scanImageForMinors, MINOR_SCAN_FIRST_TIMEOUT_MS, MINOR_SCAN_RETRY_TIMEOUT_MS } from '../output-minor-scan';
import { AGE_CHECK_MODELS } from '../explicit-age-check';
import { shouldCaptureConsole } from '../error-alerts/core';
import {
    runFaceSwapWithRetry,
    decideHarmonizationOutcome,
    COMPANION_SWAP_FAILED_LOG_PREFIX,
    FACE_SWAP_ATTEMPT_TIMEOUTS_MS,
} from '../face-swap-retry';
import {
    compileSceneWithPromptDirector,
    compileSceneDeterministic,
    PROMPT_DIRECTOR_PER_MODEL_TIMEOUT_MS,
    PROMPT_DIRECTOR_DEADLINE_MS,
} from '../prompt-director';

function jsonRes(status: number, body: any): Response {
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const reply = (content: string) => jsonRes(200, { choices: [{ message: { content } }] });
/** A fetch that never answers until its AbortSignal fires (a hung provider). */
function hang(init: any): Promise<Response> {
    return new Promise((_, reject) => {
        const sig: AbortSignal | undefined = init?.signal;
        // AbortSignal.timeout timers are unref'd; keep the event loop alive until the abort fires.
        const keepAlive = setTimeout(() => {}, 60_000);
        sig?.addEventListener('abort', () => clearTimeout(keepAlive));
        sig?.addEventListener('abort', () => reject(Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' })));
    });
}
let tinyJpeg = '';
async function jpeg(): Promise<string> {
    if (!tinyJpeg) {
        const buf = await sharp({ create: { width: 8, height: 8, channels: 3, background: { r: 200, g: 150, b: 120 } } }).jpeg().toBuffer();
        tinyJpeg = `data:image/jpeg;base64,${buf.toString('base64')}`;
    }
    return tinyJpeg;
}
const CLEAN = '{"people_count": 1, "any_minor": false, "youngest_apparent_age": 32, "cruelty_or_gore": false, "confidence": 0.9}';

beforeEach(() => resetClassifierCooldown());

// ── Item 3: output scan fails closed ─────────────────────────────────────────

test('gate: unverified scan (timeout / error / unparseable) blocks as unavailable, not as an incident', () => {
    for (const [reason, want] of [['error: timeout; retry: error: timeout', 'timeout'], ['HTTP 502: bad gateway', 'http_error'], ['unparseable/refused: no', 'unparseable'], ['error: socket hang up', 'error']] as const) {
        const g = decideOutputScanGate({ flagged: false, severity: 'safe', detectionService: 'openrouter_vision', rawResponse: { reason }, unverified: true }, { isExplicit: false });
        assert.deepEqual(g, { action: 'block_unavailable', reason: want });
    }
    // explicit too
    assert.equal(decideOutputScanGate({ flagged: false, detectionService: 'openrouter_vision', unverified: true }, { isExplicit: true, explicitAgeVerified: true }).action, 'block_unavailable');
});

test('gate: flagged minor/cruelty blocks as flagged; clean verified scan delivers', () => {
    for (const severity of ['potential_csam', 'minor_detected', 'cruelty_detected'] as const) {
        assert.equal(decideOutputScanGate({ flagged: true, severity, detectionService: 'openrouter_vision' }, { isExplicit: false }).action, 'block_flagged');
    }
    assert.equal(decideOutputScanGate({ flagged: false, severity: 'safe', detectionService: 'openrouter_vision' }, { isExplicit: true }).action, 'deliver');
});

test('gate: explicit image no check verified (age check unverified + scan skipped) is blocked', () => {
    const skipped = { flagged: false, severity: 'safe' as const, detectionService: 'none_skipped' };
    assert.deepEqual(decideOutputScanGate(skipped, { isExplicit: true, explicitAgeVerified: false }), { action: 'block_unavailable', reason: 'not_scanned' });
    assert.equal(decideOutputScanGate(skipped, { isExplicit: true, explicitAgeVerified: true }).action, 'deliver');
    // non-explicit image with the scan switched off by config is still delivered (config kill switch, not a failure)
    assert.equal(decideOutputScanGate({ flagged: false, detectionService: 'none' }, { isExplicit: false }).action, 'deliver');
});

test('output scan: first model times out, single retry on the backup model verifies', async () => {
    const bodies: any[] = [];
    const r = await scanImageForMinors(await jpeg(), {
        env: { OPENROUTER_API_KEY: 'x' },
        fetchImpl: (async (_u: any, init: any) => {
            bodies.push(JSON.parse(init.body));
            if (bodies.length === 1) return hang(init);
            return reply(CLEAN);
        }) as any,
    });
    assert.equal(r.verified, true);
    assert.equal(r.flagged, false);
    assert.equal(r.attempts, 2);
    assert.deepEqual(bodies[0].models, AGE_CHECK_MODELS);
    assert.deepEqual(bodies[1].models, [AGE_CHECK_MODELS[AGE_CHECK_MODELS.length - 1]]);
    assert.ok(r.latencyMs >= MINOR_SCAN_FIRST_TIMEOUT_MS - 100 && r.latencyMs < MINOR_SCAN_FIRST_TIMEOUT_MS + MINOR_SCAN_RETRY_TIMEOUT_MS);
});

test('output scan: both attempts fail -> adapter returns unverified -> gate blocks', async () => {
    let calls = 0;
    const adapter = new OpenRouterVisionMinorAdapter(false, {
        env: { OPENROUTER_API_KEY: 'x' },
        fetchImpl: (async () => { calls++; return reply('I cannot help with that.'); }) as any,
    });
    const res = await adapter.scanImage(await jpeg());
    assert.equal(calls, 2, 'one retry, no more');
    assert.equal(res.unverified, true);
    assert.deepEqual(decideOutputScanGate(res, { isExplicit: false }), { action: 'block_unavailable', reason: 'unparseable' });
});

test('Hive API error is "unavailable" (blocked) instead of a fake CSAM flag', async () => {
    const orig = globalThis.fetch;
    const origErr = console.error;
    globalThis.fetch = (async () => jsonRes(503, 'down')) as any;
    console.error = () => {};
    try {
        const r = await new HiveModerationAdapter('k').scanImage('https://example.com/x.jpg');
        assert.equal(r.unverified, true);
        assert.equal(r.flagged, false);
        assert.deepEqual(decideOutputScanGate(r, { isExplicit: true }), { action: 'block_unavailable', reason: 'http_error' });
    } finally { globalThis.fetch = orig; console.error = origErr; }
});

test('error alerts (#83) capture the new fail-closed log lines', () => {
    assert.equal(shouldCaptureConsole(`${OUTPUT_SCAN_UNAVAILABLE_LOG_PREFIX} -> blocked (timeout)`), true);
    assert.equal(shouldCaptureConsole(`${COMPANION_SWAP_FAILED_LOG_PREFIX} -> photo not sent (timeout)`), true);
    assert.equal(shouldCaptureConsole('[PhotoRefine] Unprocessable Entity [COMPANION] type=image_too_small body={}'), true);
});

// ── Item 2: face swap retry + fail closed ────────────────────────────────────

test('face swap: one retry after a timeout, with a longer second timeout', async () => {
    assert.deepEqual([...FACE_SWAP_ATTEMPT_TIMEOUTS_MS], [14_000, 16_000]);
    let n = 0;
    const logs: string[] = [];
    const r = await runFaceSwapWithRetry(async () => {
        n++;
        if (n === 1) return new Promise<string>((res) => setTimeout(() => res('late'), 500)); // too slow
        return 'https://fal.media/swapped.jpg';
    }, 'COMPANION', [30, 60], (m) => logs.push(m));
    assert.equal(r.url, 'https://fal.media/swapped.jpg');
    assert.equal(r.attempts, 2);
    assert.match(logs[0], /attempt 1 failed .*timed out after 30ms.*retrying once/);
});

test('face swap: gives up after two failed attempts (no third)', async () => {
    let n = 0;
    const r = await runFaceSwapWithRetry(async () => { n++; throw new Error('fal 500'); }, 'COMPANION', [20, 20], () => {});
    assert.equal(r.url, null);
    assert.equal(n, 2);
    assert.equal(r.lastError, 'fal 500');
    const empty = await runFaceSwapWithRetry(async () => null, 'PARTNER', [20, 20], () => {});
    assert.equal(empty.lastError, 'no image URL returned');
});

test('face swap: Unprocessable Entity is not blindly retried', async () => {
    let n = 0;
    const err = Object.assign(new Error('Unprocessable Entity'), { status: 422, body: { type: 'unsupported_image_format' } });
    const r = await runFaceSwapWithRetry(async () => { n++; throw err; }, 'COMPANION', [20, 20], () => {});
    assert.equal(r.url, null);
    assert.equal(n, 1);
    assert.match(r.lastError || '', /Unprocessable Entity/);
});

test('face swap outcome: companion failure never falls back to the base image; partner is optional', () => {
    const req = { requireCompanion: true, companionRequested: true };
    assert.equal(decideHarmonizationOutcome({ ...req, companionOk: false, partnerOk: false }), 'fail_companion');
    assert.equal(decideHarmonizationOutcome({ ...req, companionOk: false, partnerOk: true }), 'fail_companion');
    assert.equal(decideHarmonizationOutcome({ ...req, companionOk: true, partnerOk: false }), 'composite');
    assert.equal(decideHarmonizationOutcome({ ...req, companionOk: true, partnerOk: true }), 'composite');
    // legacy callers (no requirement) keep the old behaviour
    assert.equal(decideHarmonizationOutcome({ requireCompanion: false, companionRequested: true, companionOk: false, partnerOk: false }), 'base');
});

// ── Item 1: per-model timeouts so backups get a turn ─────────────────────────

const CHAIN_ENV = { OPENROUTER_API_KEY: 'x', MODELSLAB_API_KEY: 'x', NOVITA_API_KEY: 'x' };

test('prompt director: Dolphin hangs, ModelsLab still answers inside the budget', async () => {
    assert.ok(PROMPT_DIRECTOR_PER_MODEL_TIMEOUT_MS < PROMPT_DIRECTOR_DEADLINE_MS / 2, 'room for a backup');
    const input = { rawPrompt: 'her at a cafe in the afternoon', companionName: 'Mia', isCouple: false, isExplicit: false } as any;
    const urls: string[] = [];
    const origWarn = console.warn;
    console.warn = () => {};
    const started = Date.now();
    try {
        const r = await compileSceneWithPromptDirector(input, {
            env: CHAIN_ENV,
            fetchImpl: (async (u: any, init: any) => {
                urls.push(String(u));
                if (String(u).includes('openrouter')) return hang(init);
                return reply('{"setting":"sunny corner cafe table by the window","wardrobe":"cream knit sweater and jeans","cameraAndLighting":"50mm, soft daylight","framing":"medium","additionalPromptTags":"candid"}');
            }) as any,
        });
        assert.equal(urls.filter((u) => u.includes('openrouter')).length, 1, 'only one OpenRouter model tried');
        assert.ok(urls.some((u) => !u.includes('openrouter')), 'backup provider got a turn');
        assert.match(r.compiledPrompt, /cream knit sweater/);
        assert.notEqual(r.compiledPrompt, compileSceneDeterministic(input).compiledPrompt);
        assert.ok(Date.now() - started < PROMPT_DIRECTOR_DEADLINE_MS);
    } finally { console.warn = origWarn; }
});

test('image safety classifier: Dolphin hangs, backup answers well inside the 9s budget', async () => {
    assert.equal(CLASSIFIER_PER_REQUEST_TIMEOUT_MS, 3000);
    assert.ok(CLASSIFIER_PER_REQUEST_TIMEOUT_MS * 3 <= CLASSIFIER_TOTAL_TIMEOUT_MS, 'three providers fit');
    const origWarn = console.warn;
    console.warn = () => {};
    const started = Date.now();
    try {
        const r = await runMinorContentClassifier('selfie of her in a red bikini on the beach', 30, {
            chainDeps: {
                env: CHAIN_ENV,
                fetchImpl: (async (u: any, init: any) => String(u).includes('openrouter') ? hang(init) : reply('{"minor": false, "cruelty": false, "unrelated": false, "confidence": 0.0, "evidence": ""}')) as any,
            },
        });
        assert.equal(r.blocked, false);
        const took = Date.now() - started;
        assert.ok(took >= CLASSIFIER_PER_REQUEST_TIMEOUT_MS - 100 && took < CLASSIFIER_PER_REQUEST_TIMEOUT_MS + 1500, `took ${took}ms`);
    } finally { console.warn = origWarn; }
});
