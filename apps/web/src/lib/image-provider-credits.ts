/**
 * Image-provider credit / billing watch.
 *
 * Admin used to learn about empty ModelsLab / fal / Gemini wallets only after
 * photo jobs failed (error emails, /admin/errors). This module:
 *   - classifies HTTP 402 / "insufficient credit" generation failures
 *   - probes low-balance APIs where a provider exposes them
 *   - emails ADMIN_ALERT_EMAIL via the existing error-alerts path (throttled)
 *   - stores last-known status for /admin and /admin/models
 *
 * Never logs API keys. Does not change generation, safety scans, or overlay guards.
 */

export const IMAGE_CREDITS_LOG_PREFIX = '[ImageCredits]';
export const IMAGE_PROVIDER_CREDITS_SETTING = 'image_provider_credits';

/** USD (or USD-equivalent credits) at or below this is "low". */
export const IMAGE_CREDIT_LOW_USD = 5;
export const IMAGE_CREDIT_EMPTY_USD = 0.01;

export type {
    ImageCreditDashboardSummary,
    ImageCreditLevel,
    ImageCreditSnapshot,
    ImageCreditSource,
    ImageCreditStatus,
} from './image-credit-summary';
export {
    IMAGE_CREDIT_DISPLAY_NAMES,
    creditBadge,
    displayNameForImageCreditProvider,
    normalizeImageCreditProvider,
    summarizeImageCreditSnapshot,
} from './image-credit-summary';

import type { ImageCreditLevel, ImageCreditSnapshot, ImageCreditSource, ImageCreditStatus } from './image-credit-summary';
import { normalizeImageCreditProvider } from './image-credit-summary';

export const IMAGE_CREDIT_PROVIDERS = [
    'modelslab',
    'fal',
    'gemini',
    'novita',
    'runpod',
    'civitai',
    'venice',
    'segmind',
    'deepinfra',
    'prodia',
] as const;

export type ImageCreditProvider = (typeof IMAGE_CREDIT_PROVIDERS)[number];

const EXHAUSTED_RE =
    /\b(402|insufficient[\s_-]?(?:credit|credits|balance|funds|buzz)|out of credit|no credit|credit(?:s)? (?:exhausted|depleted)|payment required|billing|quota exceeded|resource_exhausted|resource exhausted|free.?tier.*exceed|daily limit)\b/i;

/** True when a generation HTTP status/body means the wallet is empty, not a prompt/safety reject. */
export function classifyBillingError(opts: {
    provider: string;
    status?: number | null;
    bodyText?: string | null;
}): { exhausted: boolean; reason: string } | null {
    const status = opts.status ?? null;
    const body = (opts.bodyText || '').slice(0, 500);
    const combined = `${status || ''} ${body}`;
    if (status === 402) {
        return { exhausted: true, reason: `${normalizeImageCreditProvider(opts.provider)} HTTP 402 (payment required / no credit)` };
    }
    if (EXHAUSTED_RE.test(combined)) {
        return {
            exhausted: true,
            reason: `${normalizeImageCreditProvider(opts.provider)} billing/credit exhaustion: ${body.slice(0, 160) || `HTTP ${status}`}`,
        };
    }
    return null;
}

export function classifyBalanceUsd(usd: number | null | undefined): ImageCreditLevel {
    if (usd == null || !Number.isFinite(usd)) return 'unknown';
    if (usd <= IMAGE_CREDIT_EMPTY_USD) return 'empty';
    if (usd <= IMAGE_CREDIT_LOW_USD) return 'low';
    return 'ok';
}

export function formatUsdLabel(usd: number): string {
    if (usd >= 100) return `$${usd.toFixed(0)}`;
    if (usd >= 10) return `$${usd.toFixed(2)}`;
    return `$${usd.toFixed(4)}`;
}

/** Email on first empty, first low, and any recovery is silent (next probe just updates the admin page). */
export function shouldAlertCreditTransition(prev: ImageCreditLevel | null | undefined, next: ImageCreditLevel): boolean {
    if (next === 'ok' || next === 'unknown') return false;
    if (next === 'empty') return prev !== 'empty';
    if (next === 'low') return prev !== 'low' && prev !== 'empty';
    return false;
}

export function creditAlertMessage(status: ImageCreditStatus): string {
    const who = status.provider;
    if (status.level === 'empty') {
        return `${IMAGE_CREDITS_LOG_PREFIX} ${who} is out of credit (${status.label}). Top up before photo generation fails for users.`;
    }
    return `${IMAGE_CREDITS_LOG_PREFIX} ${who} is low on credit (${status.label}). Top up soon so lifestyle/explicit photos keep a primary engine.`;
}

export function mergeCreditSnapshot(
    prev: ImageCreditSnapshot | null | undefined,
    next: ImageCreditStatus,
): ImageCreditSnapshot {
    const providers = { ...(prev?.providers || {}) };
    providers[next.provider] = next;
    return { providers, probedAt: prev?.probedAt };
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

function num(...vals: unknown[]): number | null {
    for (const v of vals) {
        if (typeof v === 'number' && Number.isFinite(v)) return v;
        if (typeof v === 'string' && v.trim() && Number.isFinite(Number(v))) return Number(v);
    }
    return null;
}

async function jsonOrText(res: Response): Promise<{ json: any; text: string }> {
    const text = await res.text().catch(() => '');
    let json: any = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = null; }
    return { json, text };
}

export async function probeImageProviderBalance(
    provider: ImageCreditProvider,
    env: Record<string, string | undefined> = process.env as any,
    fetchImpl: FetchLike = fetch,
): Promise<ImageCreditStatus> {
    const now = new Date().toISOString();
    const unknown = (label: string): ImageCreditStatus => ({
        provider, level: 'unknown', label, source: 'probe', updatedAt: now,
    });

    try {
        if (provider === 'modelslab') {
            const key = env.MODELSLAB_API_KEY;
            if (!key) return unknown('Key not set');
            const res = await fetchImpl('https://modelslab.com/api/v6/user/account_details', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ key }),
                signal: AbortSignal.timeout(8000),
            });
            const { json, text } = await jsonOrText(res);
            const hit = classifyBillingError({ provider, status: res.status, bodyText: text });
            if (hit) return { provider, level: 'empty', label: hit.reason, source: 'probe', updatedAt: now };
            const usd = num(json?.credit, json?.credits, json?.balance, json?.remaining_credit, json?.data?.credit, json?.data?.credits);
            if (usd == null) {
                return res.ok
                    ? { provider, level: 'ok', label: 'Key active (no dollar balance in API)', source: 'probe', updatedAt: now }
                    : unknown(`HTTP ${res.status}`);
            }
            return { provider, level: classifyBalanceUsd(usd), label: formatUsdLabel(usd), usd, source: 'probe', updatedAt: now };
        }

        if (provider === 'fal') {
            const key = env.FAL_KEY || env.FAL_AI_KEY;
            if (!key) return unknown('Key not set');
            const res = await fetchImpl('https://api.fal.ai/v1/account/billing', {
                headers: { Authorization: `Key ${key}` },
                signal: AbortSignal.timeout(8000),
            });
            const { json, text } = await jsonOrText(res);
            const hit = classifyBillingError({ provider, status: res.status, bodyText: text });
            if (hit) return { provider, level: 'empty', label: hit.reason, source: 'probe', updatedAt: now };
            if (res.status === 403) {
                return { provider, level: 'unknown', label: 'Active (standard key; no balance API)', source: 'probe', updatedAt: now };
            }
            const usd = num(json?.balance, json?.remaining_credits, json?.credits, json?.data?.balance);
            if (usd == null) {
                return res.ok
                    ? { provider, level: 'ok', label: 'Key active', source: 'probe', updatedAt: now }
                    : unknown(`HTTP ${res.status}`);
            }
            return { provider, level: classifyBalanceUsd(usd), label: formatUsdLabel(usd), usd, source: 'probe', updatedAt: now };
        }

        if (provider === 'gemini') {
            const key = env.GEMINI_API_KEY || env.GOOGLE_AI_STUDIO_KEY || env.GOOGLE_API_KEY;
            if (!key) return unknown('Key not set');
            const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`, {
                signal: AbortSignal.timeout(8000),
            });
            const { json, text } = await jsonOrText(res);
            const hit = classifyBillingError({ provider, status: res.status, bodyText: `${text} ${json?.error?.status || ''} ${json?.error?.message || ''}` });
            if (hit) return { provider, level: 'empty', label: hit.reason, source: 'probe', updatedAt: now };
            if (res.ok) return { provider, level: 'ok', label: 'Key active (Google bills usage; no prepaid balance API)', source: 'probe', updatedAt: now };
            return unknown(`HTTP ${res.status}`);
        }

        if (provider === 'novita') {
            const key = env.NOVITA_API_KEY;
            if (!key) return unknown('Key not set');
            const res = await fetchImpl('https://api.novita.ai/openapi/v1/billing/balance/detail', {
                headers: { Authorization: `Bearer ${key}` },
                signal: AbortSignal.timeout(8000),
            });
            const { json, text } = await jsonOrText(res);
            const hit = classifyBillingError({ provider, status: res.status, bodyText: text });
            if (hit) return { provider, level: 'empty', label: hit.reason, source: 'probe', updatedAt: now };
            const raw = num(json?.availableBalance, json?.balance);
            const usd = raw == null ? null : raw > 100 ? raw / 10000 : raw;
            if (usd == null) return res.ok ? { provider, level: 'ok', label: 'Key active', source: 'probe', updatedAt: now } : unknown(`HTTP ${res.status}`);
            return { provider, level: classifyBalanceUsd(usd), label: formatUsdLabel(usd), usd, source: 'probe', updatedAt: now };
        }

        if (provider === 'runpod') {
            const key = env.RUNPOD_API_KEY;
            if (!key) return unknown('Key not set');
            const res = await fetchImpl('https://api.runpod.io/graphql', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
                body: JSON.stringify({ query: '{ myself { clientBalance } }' }),
                signal: AbortSignal.timeout(8000),
            });
            const { json, text } = await jsonOrText(res);
            const hit = classifyBillingError({ provider, status: res.status, bodyText: text });
            if (hit) return { provider, level: 'empty', label: hit.reason, source: 'probe', updatedAt: now };
            const usd = num(json?.data?.myself?.clientBalance, json?.data?.myself?.balance);
            if (usd == null) return res.ok ? { provider, level: 'ok', label: 'Key active', source: 'probe', updatedAt: now } : unknown(`HTTP ${res.status}`);
            return { provider, level: classifyBalanceUsd(usd), label: formatUsdLabel(usd), usd, source: 'probe', updatedAt: now };
        }

        if (provider === 'civitai') {
            const key = env.CIVITAI_API_KEY;
            if (!key) return unknown('Key not set');
            const res = await fetchImpl('https://orchestration.civitai.com/v2/consumer/account', {
                headers: { Authorization: `Bearer ${key}` },
                signal: AbortSignal.timeout(8000),
            });
            const { json, text } = await jsonOrText(res);
            const hit = classifyBillingError({ provider, status: res.status, bodyText: text });
            if (hit) return { provider, level: 'empty', label: hit.reason, source: 'probe', updatedAt: now };
            const usd = num(json?.buzz, json?.balance, json?.credits);
            if (usd == null) return res.ok ? { provider, level: 'ok', label: 'Key active', source: 'probe', updatedAt: now } : unknown(`HTTP ${res.status}`);
            const level = usd <= 0 ? 'empty' : usd <= 50 ? 'low' : 'ok';
            return { provider, level, label: `${usd} Buzz`, usd, source: 'probe', updatedAt: now };
        }

        // Venice / Segmind / DeepInfra / Prodia: no public prepaid balance API we trust.
        // Generation 402s still mark them empty via noteImageProviderFailure.
        const keyEnv: Record<string, string[]> = {
            venice: ['VENICE_API_KEY'],
            segmind: ['SEGMIND_API_KEY'],
            deepinfra: ['DEEPINFRA_API_KEY'],
            prodia: ['PRODIA_API_KEY'],
        };
        const names = keyEnv[provider];
        if (names && !names.some((n) => env[n])) return unknown('Key not set');
        return unknown('No prepaid balance API (watched via generation 402s)');
    } catch (e: any) {
        return unknown(`probe failed: ${String(e?.message || e).slice(0, 80)}`);
    }
}

export async function probeConfiguredImageProviders(
    env: Record<string, string | undefined> = process.env as any,
    fetchImpl: FetchLike = fetch,
): Promise<ImageCreditStatus[]> {
    return Promise.all(IMAGE_CREDIT_PROVIDERS.map((p) => probeImageProviderBalance(p, env, fetchImpl)));
}

async function readSnapshot(): Promise<ImageCreditSnapshot> {
    try {
        const { readSystemSetting } = await import('@/lib/system-settings');
        const val = await readSystemSetting(IMAGE_PROVIDER_CREDITS_SETTING, { providers: {} });
        if (val && typeof val === 'object' && val.providers) return val as ImageCreditSnapshot;
        if (typeof val === 'string') {
            try { return JSON.parse(val); } catch { /* ignore */ }
        }
    } catch { /* first run */ }
    return { providers: {} };
}

async function writeSnapshot(snap: ImageCreditSnapshot): Promise<void> {
    const { sql } = await import('@/lib/db');
    await sql`CREATE TABLE IF NOT EXISTS system_settings (key VARCHAR PRIMARY KEY, value JSONB NOT NULL)`;
    await sql`
        INSERT INTO system_settings (key, value)
        VALUES (${IMAGE_PROVIDER_CREDITS_SETTING}, ${JSON.stringify(snap)})
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
    `;
}

async function emitCreditAlert(status: ImageCreditStatus): Promise<void> {
    const message = creditAlertMessage(status);
    // Prefix is in CONSOLE_CAPTURE_PREFIXES so #83 emails ADMIN_ALERT_EMAIL
    // (throttled) and writes /admin/errors. Do not also call captureError —
    // fingerprint includes source, so a second call would send a duplicate email.
    console.error(message);
}

export async function reportImageCreditStatus(partial: {
    provider: string;
    level: ImageCreditLevel;
    label: string;
    usd?: number | null;
    source: ImageCreditSource;
}): Promise<ImageCreditStatus> {
    const status: ImageCreditStatus = {
        provider: normalizeImageCreditProvider(partial.provider),
        level: partial.level,
        label: partial.label,
        usd: partial.usd,
        source: partial.source,
        updatedAt: new Date().toISOString(),
    };
    try {
        const prev = await readSnapshot();
        const was = prev.providers[status.provider]?.level;
        const next = mergeCreditSnapshot(prev, status);
        await writeSnapshot(next);
        if (shouldAlertCreditTransition(was, status.level)) {
            await emitCreditAlert(status);
        }
    } catch (e: any) {
        console.warn(`${IMAGE_CREDITS_LOG_PREFIX} persist failed: ${e?.message || e}`);
        if (shouldAlertCreditTransition(null, status.level)) {
            await emitCreditAlert(status).catch(() => {});
        }
    }
    return status;
}

/** Call from generation when an engine returns HTTP 402 / insufficient-credit text. Fire-and-forget safe. */
export function noteImageProviderFailure(provider: string, status?: number | null, bodyText?: string | null): void {
    const hit = classifyBillingError({ provider, status, bodyText });
    if (!hit) return;
    void reportImageCreditStatus({
        provider,
        level: 'empty',
        label: hit.reason,
        source: 'generation',
    });
}

export async function refreshImageProviderCredits(opts?: {
    env?: Record<string, string | undefined>;
    fetchImpl?: FetchLike;
}): Promise<ImageCreditSnapshot> {
    const probed = await probeConfiguredImageProviders(opts?.env, opts?.fetchImpl);
    let snap = await readSnapshot();
    for (const s of probed) {
        const was = snap.providers[s.provider]?.level;
        snap = mergeCreditSnapshot(snap, s);
        if (shouldAlertCreditTransition(was, s.level)) {
            await emitCreditAlert(s);
        }
    }
    snap.probedAt = new Date().toISOString();
    try { await writeSnapshot(snap); } catch (e: any) {
        console.warn(`${IMAGE_CREDITS_LOG_PREFIX} persist failed: ${e?.message || e}`);
    }
    return snap;
}

export async function readImageProviderCredits(): Promise<ImageCreditSnapshot> {
    return readSnapshot();
}
