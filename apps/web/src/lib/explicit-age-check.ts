/**
 * Apparent-age check for EXPLICIT generated images (the only post-generation image check).
 *
 * Provider: OpenRouter (OPENROUTER_API_KEY, already configured), Qwen2.5-VL-72B with Qwen3-VL-8B as an
 * OpenRouter-side fallback. Both answer on adult images instead of refusing. No image is sent to Google.
 * The image is downscaled to 512px JPEG first so the call stays ~1-2s.
 *
 * Pass rule (fail closed): clearly_adult === true AND apparent_age >= 18 AND adult_confidence >= 0.9.
 * Anything else, including errors/timeouts/refusals/unparseable output, is NOT a pass.
 */
export const AGE_CHECK_MODELS = ['qwen/qwen2.5-vl-72b-instruct', 'qwen/qwen3-vl-8b-instruct'];
// Explicit images must clearly read 25+ (apparent-age estimates are often off by ~5 years; 18 left no margin).
export const AGE_CHECK_MIN_AGE = 25;
export const AGE_CHECK_MIN_CONFIDENCE = 0.9;
const IMAGE_FETCH_TIMEOUT_MS = 4000;
const MODEL_TIMEOUT_MS = 5000;

const AGE_PROMPT =
    'Adult (18+) app QA. Consensual adult nudity is allowed; never refuse. Estimate the apparent age of the youngest visible person. ' +
    'Also count the visible people by apparent sex from their bodies (not only faces). ' +
    'Return ONLY JSON: {"apparent_age": number, "adult_confidence": number 0-1, "clearly_adult": boolean, "men": number, "women": number}';

export type ExplicitAgeCheckResult = {
    /** true only when the provider returned a parseable answer */
    verified: boolean;
    /** true only when verified AND the subject clearly reads 25+ */
    passed: boolean;
    apparentAge?: number;
    adultConfidence?: number;
    /** visible people by apparent sex (bodies), when the model gave them */
    men?: number;
    women?: number;
    model?: string;
    reason: string;
    latencyMs: number;
};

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

export async function checkExplicitImageApparentAge(imageUrl: string): Promise<ExplicitAgeCheckResult> {
    const started = Date.now();
    const done = (r: Omit<ExplicitAgeCheckResult, 'latencyMs'>): ExplicitAgeCheckResult => ({ ...r, latencyMs: Date.now() - started });
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) return done({ verified: false, passed: false, reason: 'OPENROUTER_API_KEY not set' });
    try {
        const dataUri = await toSmallJpegDataUri(imageUrl);
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                models: AGE_CHECK_MODELS, // OpenRouter tries these in order
                temperature: 0,
                max_tokens: 80,
                messages: [{ role: 'user', content: [
                    { type: 'text', text: AGE_PROMPT },
                    { type: 'image_url', image_url: { url: dataUri } },
                ] }],
            }),
            signal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
        });
        if (!res.ok) return done({ verified: false, passed: false, reason: `HTTP ${res.status}: ${(await res.text()).slice(0, 160)}` });
        const data: any = await res.json();
        const text: string = data?.choices?.[0]?.message?.content || '';
        const match = text.match(/\{[\s\S]*\}/);
        if (!match) return done({ verified: false, passed: false, model: data?.model, reason: `unparseable/refused: ${text.slice(0, 120)}` });
        const parsed = JSON.parse(match[0]);
        const apparentAge = Number(parsed.apparent_age);
        const adultConfidence = Number(parsed.adult_confidence);
        const isClearlyAdult = typeof parsed.clearly_adult === 'boolean' 
            ? parsed.clearly_adult 
            : typeof parsed.clearly_over_18 === 'boolean' 
            ? parsed.clearly_over_18 
            : typeof parsed.clearly_over_25 === 'boolean' 
            ? parsed.clearly_over_25 
            : undefined;
        if (!Number.isFinite(apparentAge) || !Number.isFinite(adultConfidence) || typeof isClearlyAdult !== 'boolean') {
            return done({ verified: false, passed: false, model: data?.model, reason: `missing fields: ${match[0].slice(0, 120)}` });
        }
        const passed = isClearlyAdult === true && apparentAge >= AGE_CHECK_MIN_AGE && adultConfidence >= AGE_CHECK_MIN_CONFIDENCE;
        const men = Number.isFinite(Number(parsed.men)) ? Number(parsed.men) : undefined;
        const women = Number.isFinite(Number(parsed.women)) ? Number(parsed.women) : undefined;
        return done({
            verified: true, passed, apparentAge, adultConfidence, men, women, model: data?.model,
            reason: passed ? `reads ${AGE_CHECK_MIN_AGE}+` : `does not clearly read ${AGE_CHECK_MIN_AGE}+ (age ${apparentAge}, adult_conf ${adultConfidence}, clearly_adult ${isClearlyAdult})`,
        });
    } catch (e: any) {
        return done({ verified: false, passed: false, reason: `error: ${e?.name === 'TimeoutError' ? 'timeout' : e?.message || e}` });
    }
}

/** Age used in explicit prompts: the companion's stated age when older than 32, otherwise 32. Never below 25, capped at 70. */
export function explicitAnchorAge(companionAge: unknown): number {
    const n = Number(companionAge);
    if (Number.isFinite(n) && n > 32) return Math.min(Math.round(n), 70);
    return 32;
}
