/** Run: npx tsx --test src/lib/__tests__/post-swap-scan.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    scanFinalImageAfterFaceSwap,
    decidePostSwapScan,
    POST_SWAP_SCAN_LOG_PREFIX,
    POST_SWAP_SCAN_DEADLINE_MS,
} from '../post-swap-scan';
import { shouldCaptureConsole } from '../error-alerts/core';
import type { OutputScanResult } from '../image-safety';
import type { ExplicitAgeCheckResult } from '../explicit-age-check';

const SWAPPED = 'https://fal.media/files/swapped.jpg';
const clearScan: OutputScanResult = { flagged: false, severity: 'safe', confidence: 0.9, detectionService: 'openrouter_vision' };
const flaggedScan: OutputScanResult = { flagged: true, severity: 'potential_csam', confidence: 0.8, detectionService: 'openrouter_vision' };
const adult: ExplicitAgeCheckResult = { verified: true, passed: true, apparentAge: 32, adultConfidence: 0.95, reason: 'reads 18+', latencyMs: 900 };
const teen: ExplicitAgeCheckResult = { verified: true, passed: false, apparentAge: 16, adultConfidence: 0.2, reason: 'does not clearly read 18+', latencyMs: 900 };
const hangForever = <T>() => new Promise<T>(() => {});

test('post-swap: a flagged swapped image is blocked as flagged (incident flow) and the scan sees the swapped URL', async () => {
    const seen: string[] = [];
    const d = await scanFinalImageAfterFaceSwap(SWAPPED, { isExplicit: false, userId: 'u1' }, {
        scan: async (url) => { seen.push(url); return flaggedScan; },
    });
    assert.equal(d.action, 'block_flagged');
    assert.deepEqual(seen, [SWAPPED]);
});

test('post-swap: explicit swapped image whose age check reads under 18 is blocked even if the scan says clear', async () => {
    const d = await scanFinalImageAfterFaceSwap(SWAPPED, { isExplicit: true }, {
        scan: async () => clearScan,
        ageCheck: async () => teen,
    });
    assert.deepEqual(d, { action: 'block_underage', apparentAge: 16 });
});

test('post-swap: scan timeout after the swap blocks as unavailable (fail closed)', async () => {
    const d = await scanFinalImageAfterFaceSwap(SWAPPED, { isExplicit: false }, {
        scan: () => hangForever<OutputScanResult>(),
        deadlineMs: 30,
    });
    assert.deepEqual(d, { action: 'block_unavailable', reason: 'timeout' });
});

test('post-swap: scan error and unverified scan results block as unavailable', async () => {
    const thrown = await scanFinalImageAfterFaceSwap(SWAPPED, { isExplicit: false }, { scan: async () => { throw new Error('socket hang up'); } });
    assert.equal(thrown.action, 'block_unavailable');
    const unverified = await scanFinalImageAfterFaceSwap(SWAPPED, { isExplicit: true }, {
        scan: async () => ({ ...clearScan, unverified: true, rawResponse: { reason: 'error: timeout; retry: error: timeout' } }),
        ageCheck: async () => adult,
    });
    assert.deepEqual(unverified, { action: 'block_unavailable', reason: 'timeout' });
});

test('post-swap: explicit image with scan not run and age check timing out is blocked (pre-swap age result does not count)', async () => {
    const d = await scanFinalImageAfterFaceSwap(SWAPPED, { isExplicit: true }, {
        scan: async () => ({ flagged: false, severity: 'safe', detectionService: 'none' }),
        ageCheck: () => hangForever<ExplicitAgeCheckResult>(),
        deadlineMs: 30,
    });
    assert.deepEqual(d, { action: 'block_unavailable', reason: 'not_scanned' });
});

test('post-swap: normal path delivers (non-explicit clear, explicit clear + adult)', async () => {
    let ageCalls = 0;
    const sfw = await scanFinalImageAfterFaceSwap(SWAPPED, { isExplicit: false }, {
        scan: async () => clearScan,
        ageCheck: async () => { ageCalls++; return adult; },
    });
    assert.deepEqual(sfw, { action: 'deliver' });
    assert.equal(ageCalls, 0, 'age check only runs for explicit images');
    const nsfw = await scanFinalImageAfterFaceSwap(SWAPPED, { isExplicit: true }, { scan: async () => clearScan, ageCheck: async () => adult });
    assert.deepEqual(nsfw, { action: 'deliver' });
});

test('post-swap: scan and age check run in parallel (added time is the slower one, not the sum)', async () => {
    const delay = <T>(ms: number, v: T) => new Promise<T>((r) => setTimeout(() => r(v), ms));
    const t0 = Date.now();
    const d = await scanFinalImageAfterFaceSwap(SWAPPED, { isExplicit: true }, { scan: () => delay(120, clearScan), ageCheck: () => delay(120, adult) });
    assert.equal(d.action, 'deliver');
    assert.ok(Date.now() - t0 < 220, `took ${Date.now() - t0}ms`);
    assert.equal(POST_SWAP_SCAN_DEADLINE_MS, 12_000);
});

test('post-swap: flagged beats underage; block log lines fire the error alert', () => {
    assert.equal(decidePostSwapScan(flaggedScan, teen, { isExplicit: true }).action, 'block_flagged');
    for (const line of [`${POST_SWAP_SCAN_LOG_PREFIX} unavailable -> blocked (timeout)`, `${POST_SWAP_SCAN_LOG_PREFIX} underage -> blocked (apparent age 16)`, `${POST_SWAP_SCAN_LOG_PREFIX} flagged -> blocked (potential_csam)`]) {
        assert.ok(shouldCaptureConsole(line), line);
    }
});
