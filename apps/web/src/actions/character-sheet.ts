"use server";

import { sql } from "@/lib/db";
import { 
    generateLockedAppearance, 
    getAvatarVisualAnchorObject,
    getAvatarImageUrl 
} from "@zanmi/core/constants/avatar-visuals";

// ═══════════════════════════════════════════════════════════════════════════════
// ██  CHARACTER SHEET GENERATION FOR AVATAR CONSISTENCY                        ██
// ═══════════════════════════════════════════════════════════════════════════════
//
// Generates a 4-panel character sheet at onboarding/companion creation:
// - Front view (neutral pose)
// - 3/4 view (slight turn)
// - Profile view (side)
// - Face close-up (for IP-Adapter reference)
//
// Uses Fal.ai flux-pulid model for consistent character generation with
// each avatar's app-owned image as the reference.
//
// Fal.ai Model: fal-ai/flux-pulid
// Documentation: https://fal.ai/models/fal-ai/flux-pulid/api
// Pricing: $0.0333 per megapixel
//   - 768x768 (0.59 MP) = ~$0.02 per image
//   - 4 panels per sheet = ~$0.08 per avatar
//
// Provider order: Higgsfield Soul 2 image-to-image when HIGGSFIELD_API_KEY_ID +
// HIGGSFIELD_API_KEY_SECRET (or HIGGSFIELD_API_KEY="id:secret") are set; fal.ai
// flux-pulid otherwise, and as a per-panel fallback if Higgsfield fails.
// Each panel reports its real cost (Higgsfield estimate endpoint for completed
// requests; failed/nsfw Higgsfield requests and non-2xx fal calls cost $0).
//
// ModelsLab remains the provider for chat images.

// ── Constants (inline for "use server" compatibility) ──────────────────────────

const STYLE_SUFFIX = "35mm photo, soft natural light, shallow depth of field, professional portrait photography, film grain, natural skin texture";

const DEFAULT_SAMPLER = "DPM++ 2M Karras";
const DEFAULT_GUIDANCE_SCALE = 4.0; // Fal.ai flux-pulid default

const CHARACTER_SHEET_NEGATIVE = [
    "anime, cartoon, illustration, 3d render, drawing, painting, cgi, digital art",
    "bad anatomy, deformed, mutated, extra limbs, disfigured",
    "blurry, out of focus, low quality, jpeg artifacts",
    "text, watermark, signature, logo",
    "nude, nsfw, explicit, sexual",
].join(", ");

// ── Fal.ai Cost Constants ──────────────────────────────────────────────────────
// From: https://fal.ai/models/fal-ai/flux-pulid/api
// Pricing: $0.0333 per megapixel, rounded up to nearest MP

const FAL_COST_PER_MEGAPIXEL = 0.0333;
const FAL_QUEUE_TIMEOUT_MS = 180_000; // tolerate cold starts (v2 run timed out at 60s)

// Panel sizes and their megapixel costs
const PANEL_SIZES = {
    portrait: { width: 768, height: 1024, megapixels: 0.79, cost: 0.0333 }, // Rounded to 1 MP
    square: { width: 768, height: 768, megapixels: 0.59, cost: 0.0333 },   // Rounded to 1 MP
};

// 4 panels per character sheet (front, 3/4, profile, face close-up)
const PANELS_PER_SHEET = 4;
const COST_PER_SHEET = PANELS_PER_SHEET * FAL_COST_PER_MEGAPIXEL; // ~$0.133

// ── Types ──────────────────────────────────────────────────────────────────────

export interface CharacterSheetResult {
    success: boolean;
    characterSheetUrl?: string;
    faceCloseupUrl?: string;
    avatarSeed?: number;
    error?: string;
    /** Real spend for this sheet in USD (only billable panels counted). */
    costUsd?: number;
    provider?: string;
}

interface PanelResult {
    url: string | null;
    cost: number;
    provider: 'higgsfield' | 'fal' | 'none';
}

export interface CharacterSheetOptions {
    avatarId: string;
    partnerId: string;
    lockedAppearance?: string;
    customSeed?: number;
    /** Uploaded/generated portrait for avatar_id "custom" (partners.custom_avatar_url). */
    customAvatarUrl?: string | null;
}

export interface CostEstimate {
    totalAvatars: number;
    panelsPerAvatar: number;
    costPerPanel: number;
    costPerAvatar: number;
    totalEstimatedCost: number;
    currency: string;
}

// ── Seed Generation ────────────────────────────────────────────────────────────

/**
 * Generates a deterministic seed from an avatar ID.
 * The same avatar ID always produces the same seed for consistency.
 */
function generateAvatarSeedSync(avatarId: string): number {
    let hash = 0;
    const str = `zanmi-avatar-seed-${avatarId}`;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return Math.abs(hash % 2000000000) + 1;
}

// ── Prompt Building (internal helpers) ─────────────────────────────────────────

/**
 * Builds the identity block for a character sheet prompt.
 * This is the LOCKED portion that cannot be altered by chat content.
 */
function buildIdentityBlockSync(
    lockedAppearance: string,
    avatarId: string
): string {
    // If we have a locked appearance, use it directly
    if (lockedAppearance) {
        return lockedAppearance;
    }
    
    // Fallback: generate from avatar ID
    const anchor = getAvatarVisualAnchorObject(avatarId);
    if (anchor) {
        const normalizedId = (avatarId || '').trim();
        const isMale = normalizedId.startsWith('m_') || normalizedId.startsWith('m');
        const isNB = normalizedId.startsWith('nb_') || normalizedId.startsWith('nb');
        const genderNoun = isMale ? 'man' : isNB ? 'person' : 'woman';
        const genderAdj = isMale ? 'handsome' : isNB ? 'androgynous' : 'beautiful';
        
        return `25 year old ${genderAdj} ${genderNoun}, ${anchor.skin}, ${anchor.hair} ${anchor.hairStyle}, ${anchor.eyes}, ${anchor.face}, ${anchor.body} build`;
    }
    
    // Ultimate fallback
    return "25 year old person, attractive features";
}

/**
 * Builds a complete prompt for character sheet generation.
 * Structure: [Identity Block] + [Scene Block] + [Style Suffix]
 */
function buildCharacterSheetPromptSync(
    identityBlock: string,
    sceneBlock: string
): string {
    return `${identityBlock}, ${sceneBlock}, ${STYLE_SUFFIX}`;
}

// ── Fal.ai Panel Generation ────────────────────────────────────────────────────

/**
 * Generates a single panel using Fal.ai flux-pulid model.
 * Uses the app-owned avatar image as the reference for consistent character.
 * 
 * Model: fal-ai/flux-pulid
 * Docs: https://fal.ai/models/fal-ai/flux-pulid/api
 */
async function generatePanelWithFal(
    prompt: string,
    negativePrompt: string,
    referenceImageUrl: string,
    seed: number,
    imageSize: { width: number; height: number } = { width: 768, height: 1024 }
): Promise<PanelResult> {
    const none: PanelResult = { url: null, cost: 0, provider: 'fal' };
    const apiKey = process.env.FAL_KEY || process.env.FAL_AI_KEY;
    if (!apiKey) {
        console.error("[CharacterSheet] FAL_KEY not configured");
        return none;
    }

    try {
        // Ensure reference image URL is absolute
        let absoluteRefUrl = referenceImageUrl;
        if (referenceImageUrl.startsWith('/')) {
            const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app';
            absoluteRefUrl = `${baseUrl}${referenceImageUrl}`;
        }

        const payload = {
            prompt: prompt.slice(0, 1024),
            reference_image_url: absoluteRefUrl,
            image_size: imageSize,
            num_inference_steps: 20,
            seed: seed,
            guidance_scale: DEFAULT_GUIDANCE_SCALE,
            negative_prompt: negativePrompt,
            id_weight: 0.9, // Strong identity preservation
            enable_safety_checker: true,
            max_sequence_length: "256",
        };

        console.log(`[CharacterSheet] Fal.ai flux-pulid request with ref: ${absoluteRefUrl.slice(0, 50)}...`);

        // Queue API (submit + poll) so cold starts don't hit a client timeout.
        // Docs: https://docs.fal.ai/model-endpoints/queue
        const headers = { "Authorization": `Key ${apiKey}`, "Content-Type": "application/json" };
        const submit = await fetch("https://queue.fal.run/fal-ai/flux-pulid", {
            method: "POST",
            headers,
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(30000),
        });
        if (!submit.ok) {
            const errText = await submit.text();
            console.error(`[CharacterSheet] Fal.ai queue submit error: ${submit.status}`, errText.slice(0, 500));
            return none;
        }
        const queued = await submit.json();
        const requestId: string = queued.request_id;
        const statusUrl: string = queued.status_url || `https://queue.fal.run/fal-ai/flux-pulid/requests/${requestId}/status`;
        const responseUrl: string = queued.response_url || `https://queue.fal.run/fal-ai/flux-pulid/requests/${requestId}`;

        const deadline = Date.now() + FAL_QUEUE_TIMEOUT_MS;
        let delay = 1500;
        let completed = false;
        while (Date.now() < deadline) {
            await new Promise(r => setTimeout(r, delay));
            delay = Math.min(delay * 1.5, 8000);
            try {
                const st = await fetch(statusUrl, { headers, signal: AbortSignal.timeout(15000) });
                if (!st.ok) continue;
                const sd = await st.json();
                if (sd.status === 'COMPLETED') { completed = true; break; }
            } catch { /* transient; keep polling */ }
        }
        if (!completed) {
            // The job keeps running on fal and is likely billed; count it toward caps.
            console.error(`[CharacterSheet] Fal.ai queue request ${requestId} not done after ${FAL_QUEUE_TIMEOUT_MS / 1000}s`);
            return { url: null, cost: FAL_COST_PER_MEGAPIXEL, provider: 'fal' };
        }
        const res = await fetch(responseUrl, { headers, signal: AbortSignal.timeout(30000) });

        if (!res.ok) {
            const errText = await res.text();
            console.error(`[CharacterSheet] Fal.ai result error: ${res.status}`, errText.slice(0, 500));
            return none;
        }

        // A 2xx response means fal ran (and billed) the generation.
        const billed: PanelResult = { url: null, cost: FAL_COST_PER_MEGAPIXEL, provider: 'fal' };
        const data = await res.json();
        if (data.images?.[0]?.url) {
            // Check for NSFW flag
            if (data.has_nsfw_concepts?.[0] === true) {
                console.warn("[CharacterSheet] Fal.ai flagged content as NSFW, skipping");
                return billed;
            }
            return { ...billed, url: data.images[0].url };
        }

        console.error("[CharacterSheet] Unexpected Fal.ai response:", JSON.stringify(data).slice(0, 300));
        return billed;
    } catch (err: any) {
        console.error("[CharacterSheet] Fal.ai exception:", err.message);
        return none;
    }
}

// ── Higgsfield Panel Generation ────────────────────────────────────────────────
// Docs: https://docs.higgsfield.ai/docs (auth: "Authorization: Key ID:SECRET")
// Model: higgsfield-ai/soul/v2/image-to-image (image_url = avatar reference).
// Async: submit -> poll status_url until completed|failed|nsfw|canceled.
// Outputs are only kept ~7 days, so completed images are copied to R2.

const HIGGSFIELD_BASE = "https://api.higgsfield.ai";
const HIGGSFIELD_MODEL = "higgsfield-ai/soul/v2/image-to-image";
const HIGGSFIELD_POLL_TIMEOUT_MS = 120_000;

function getHiggsfieldAuth(): string | null {
    const id = process.env.HIGGSFIELD_API_KEY_ID;
    const secret = process.env.HIGGSFIELD_API_KEY_SECRET;
    if (id && secret) return `Key ${id}:${secret}`;
    const combined = process.env.HIGGSFIELD_API_KEY;
    if (combined && combined.includes(':')) return `Key ${combined}`;
    return null;
}

function isHiggsfieldConfigured(): boolean {
    return getHiggsfieldAuth() !== null;
}

function toAbsoluteUrl(url: string): string {
    if (!url.startsWith('/')) return url;
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app';
    return `${baseUrl}${url}`;
}

function aspectFor(size: { width: number; height: number }): string {
    return size.width === size.height ? "1:1" : "3:4";
}

async function persistToR2(url: string, keyHint: string): Promise<string> {
    if (!process.env.R2_ACCOUNT_ID || !process.env.R2_PUBLIC_URL) {
        console.warn("[CharacterSheet] R2 not configured; storing Higgsfield URL (expires in ~7 days)");
        return url;
    }
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
        if (!res.ok) throw new Error(`download ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        const contentType = res.headers.get('content-type') || 'image/png';
        const ext = contentType.includes('jpeg') ? 'jpg' : contentType.includes('webp') ? 'webp' : 'png';
        const { uploadToR2 } = await import('@/lib/r2');
        return await uploadToR2(buf, `character-sheets/${keyHint}-${Date.now()}.${ext}`, contentType);
    } catch (err: any) {
        console.warn("[CharacterSheet] R2 copy failed, storing Higgsfield URL (expires in ~7 days):", err?.message);
        return url;
    }
}

/** Ask Higgsfield what this exact request costs. Returns null if unknown. */
async function estimateHiggsfieldUsd(body: Record<string, unknown>): Promise<number | null> {
    const auth = getHiggsfieldAuth();
    if (!auth) return null;
    try {
        const res = await fetch(`${HIGGSFIELD_BASE}/estimate/${HIGGSFIELD_MODEL}`, {
            method: "POST",
            headers: { "Authorization": auth, "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) return null;
        const data = await res.json();
        const usd = parseFloat(data?.usd);
        return Number.isFinite(usd) ? usd : null;
    } catch {
        return null;
    }
}

function higgsfieldBody(prompt: string, referenceImageUrl: string, seed: number, size: { width: number; height: number }) {
    return {
        image_url: toAbsoluteUrl(referenceImageUrl),
        prompt: prompt.slice(0, 1500),
        seed: (seed % 1_000_000) + 1, // API range 1..1,000,000
        resolution: "720p",
        aspect_ratio: aspectFor(size),
        batch_size: 1,
    };
}

async function generatePanelWithHiggsfield(
    prompt: string,
    referenceImageUrl: string,
    seed: number,
    imageSize: { width: number; height: number },
    keyHint: string
): Promise<PanelResult> {
    const none: PanelResult = { url: null, cost: 0, provider: 'higgsfield' };
    const auth = getHiggsfieldAuth();
    if (!auth) return none;

    const body = higgsfieldBody(prompt, referenceImageUrl, seed, imageSize);
    try {
        const estimate = await estimateHiggsfieldUsd(body);
        const submit = await fetch(`${HIGGSFIELD_BASE}/${HIGGSFIELD_MODEL}`, {
            method: "POST",
            headers: {
                "Authorization": auth,
                "Content-Type": "application/json",
                "Idempotency-Key": crypto.randomUUID(),
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(30000),
        });
        if (!submit.ok) {
            const t = await submit.text();
            console.error(`[CharacterSheet] Higgsfield submit error: ${submit.status}`, t.slice(0, 500));
            return none;
        }
        const { request_id, status_url } = await submit.json();
        const statusUrl = status_url || `${HIGGSFIELD_BASE}/requests/${request_id}/status`;

        const deadline = Date.now() + HIGGSFIELD_POLL_TIMEOUT_MS;
        let delay = 2000;
        while (Date.now() < deadline) {
            await new Promise(r => setTimeout(r, delay + Math.random() * 500));
            delay = Math.min(delay * 1.5, 10000);
            const res = await fetch(statusUrl, { headers: { "Authorization": auth }, signal: AbortSignal.timeout(30000) });
            if (res.status === 401 || res.status === 404) {
                console.error(`[CharacterSheet] Higgsfield status error: ${res.status}`);
                return none;
            }
            if (!res.ok) continue; // 5xx: keep polling
            const data = await res.json();
            if (data.status === 'completed') {
                const url = data.images?.[0]?.url;
                // Completed requests are billed; if the estimate failed, fall back to the
                // documented example price so spend is never under-reported as $0.
                const cost = estimate ?? 0.094;
                if (!url) return { url: null, cost, provider: 'higgsfield' };
                return { url: await persistToR2(url, keyHint), cost, provider: 'higgsfield' };
            }
            if (['failed', 'nsfw', 'canceled'].includes(data.status)) {
                console.error(`[CharacterSheet] Higgsfield request ${request_id} ended: ${data.status}`);
                return none; // not charged per Higgsfield billing docs
            }
        }
        console.error(`[CharacterSheet] Higgsfield request ${request_id} timed out after ${HIGGSFIELD_POLL_TIMEOUT_MS / 1000}s`);
        // Can't confirm whether it will bill; count the estimate to stay under caps.
        return { url: null, cost: estimate ?? 0.094, provider: 'higgsfield' };
    } catch (err: any) {
        console.error("[CharacterSheet] Higgsfield exception:", err?.message);
        return none;
    }
}

/** Higgsfield first (if configured), fal.ai fallback. */
async function generatePanel(
    prompt: string,
    negativePrompt: string,
    referenceImageUrl: string,
    seed: number,
    imageSize: { width: number; height: number },
    keyHint: string
): Promise<PanelResult> {
    let spent = 0;
    if (isHiggsfieldConfigured()) {
        const hf = await generatePanelWithHiggsfield(prompt, referenceImageUrl, seed, imageSize, keyHint);
        if (hf.url) return hf;
        spent += hf.cost;
        console.warn("[CharacterSheet] Higgsfield panel failed, falling back to fal.ai");
    }
    const fal = await generatePanelWithFal(prompt, negativePrompt, referenceImageUrl, seed, imageSize);
    return { url: fal.url, cost: spent + fal.cost, provider: fal.url ? 'fal' : 'none' };
}

/**
 * Estimated USD for one 4-panel sheet with the active provider.
 * Used by the backfill job to stay under its spend cap before starting a sheet.
 */
export async function estimateCharacterSheetCostUsd(referenceImageUrl = "/avatars/f_30s_1.png"): Promise<{ usd: number; provider: string }> {
    if (isHiggsfieldConfigured()) {
        const portrait = await estimateHiggsfieldUsd(higgsfieldBody("estimate", referenceImageUrl, 1, { width: 768, height: 1024 }));
        const square = await estimateHiggsfieldUsd(higgsfieldBody("estimate", referenceImageUrl, 1, { width: 768, height: 768 }));
        if (portrait !== null && square !== null) {
            return { usd: portrait * 3 + square, provider: 'higgsfield' };
        }
        return { usd: 0.094 * PANELS_PER_SHEET, provider: 'higgsfield (estimate unavailable, using $0.094/panel)' };
    }
    return { usd: COST_PER_SHEET, provider: 'fal' };
}

export async function isAnyCharacterSheetProviderConfigured(): Promise<boolean> {
    return isHiggsfieldConfigured() || !!(process.env.FAL_KEY || process.env.FAL_AI_KEY);
}

/**
 * Generates the face close-up panel for IP-Adapter reference.
 * Uses a square crop and high id_weight for maximum face fidelity.
 */
async function generateFaceCloseup(
    identityBlock: string,
    referenceImageUrl: string,
    seed: number,
    keyHint: string
): Promise<PanelResult> {
    const sceneBlock = "extreme close-up portrait, face filling frame, looking directly at camera, neutral expression, centered composition, studio lighting, identical face to reference";
    const prompt = buildCharacterSheetPromptSync(identityBlock, sceneBlock);
    
    // Square crop for face reference (better for IP-Adapter)
    return generatePanel(
        prompt,
        CHARACTER_SHEET_NEGATIVE,
        referenceImageUrl,
        seed,
        { width: 768, height: 768 },
        `${keyHint}-face`
    );
}

/**
 * Generates a complete 4-panel character sheet for a companion.
 * Uses Fal.ai flux-pulid with the app-owned avatar image as reference.
 * Returns URLs to the character sheet and face close-up.
 */
export async function generateCharacterSheet(
    options: CharacterSheetOptions
): Promise<CharacterSheetResult> {
    const { avatarId, partnerId, lockedAppearance, customSeed, customAvatarUrl } = options;

    // Face reference: the app-owned preset image, or for avatar_id "custom" the companion's own portrait.
    const { chooseCharacterSheetReference, isCustomAvatarId } = await import('@/lib/custom-avatar');
    const reference = chooseCharacterSheetReference({ presetUrl: getAvatarImageUrl(avatarId), customAvatarUrl });
    if (!reference) {
        return {
            success: false,
            error: `No reference image found for avatar_id: ${avatarId}${isCustomAvatarId(avatarId) ? ' (no custom avatar image saved)' : ''}`,
        };
    }
    let avatarReferenceUrl = reference.url;
    if (reference.source === 'custom') {
        // /api/media/<id> needs a login, so providers can't fetch it; copy the bytes to the Fal CDN.
        try {
            const { ensureFalPublicUrl } = await import('@/actions/chat');
            avatarReferenceUrl = await ensureFalPublicUrl(reference.url);
        } catch (e: any) {
            return { success: false, error: `Custom avatar reference unavailable: ${e?.message || 'upload failed'}` };
        }
    }

    // Generate or use provided seed (custom avatars: per companion, not one shared "custom" seed)
    const seed = customSeed ?? generateAvatarSeedSync(reference.source === 'custom' ? `custom-${partnerId}` : avatarId);
    
    // Build identity block
    const finalLockedAppearance = lockedAppearance || generateLockedAppearance(avatarId);
    const identityBlock = buildIdentityBlockSync(finalLockedAppearance, avatarId);

    console.log(`[CharacterSheet] Generating for partner ${partnerId}, avatar ${avatarId}, seed ${seed}`);
    console.log(`[CharacterSheet] Provider: ${isHiggsfieldConfigured() ? 'Higgsfield (fal.ai fallback)' : 'fal.ai'}, reference: ${avatarReferenceUrl}`);
    const keyHint = `${avatarId}-${partnerId}`.replace(/[^a-zA-Z0-9_-]/g, '');

    // Generate all panels in parallel using Fal.ai
    const panelPromises = [
        // Front view
        generatePanel(
            buildCharacterSheetPromptSync(identityBlock, "front view, standing straight, arms relaxed at sides, looking directly at camera, neutral expression, full body visible, identical face to reference"),
            CHARACTER_SHEET_NEGATIVE,
            avatarReferenceUrl,
            seed,
            { width: 768, height: 1024 },
            `${keyHint}-front`
        ),
        // 3/4 view
        generatePanel(
            buildCharacterSheetPromptSync(identityBlock, "three-quarter view, slight turn to left, natural pose, looking at camera, confident expression, identical face to reference"),
            CHARACTER_SHEET_NEGATIVE,
            avatarReferenceUrl,
            seed + 1,
            { width: 768, height: 1024 },
            `${keyHint}-3q`
        ),
        // Profile view
        generatePanel(
            buildCharacterSheetPromptSync(identityBlock, "profile view, side angle, facing left, natural posture, serene expression, identical face to reference"),
            CHARACTER_SHEET_NEGATIVE,
            avatarReferenceUrl,
            seed + 2,
            { width: 768, height: 1024 },
            `${keyHint}-profile`
        ),
        // Face close-up (for IP-Adapter)
        generateFaceCloseup(identityBlock, avatarReferenceUrl, seed + 3, keyHint),
    ];

    const panels = await Promise.all(panelPromises);
    const costUsd = panels.reduce((sum, p) => sum + p.cost, 0);
    const provider = Array.from(new Set(panels.map(p => p.provider))).join('+');
    const [frontUrl, threeQuarterUrl, profileUrl, faceCloseupUrl] = panels.map(p => p.url);

    // Check if at least face close-up succeeded (critical for IP-Adapter)
    if (!faceCloseupUrl) {
        return {
            success: false,
            error: "Failed to generate face close-up for IP-Adapter reference",
            costUsd,
            provider,
        };
    }

    // Use the front view as the primary character sheet URL
    const characterSheetUrl = frontUrl || faceCloseupUrl;

    // Store in database
    try {
        await sql`
            UPDATE public.partners
            SET 
                character_sheet_url = ${characterSheetUrl},
                face_closeup_url = ${faceCloseupUrl},
                avatar_seed = ${seed},
                avatar_sampler = ${DEFAULT_SAMPLER},
                avatar_guidance_scale = ${DEFAULT_GUIDANCE_SCALE},
                character_sheet_generated_at = NOW(),
                locked_appearance = ${finalLockedAppearance},
                avatar_image_url = ${avatarReferenceUrl}
            WHERE id = ${partnerId}
        `;

        console.log(`[CharacterSheet] Successfully generated and stored for partner ${partnerId}`);

        return {
            success: true,
            characterSheetUrl,
            faceCloseupUrl,
            avatarSeed: seed,
            costUsd,
            provider,
        };
    } catch (dbErr: any) {
        console.error("[CharacterSheet] Database error:", dbErr.message);
        return {
            success: false,
            characterSheetUrl,
            faceCloseupUrl,
            avatarSeed: seed,
            costUsd,
            provider,
            error: `Database error: ${dbErr.message}`,
        };
    }
}

// ── Face Similarity Check (Feature-Flagged) ────────────────────────────────────

/**
 * Checks if face similarity check feature is enabled.
 * Defaults to false (requires paid API).
 */
export async function isFaceSimilarityCheckEnabled(): Promise<boolean> {
    try {
        const result = await sql`
            SELECT enabled FROM public.feature_flags 
            WHERE name = 'face_similarity_check'
            LIMIT 1
        `;
        return result[0]?.enabled === true;
    } catch {
        return false;
    }
}

/**
 * Lightweight face similarity check between generated image and reference.
 * Uses a simple embedding-based comparison if enabled.
 * 
 * NOTE: This requires a face embedding API (e.g., AWS Rekognition, InsightFace).
 * Feature-flagged and disabled by default.
 * 
 * @returns Similarity score 0-1, or null if check is disabled/failed
 */
export async function checkFaceSimilarity(
    generatedImageUrl: string,
    referenceImageUrl: string,
    threshold: number = 0.7
): Promise<{ similar: boolean; score: number | null; shouldRetry: boolean }> {
    const enabled = await isFaceSimilarityCheckEnabled();
    if (!enabled) {
        return { similar: true, score: null, shouldRetry: false };
    }

    // TODO: Implement face embedding comparison using InsightFace or similar
    // For now, return true to not block generation
    console.log("[FaceSimilarity] Feature enabled but implementation pending. Passing through.");
    return { similar: true, score: null, shouldRetry: false };
}

// ── Backfill Script Helpers ────────────────────────────────────────────────────

/**
 * Gets all companions that need character sheet generation.
 * Used by the backfill script.
 */
export async function getCompanionsNeedingCharacterSheet(
    limit: number = 100
): Promise<Array<{ id: string; avatar_id: string; locked_appearance: string | null; custom_avatar_url?: string | null }>> {
    try {
        const result = await sql`
            SELECT id, avatar_id, locked_appearance, custom_avatar_url
            FROM public.partners
            WHERE character_sheet_url IS NULL 
              AND avatar_id IS NOT NULL
              AND avatar_id != ''
            ORDER BY created_at ASC
            LIMIT ${limit}
        `;
        return result as unknown as Array<{ id: string; avatar_id: string; locked_appearance: string | null; custom_avatar_url?: string | null }>;
    } catch (err: any) {
        console.error("[CharacterSheet] Error fetching companions:", err.message);
        return [];
    }
}

/**
 * Gets the count of all companions that need character sheet generation.
 * Used for cost estimation.
 */
export async function countCompanionsNeedingCharacterSheet(): Promise<number> {
    try {
        const result = await sql`
            SELECT COUNT(*) as count
            FROM public.partners
            WHERE character_sheet_url IS NULL 
              AND avatar_id IS NOT NULL
              AND avatar_id != ''
        `;
        return parseInt(result[0]?.count || '0', 10);
    } catch (err: any) {
        console.error("[CharacterSheet] Error counting companions:", err.message);
        return 0;
    }
}

/**
 * Generates a cost estimate for backfilling character sheets.
 * 
 * Fal.ai flux-pulid pricing (from https://fal.ai/models/fal-ai/flux-pulid/api):
 * - $0.0333 per megapixel (rounded up to nearest MP)
 * - 768x768 = 0.59 MP → rounds to 1 MP = $0.0333
 * - 768x1024 = 0.79 MP → rounds to 1 MP = $0.0333
 * - 4 panels per avatar = $0.133 per avatar
 */
export async function estimateBackfillCost(): Promise<CostEstimate> {
    const totalAvatars = await countCompanionsNeedingCharacterSheet();
    
    return {
        totalAvatars,
        panelsPerAvatar: PANELS_PER_SHEET,
        costPerPanel: FAL_COST_PER_MEGAPIXEL,
        costPerAvatar: COST_PER_SHEET,
        totalEstimatedCost: totalAvatars * COST_PER_SHEET,
        currency: 'USD',
    };
}

/**
 * Batch generates character sheets for existing companions.
 * This is a MANUAL one-off operation, not automatic on deploy.
 * 
 * Run the backfill script:
 *   npx tsx scripts/backfill-character-sheets.ts --limit=100
 * 
 * For dry-run/cost estimate:
 *   npx tsx scripts/backfill-character-sheets.ts --dry-run
 */
export async function batchGenerateCharacterSheets(
    limit: number = 10,
    delayMs: number = 2000
): Promise<{ processed: number; succeeded: number; failed: number }> {
    const companions = await getCompanionsNeedingCharacterSheet(limit);
    
    let processed = 0;
    let succeeded = 0;
    let failed = 0;

    for (const companion of companions) {
        processed++;
        console.log(`[CharacterSheet Backfill] Processing ${processed}/${companions.length}: ${companion.id}`);

        const result = await generateCharacterSheet({
            avatarId: companion.avatar_id,
            partnerId: companion.id,
            lockedAppearance: companion.locked_appearance || undefined,
            customAvatarUrl: companion.custom_avatar_url || null,
        });

        if (result.success) {
            succeeded++;
        } else {
            failed++;
            console.error(`[CharacterSheet Backfill] Failed for ${companion.id}: ${result.error}`);
        }

        // Rate limiting to avoid API throttling
        if (processed < companions.length) {
            await new Promise(r => setTimeout(r, delayMs));
        }
    }

    return { processed, succeeded, failed };
}
