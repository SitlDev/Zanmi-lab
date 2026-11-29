/**
 * Image Generation Job Queue
 * 
 * Provides background processing for image generation with:
 * - Immediate placeholder response for chat
 * - Per-provider ~20s timeout with fast failover
 * - Latency logging per provider
 * - Single output moderation scan on final image only
 * - CDN URL helper for fast reference image loading
 */

import { sql } from './db';

// ═══════════════════════════════════════════════════════════════════════════════
// ██  CONSTANTS                                                                ██
// ═══════════════════════════════════════════════════════════════════════════════

export const PROVIDER_TIMEOUT_MS = 20_000; // 20 seconds per provider
export const MAX_QUEUE_RETRIES = 3;
export const DEFAULT_INFERENCE_STEPS = 22; // Juggernaut XL optimal: 20-25 steps

// Provider-specific step counts (optimized for speed vs quality)
export const PROVIDER_STEPS: Record<string, number> = {
    modelslab: DEFAULT_INFERENCE_STEPS,    // 20-25 for Juggernaut XL
    fal: 4,                                 // FLUX Schnell is 4-step
    runpod: DEFAULT_INFERENCE_STEPS,
    novita: DEFAULT_INFERENCE_STEPS,
    civitai: 25,
    segmind: DEFAULT_INFERENCE_STEPS,
    deepinfra: DEFAULT_INFERENCE_STEPS,
    prodia: 20,
    venice: 25,
};

// ═══════════════════════════════════════════════════════════════════════════════
// ██  TYPES                                                                    ██
// ═══════════════════════════════════════════════════════════════════════════════

export interface ImageJob {
    id: string;
    userId: string;
    messageId: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    prompt: string;
    context: Record<string, any>;
    result?: {
        imageUrl?: string;
        usedEngine?: string;
        latencyMs?: number;
        error?: string;
    };
    createdAt: Date;
    startedAt?: Date;
    completedAt?: Date;
}

export interface ProviderLatency {
    provider: string;
    latencyMs: number;
    success: boolean;
    timestamp: Date;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  CDN / FAST STORAGE URL HELPERS                                          ██
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Converts a reference image URL to a fast CDN URL.
 * App-owned avatar images should be served from fast public storage.
 */
export function toCdnUrl(url: string | null | undefined): string | null {
    if (!url) return null;
    
    // If already a CDN URL, return as-is
    if (url.includes('cdn.zanmi.app') || url.includes('cloudfront.net') || url.includes('imagekit.io')) {
        return url;
    }
    
    // If it's a relative path, make it absolute with CDN prefix
    if (url.startsWith('/')) {
        const cdnBase = process.env.CDN_BASE_URL || process.env.NEXT_PUBLIC_CDN_URL;
        if (cdnBase) {
            return `${cdnBase}${url}`;
        }
        // Fallback to site URL
        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_BASE_URL || 'https://zanmi.app';
        return `${siteUrl}${url}`;
    }
    
    // If it's already an absolute URL from our domain, try to CDN-ify
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_BASE_URL || 'https://zanmi.app';
    if (url.startsWith(siteUrl)) {
        const cdnBase = process.env.CDN_BASE_URL || process.env.NEXT_PUBLIC_CDN_URL;
        if (cdnBase) {
            return url.replace(siteUrl, cdnBase);
        }
    }
    
    return url;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  LATENCY LOGGING                                                          ██
// ═══════════════════════════════════════════════════════════════════════════════

const latencyBuffer: ProviderLatency[] = [];
const LATENCY_BUFFER_SIZE = 100;

/**
 * Logs provider latency for monitoring and optimization.
 */
export function logProviderLatency(
    provider: string,
    latencyMs: number,
    success: boolean
): void {
    const entry: ProviderLatency = {
        provider,
        latencyMs,
        success,
        timestamp: new Date(),
    };
    
    latencyBuffer.push(entry);
    
    // Keep buffer bounded
    if (latencyBuffer.length > LATENCY_BUFFER_SIZE) {
        latencyBuffer.shift();
    }
    
    // Log to console with structured format
    const status = success ? '✓' : '✗';
    const latencyStr = latencyMs > 1000 ? `${(latencyMs / 1000).toFixed(2)}s` : `${latencyMs}ms`;
    console.log(`[ImageGen] ${status} ${provider}: ${latencyStr}`);
}

/**
 * Gets average latency for a provider from recent history.
 */
export function getProviderAverageLatency(provider: string): number | null {
    const entries = latencyBuffer.filter(e => e.provider === provider && e.success);
    if (entries.length === 0) return null;
    return entries.reduce((sum, e) => sum + e.latencyMs, 0) / entries.length;
}

/**
 * Gets recent latency stats for all providers.
 */
export function getLatencyStats(): Record<string, { avg: number; count: number; successRate: number }> {
    const stats: Record<string, { total: number; success: number; count: number }> = {};
    
    for (const entry of latencyBuffer) {
        if (!stats[entry.provider]) {
            stats[entry.provider] = { total: 0, success: 0, count: 0 };
        }
        stats[entry.provider].total += entry.latencyMs;
        stats[entry.provider].count++;
        if (entry.success) {
            stats[entry.provider].success++;
        }
    }
    
    const result: Record<string, { avg: number; count: number; successRate: number }> = {};
    for (const [provider, data] of Object.entries(stats)) {
        result[provider] = {
            avg: Math.round(data.total / data.count),
            count: data.count,
            successRate: Math.round((data.success / data.count) * 100),
        };
    }
    
    return result;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  TIMEOUT WITH FAST FAILOVER                                               ██
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Wraps a provider call with timeout and fast failover.
 * Returns null on timeout to allow immediate failover to next provider.
 */
export async function withProviderTimeout<T>(
    provider: string,
    operation: () => Promise<T>,
    timeoutMs: number = PROVIDER_TIMEOUT_MS
): Promise<{ result: T | null; latencyMs: number; timedOut: boolean }> {
    const startTime = performance.now();
    
    try {
        const result = await Promise.race([
            operation(),
            new Promise<null>((_, reject) => 
                setTimeout(() => reject(new Error(`TIMEOUT:${provider}`)), timeoutMs)
            ),
        ]);
        
        const latencyMs = Math.round(performance.now() - startTime);
        logProviderLatency(provider, latencyMs, true);
        
        return { result, latencyMs, timedOut: false };
    } catch (err: any) {
        const latencyMs = Math.round(performance.now() - startTime);
        const timedOut = err.message?.startsWith('TIMEOUT:');
        
        logProviderLatency(provider, latencyMs, false);
        
        if (timedOut) {
            console.warn(`[ImageGen] ${provider} timed out after ${latencyMs}ms, failing over...`);
        } else {
            console.warn(`[ImageGen] ${provider} failed after ${latencyMs}ms: ${err.message}`);
        }
        
        return { result: null, latencyMs, timedOut };
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  PARALLEL PREPARATION                                                     ██
// ═══════════════════════════════════════════════════════════════════════════════

export interface PreparedImageRequest {
    safetyCheckPassed: boolean;
    safetyBlockReason?: string;
    prompt: string;
    negativePrompt: string;
    referenceImageUrl: string | null;
    faceCloseupUrl: string | null;
    identityBlock: string | null;
    seed: number | null;
    sampler: string | null;
    guidanceScale: number | null;
}

/**
 * Prepares image generation request in parallel.
 * Runs safety screening, prompt building, and reference loading concurrently.
 * 
 * IMPORTANT: Safety check must complete and pass before any provider call.
 */
export async function prepareImageRequestParallel(
    userId: string,
    prompt: string,
    partnerId: string | null,
    options: {
        userMessage?: string;
        companionMessage?: string;
        useClassifier?: boolean;
    } = {}
): Promise<PreparedImageRequest> {
    // Import functions lazily to avoid circular dependencies
    const [
        { screenPromptForMinors },
        { sql: dbSql }
    ] = await Promise.all([
        import('@/lib/image-safety'),
        import('@/lib/db'),
    ]);
    
    // Run safety check, partner data fetch, and reference URL preparation in parallel
    const [safetyResult, partnerData] = await Promise.all([
        // Safety screening (MUST complete and pass before generation)
        screenPromptForMinors(
            `${prompt} ${options.userMessage || ''} ${options.companionMessage || ''}`,
            { useClassifier: options.useClassifier ?? true }
        ),
        
        // Fetch partner data including face reference
        partnerId
            ? dbSql`
                SELECT 
                    face_closeup_url,
                    avatar_image_url,
                    avatar_id,
                    custom_avatar_url,
                    avatar_seed,
                    avatar_sampler,
                    avatar_guidance_scale,
                    locked_appearance
                FROM public.partners 
                WHERE id = ${partnerId} 
                LIMIT 1
            `.then((rows: any[]) => rows[0] || null)
            : Promise.resolve(null),
    ]);
    
    // If safety check failed, return early with block info
    if (safetyResult.blocked) {
        return {
            safetyCheckPassed: false,
            safetyBlockReason: safetyResult.reason || 'Content policy violation',
            prompt: '',
            negativePrompt: '',
            referenceImageUrl: null,
            faceCloseupUrl: null,
            identityBlock: null,
            seed: null,
            sampler: null,
            guidanceScale: null,
        };
    }
    
    // Extract partner data with CDN URLs
    // Built-in avatars without their own sheet reuse one from the same preset.
    // Under-25 presets use the matching 30s avatar's face picture (never their own young one).
    const { resolveCompanionFaceReference, isUnder25PresetCompanion } = await import('./companion-face-reference');
    const faceChoice = await resolveCompanionFaceReference(partnerData);
    const ownFace: string | null = faceChoice.source === 'own_sheet' || faceChoice.source === 'shared_sheet' ? faceChoice.url : null;
    const faceCloseupUrl = toCdnUrl(ownFace);
    const referenceImageUrl = toCdnUrl(
        isUnder25PresetCompanion(partnerData) ? faceChoice.url : (partnerData?.avatar_image_url || ownFace)
    );
    
    return {
        safetyCheckPassed: true,
        prompt,
        negativePrompt: '', // Will be built by the generation function
        referenceImageUrl,
        faceCloseupUrl,
        identityBlock: partnerData?.locked_appearance || null,
        seed: partnerData?.avatar_seed || null,
        sampler: partnerData?.avatar_sampler || null,
        guidanceScale: partnerData?.avatar_guidance_scale || null,
    };
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  PLACEHOLDER MESSAGE                                                      ██
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Creates a placeholder message for immediate chat response.
 * The actual image generation happens in the background.
 */
export async function createPlaceholderMessage(
    userId: string,
    partnerId: string,
    textContent: string = ''
): Promise<{ messageId: string; success: boolean }> {
    try {
        const result = await sql`
            INSERT INTO messages (
                user_id, 
                partner_id, 
                role, 
                content, 
                metadata
            )
            VALUES (
                ${userId}, 
                ${partnerId}, 
                'assistant', 
                ${textContent},
                ${JSON.stringify({ isGeneratingImage: true })}::jsonb
            )
            RETURNING id
        `;
        
        return { messageId: result[0].id, success: true };
    } catch (err: any) {
        console.error('[ImageJobQueue] Failed to create placeholder message:', err);
        return { messageId: '', success: false };
    }
}

/**
 * Updates a placeholder message with the final image or error.
 */
export async function updateMessageWithImage(
    messageId: string,
    result: {
        imageUrl?: string;
        error?: string;
        engine?: string;
        latencyMs?: number;
        imageDescription?: string;
    }
): Promise<boolean> {
    try {
        const metadata = result.imageUrl
            ? {
                isGeneratingImage: false,
                imageUrl: result.imageUrl,
                engine: result.engine,
                latencyMs: result.latencyMs,
                ...(result.imageDescription ? { imageDescription: result.imageDescription } : {}),
            }
            : {
                isGeneratingImage: false,
                imageError: result.error || 'Image generation failed',
            };
        
        await sql`
            UPDATE messages 
            SET metadata = ${JSON.stringify(metadata)}::jsonb
            WHERE id = ${messageId}
        `;
        
        return true;
    } catch (err: any) {
        console.error('[ImageJobQueue] Failed to update message:', err);
        return false;
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  BACKGROUND JOB HELPERS                                                   ██
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Schedules a background character sheet generation.
 * Does not block chat - runs entirely in the background.
 */
export function scheduleCharacterSheetGeneration(
    avatarId: string,
    partnerId: string,
    lockedAppearance?: string,
    customAvatarUrl?: string | null
): void {
    // Fire and forget - runs in background
    setImmediate(async () => {
        try {
            const { generateCharacterSheet } = await import('@/actions/character-sheet');
            const result = await generateCharacterSheet({
                avatarId,
                partnerId,
                lockedAppearance,
                customAvatarUrl,
            });
            
            if (result.success) {
                console.log(`[Background] Character sheet generated for ${partnerId}`);
            } else {
                console.warn(`[Background] Character sheet failed for ${partnerId}: ${result.error}`);
            }
        } catch (err: any) {
            console.error('[Background] Character sheet generation error:', err.message);
        }
    });
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  EXPORTS                                                                  ██
// ═══════════════════════════════════════════════════════════════════════════════

export default {
    PROVIDER_TIMEOUT_MS,
    DEFAULT_INFERENCE_STEPS,
    PROVIDER_STEPS,
    toCdnUrl,
    logProviderLatency,
    getProviderAverageLatency,
    getLatencyStats,
    withProviderTimeout,
    prepareImageRequestParallel,
    createPlaceholderMessage,
    updateMessageWithImage,
    scheduleCharacterSheetGeneration,
};
