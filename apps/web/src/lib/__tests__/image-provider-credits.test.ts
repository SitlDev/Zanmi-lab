/** Run: npx tsx --test src/lib/__tests__/image-provider-credits.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
    IMAGE_CREDITS_LOG_PREFIX,
    classifyBalanceUsd,
    classifyBillingError,
    creditAlertMessage,
    creditBadge,
    mergeCreditSnapshot,
    normalizeImageCreditProvider,
    probeImageProviderBalance,
    shouldAlertCreditTransition,
    summarizeImageCreditSnapshot,
} from '../image-provider-credits';
import { shouldCaptureConsole } from '../error-alerts/core';

test('402 and insufficient-credit bodies are exhaustion, not safety rejects', () => {
    assert.ok(classifyBillingError({ provider: 'modelslab', status: 402, bodyText: 'Payment required' })?.exhausted);
    assert.ok(classifyBillingError({ provider: 'fal', status: 403, bodyText: 'insufficient credits' })?.exhausted);
    assert.ok(classifyBillingError({ provider: 'gemini', status: 429, bodyText: 'RESOURCE_EXHAUSTED: quota exceeded' })?.exhausted);
    assert.ok(classifyBillingError({ provider: 'runpod', status: 402, bodyText: 'Insufficient Balance' })?.exhausted);
    assert.ok(classifyBillingError({ provider: 'civitai', status: 400, bodyText: 'insufficientBuzz' })?.exhausted);
    assert.equal(classifyBillingError({ provider: 'fal', status: 422, bodyText: 'image_too_small' }), null);
    assert.equal(classifyBillingError({ provider: 'modelslab', status: 500, bodyText: 'upstream timeout' }), null);
});

test('USD thresholds: empty / low / ok', () => {
    assert.equal(classifyBalanceUsd(0), 'empty');
    assert.equal(classifyBalanceUsd(0.005), 'empty');
    assert.equal(classifyBalanceUsd(1.5), 'low');
    assert.equal(classifyBalanceUsd(5), 'low');
    assert.equal(classifyBalanceUsd(5.01), 'ok');
    assert.equal(classifyBalanceUsd(null), 'unknown');
});

test('alerts fire on first low and first empty, not on repeats or recovery', () => {
    assert.equal(shouldAlertCreditTransition(null, 'low'), true);
    assert.equal(shouldAlertCreditTransition('ok', 'low'), true);
    assert.equal(shouldAlertCreditTransition('low', 'low'), false);
    assert.equal(shouldAlertCreditTransition('low', 'empty'), true);
    assert.equal(shouldAlertCreditTransition('empty', 'empty'), false);
    assert.equal(shouldAlertCreditTransition('empty', 'ok'), false);
    assert.equal(shouldAlertCreditTransition('ok', 'ok'), false);
    assert.equal(shouldAlertCreditTransition(null, 'unknown'), false);
});

test('alert copy names the provider and never mentions face-swap jargon', () => {
    const msg = creditAlertMessage({
        provider: 'modelslab',
        level: 'empty',
        label: 'HTTP 402',
        source: 'generation',
        updatedAt: '2026-11-05T00:00:00Z',
    });
    assert.match(msg, new RegExp(`^\\${IMAGE_CREDITS_LOG_PREFIX}`));
    assert.match(msg, /modelslab/i);
    assert.match(msg, /out of credit/i);
    assert.doesNotMatch(msg, /face-swap|faceswap|swapped into/i);
    assert.equal(shouldCaptureConsole(msg), true);
});

test('admin badge tones', () => {
    assert.equal(creditBadge(undefined).tone, 'unknown');
    assert.equal(creditBadge({ provider: 'fal', level: 'ok', label: '$12.00', source: 'probe', updatedAt: '' }).tone, 'ok');
    assert.equal(creditBadge({ provider: 'fal', level: 'low', label: '$1.20', source: 'probe', updatedAt: '' }).tone, 'low');
    assert.equal(creditBadge({ provider: 'gemini', level: 'empty', label: 'HTTP 402', source: 'generation', updatedAt: '' }).tone, 'empty');
});

test('provider aliases and snapshot merge', () => {
    assert.equal(normalizeImageCreditProvider('Google Gemini'), 'gemini');
    assert.equal(normalizeImageCreditProvider('fal.ai'), 'fal');
    assert.equal(normalizeImageCreditProvider('modelslab/juggernaut'), 'modelslab');
    const snap = mergeCreditSnapshot({ providers: {} }, {
        provider: 'fal', level: 'low', label: '$2.00', usd: 2, source: 'probe', updatedAt: 't',
    });
    assert.equal(snap.providers.fal.level, 'low');
});

test('vercel.json schedules the image-credits probe', () => {
    const vercel = JSON.parse(readFileSync(join(__dirname, '../../../../../vercel.json'), 'utf8'));
    assert.ok(vercel.crons.some((c: any) => c.path === '/api/cron/image-credits'));
});

test('probe reads ModelsLab / fal balances and marks empty 402s', async () => {
    const calls: string[] = [];
    const fetchImpl = async (url: string) => {
        calls.push(String(url));
        if (String(url).includes('modelslab')) {
            return new Response(JSON.stringify({ credit: 1.25 }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        if (String(url).includes('fal.ai')) {
            return new Response(JSON.stringify({ error: 'payment required' }), { status: 402, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response('nope', { status: 404 });
    };
    const env = { MODELSLAB_API_KEY: 'sk-test', FAL_KEY: 'sk-fal' };
    const ml = await probeImageProviderBalance('modelslab', env, fetchImpl as any);
    assert.equal(ml.level, 'low');
    assert.match(ml.label, /\$1\.25/);
    const fal = await probeImageProviderBalance('fal', env, fetchImpl as any);
    assert.equal(fal.level, 'empty');
    const missing = await probeImageProviderBalance('gemini', {}, fetchImpl as any);
    assert.equal(missing.level, 'unknown');
    assert.match(missing.label, /Key not set/);
});

test('/admin/models registry includes Gemini Imagen among image engines', () => {
    const src = readFileSync(join(__dirname, '../../app/admin/models/page.tsx'), 'utf8');
    assert.match(src, /Credits/);
    const registry = readFileSync(join(__dirname, '../ai-model-registry.ts'), 'utf8');
    assert.match(registry, /imagen-4\.0-fast-generate-001/);
    const cron = readFileSync(join(__dirname, '../../app/api/cron/evening-checkin/route.ts'), 'utf8');
    assert.match(cron, /refreshImageProviderCredits/);
});

test('dashboard summary flags empty/low wallets for /admin at a glance', () => {
    const empty = summarizeImageCreditSnapshot({
        probedAt: '2026-11-05T00:00:00Z',
        providers: {
            modelslab: { provider: 'modelslab', level: 'empty', label: 'HTTP 402', source: 'generation', updatedAt: 't' },
            fal: { provider: 'fal', level: 'low', label: '$1.20', usd: 1.2, source: 'probe', updatedAt: 't' },
            gemini: { provider: 'gemini', level: 'ok', label: 'Key active', source: 'probe', updatedAt: 't' },
        },
    });
    assert.equal(empty.needsAttention, true);
    assert.equal(empty.worst, 'empty');
    assert.match(empty.headline, /ModelsLab/);
    assert.match(empty.headline, /fal/);
    assert.doesNotMatch(empty.headline, /face-swap|faceswap|swapped into/i);
    assert.equal(summarizeImageCreditSnapshot({ providers: {} }).needsAttention, false);
    assert.match(summarizeImageCreditSnapshot({ providers: {
        novita: { provider: 'novita', level: 'ok', label: '$12', source: 'probe', updatedAt: 't' },
    } }).headline, /healthy/i);
});

test('/admin dashboard surfaces image wallets, not only /admin/models', () => {
    const home = readFileSync(join(__dirname, '../../app/admin/page.tsx'), 'utf8');
    assert.match(home, /getImageProviderCredits/);
    assert.match(home, /ImageWalletsBanner/);
    assert.match(home, /ImageWalletsPanel/);
    assert.doesNotMatch(home, /face-swap|faceswap|swapped into/i);
    const panel = readFileSync(join(__dirname, '../../components/admin/ImageWalletsHealth.tsx'), 'utf8');
    assert.match(panel, /Image engine wallets/);
    assert.match(panel, /image-credit-summary/);
    assert.doesNotMatch(panel, /face-swap|faceswap|swapped into/i);
    const admin = readFileSync(join(__dirname, '../../actions/admin.ts'), 'utf8');
    assert.match(admin, /export async function getImageProviderCredits/);
});
