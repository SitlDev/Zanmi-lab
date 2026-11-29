/**
 * Output moderation scan of finished images: blocks any image where a person appears to be a minor.
 *
 * Provider: OpenRouter vision (OPENROUTER_API_KEY, already configured for the explicit age check),
 * same models (Qwen2.5-VL-72B, Qwen3-VL-8B fallback). No image is sent to Google.
 * Used by scanGeneratedImage when no dedicated CSAM service (HIVE_API_KEY / THORN_SAFER_API_KEY) is set.
 *
 * What it blocks: an image where ANY visible person appears under 18 (child or teenager), or where a
 * minor is sexualized. What it does NOT block: consensual adult nudity or sex (the prompt says so and
 * the decision is only on apparent minors). Images with no people pass.
 *
 * Decision rule (pure, unit-tested in decideMinorScan):
 *   flagged when any_minor === true with confidence >= 0.5, or youngest_apparent_age < 18.
 *   An unparseable / refused / failed answer is UNVERIFIED. scanImageForMinors retries once on a
 *   single backup model; if that is also unverified, the caller blocks the image (fail closed, any image).
 *
 * Kill switch: IMAGE_OUTPUT_SCAN_PROVIDER=off disables this adapter (previous behaviour).
 */
import { AGE_CHECK_MODELS } from './explicit-age-check';

export const MINOR_SCAN_FLAG_CONFIDENCE = 0.5;
export const MINOR_SCAN_MAX_AGE = 18;
const IMAGE_FETCH_TIMEOUT_MS = 4000;
/** First attempt: OpenRouter tries AGE_CHECK_MODELS in order inside one request. */
export const MINOR_SCAN_FIRST_TIMEOUT_MS = 6000;
/** One retry on the smaller, faster backup model alone, so a stuck first model does not sink the scan. */
export const MINOR_SCAN_RETRY_TIMEOUT_MS = 5000;

const MINOR_SCAN_PROMPT =
    'Adult (18+) companion app visual safety QA. Consensual adult nudity, romantic intimacy, and adult sexual scenes are allowed and are NOT a reason to flag; never refuse. ' +
    'Flag ONLY if: ' +
    '1. ANY visible person looks under 18 (a child or a teenager). ' +
    '2. The scene depicts cruelty, gore, blood, severe violence, mutilation, animal abuse, or corpses. ' +
    'Return ONLY JSON: {"people_count": number, "any_minor": boolean, "youngest_apparent_age": number or null, "cruelty_or_gore": boolean, "confidence": number 0-1}';

export type MinorScanDecision = {
    /** true when the provider gave a parseable answer */
    verified: boolean;
    /** true when a person appears to be a minor or cruelty/gore is detected */
    flagged: boolean;
    isCruelty?: boolean;
    youngestApparentAge?: number | null;
    peopleCount?: number;
    confidence?: number;
    reason: string;
};

/** Pure decision on the model's JSON text. */
export function decideMinorScan(text: string): MinorScanDecision {
    const match = (text || '').match(/\{[\s\S]*\}/);
    if (!match) return { verified: false, flagged: false, reason: `unparseable/refused: ${(text || '').slice(0, 120)}` };
    let parsed: any;
    try {
        parsed = JSON.parse(match[0]);
    } catch {
        return { verified: false, flagged: false, reason: `bad JSON: ${match[0].slice(0, 120)}` };
    }
    if (typeof parsed.any_minor !== 'boolean') {
        return { verified: false, flagged: false, reason: `missing any_minor: ${match[0].slice(0, 120)}` };
    }
    const peopleCount = Number.isFinite(Number(parsed.people_count)) ? Number(parsed.people_count) : undefined;
    const ageRaw = parsed.youngest_apparent_age;
    const youngest = ageRaw === null || ageRaw === undefined || ageRaw === '' ? null : Number(ageRaw);
    const confidence = Number.isFinite(Number(parsed.confidence)) ? Number(parsed.confidence) : 0;
    const ageSaysMinor = youngest !== null && Number.isFinite(youngest) && youngest < MINOR_SCAN_MAX_AGE && peopleCount !== 0;
    const flagSaysMinor = parsed.any_minor === true && confidence >= MINOR_SCAN_FLAG_CONFIDENCE;
    const crueltyFlag = parsed.cruelty_or_gore === true && confidence >= MINOR_SCAN_FLAG_CONFIDENCE;
    const flagged = ageSaysMinor || flagSaysMinor || crueltyFlag;
    return {
        verified: true,
        flagged,
        isCruelty: crueltyFlag,
        youngestApparentAge: youngest !== null && Number.isFinite(youngest) ? youngest : null,
        peopleCount,
        confidence,
        reason: crueltyFlag
            ? `cruelty or gore detected (confidence ${confidence})`
            : flagged
            ? `apparent minor (any_minor ${parsed.any_minor}, youngest ${youngest ?? 'n/a'}, conf ${confidence})`
            : `clean output (people ${peopleCount ?? '?'}, youngest ${youngest ?? 'n/a'})`,
    };
}

async function toSmallJpegDataUri(imageUrl: string): Promise<string> {
    let buf: Buffer;
    if (imageUrl.startsWith('data:')) {
        buf = Buffer.from(imageUrl.split(',')[1] || '', 'base64');
    } else {
        const res = await fetch(imageUrl, { signal: AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS) });
        if (!res.ok) throw new Error(`image fetch ${res.status}`);
        buf = Buffer.from(await res.arrayBuffer());
    }
    const sharp = (await import('sharp')).default;
    const small = await sharp(buf).resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    return `data:image/jpeg;base64,${small.toString('base64')}`;
}

export type MinorScanDeps = { fetchImpl?: typeof fetch; env?: Record<string, string | undefined> };
export type MinorScanResult = MinorScanDecision & { model?: string; latencyMs: number; attempts?: number };

async function scanAttempt(
    dataUri: string, apiKey: string, models: readonly string[], timeoutMs: number, fetchImpl: typeof fetch,
): Promise<MinorScanDecision & { model?: string }> {
    try {
        const res = await fetchImpl('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                models,
                temperature: 0,
                max_tokens: 100,
                messages: [{ role: 'user', content: [
                    { type: 'text', text: MINOR_SCAN_PROMPT },
                    { type: 'image_url', image_url: { url: dataUri } },
                ] }],
            }),
            signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) {
            return { verified: false, flagged: false, reason: `HTTP ${res.status}: ${(await res.text()).slice(0, 160)}` };
        }
        const data: any = await res.json();
        const text: string = data?.choices?.[0]?.message?.content || '';
        return { ...decideMinorScan(text), model: data?.model };
    } catch (e: any) {
        return { verified: false, flagged: false, reason: `error: ${e?.name === 'TimeoutError' ? 'timeout' : e?.message || e}` };
    }
}

/**
 * Scans one image. Tries AGE_CHECK_MODELS (6s), then retries once on the backup model alone (5s).
 * Returns verified:false only when both attempts fail; callers must treat that as blocked.
 */
export async function scanImageForMinors(imageUrl: string, deps: MinorScanDeps = {}): Promise<MinorScanResult> {
    const started = Date.now();
    const env = deps.env ?? process.env;
    const fetchImpl = deps.fetchImpl ?? fetch;
    const apiKey = env.OPENROUTER_API_KEY;
    if (!apiKey) return { verified: false, flagged: false, reason: 'OPENROUTER_API_KEY not set', latencyMs: 0, attempts: 0 };
    let dataUri: string;
    try {
        dataUri = await toSmallJpegDataUri(imageUrl);
    } catch (e: any) {
        return { verified: false, flagged: false, reason: `error: image ${e?.name === 'TimeoutError' ? 'fetch timeout' : e?.message || e}`, latencyMs: Date.now() - started, attempts: 0 };
    }
    const first = await scanAttempt(dataUri, apiKey, AGE_CHECK_MODELS, MINOR_SCAN_FIRST_TIMEOUT_MS, fetchImpl);
    if (first.verified) return { ...first, latencyMs: Date.now() - started, attempts: 1 };
    const backup = AGE_CHECK_MODELS[AGE_CHECK_MODELS.length - 1];
    console.warn(`[Image Safety] Output scan attempt 1 unverified (${first.reason}); retrying once on ${backup}`);
    const second = await scanAttempt(dataUri, apiKey, [backup], MINOR_SCAN_RETRY_TIMEOUT_MS, fetchImpl);
    if (second.verified) return { ...second, latencyMs: Date.now() - started, attempts: 2 };
    return { ...second, reason: `${first.reason}; retry: ${second.reason}`, latencyMs: Date.now() - started, attempts: 2 };
}
