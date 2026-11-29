import type { ImageResponse } from '@/actions/chat';

export interface CompanionImageContext {
    avatar_gender?: string;
    avatarGender?: string;
    gender?: string;
    avatarId?: string;
    avatar_id?: string;
    customAvatarUrl?: string;
    custom_avatar_url?: string;
    physical_description?: string;
    phase_id?: number;
    adminOverride?: boolean;
    portrait?: any;
    isUserGeneratedScene?: boolean;
    userMessage?: string;
    companionMessage?: string;
    user_gender?: string;
    userGender?: string;
    partner_name?: string;
    [key: string]: any;
}

export type { ImageResponse };

/**
 * Client helper to generate companion & couple images safely.
 * Primary path uses the dedicated REST route /api/chat/image, which is immune
 * to Next.js Server Action hash mismatches and hot-reload/deployment build skews.
 */
export async function generateCompanionImageClient(
    promptOrPayload: string | { messageId: string; prompt?: string },
    context: CompanionImageContext = {}
): Promise<ImageResponse> {
    const isPayloadObj = typeof promptOrPayload === 'object' && promptOrPayload !== null;
    const messageId = isPayloadObj ? promptOrPayload.messageId : undefined;
    const prompt = isPayloadObj ? (promptOrPayload.prompt || '') : promptOrPayload;

    // 1. Primary path: Dedicated REST endpoint
    try {
        const body = messageId ? { messageId } : { prompt, context };
        const res = await fetch('/api/chat/image', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify(body),
        });

        if (res.ok) {
            const data: ImageResponse = await res.json();
            return data;
        }

        const errJson = await res.json().catch(() => null);
        if (errJson && typeof errJson.error === 'string') {
            return {
                success: false,
                error: errJson.error,
                isNsfw: errJson.isNsfw,
                engine: errJson.engine,
            };
        }
    } catch (apiErr) {
        console.warn('[generateCompanionImageClient] REST API route encounter error, attempting Server Action fallback:', apiErr);
    }

    // 2. Secondary fallback: Direct Server Action invocation
    try {
        const { generateCompanionImage } = await import('@/actions/chat');
        const actionRes = await generateCompanionImage(prompt, context as any);
        return actionRes;
    } catch (actionErr: any) {
        const msg = actionErr?.message || String(actionErr);
        console.error('[generateCompanionImageClient] Server Action fallback failed:', msg);
        if (msg.includes('Server Action') || msg.includes('was not found') || msg.includes('failed-to-find-server-action')) {
            return {
                success: false,
                error: "Image generation temporarily synchronizing. Please refresh the page to reconnect."
            };
        }
        return {
            success: false,
            error: msg || "Failed to generate image."
        };
    }
}

/**
 * Client helper to generate partner video animations safely.
 */
export async function generatePartnerVideoClient(
    imageUrl?: string | null,
    prompt?: string,
    options: any = {}
): Promise<{ success: boolean; url?: string; error?: string }> {
    // 1. Primary path: Dedicated REST endpoint
    try {
        const res = await fetch('/api/chat/video', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({ imageUrl, prompt, options }),
        });

        if (res.ok) {
            return await res.json();
        }

        const errJson = await res.json().catch(() => null);
        if (errJson && typeof errJson.error === 'string') {
            return { success: false, error: errJson.error };
        }
    } catch (apiErr) {
        console.warn('[generatePartnerVideoClient] REST API route error, trying Server Action fallback:', apiErr);
    }

    // 2. Secondary fallback: Server Action
    try {
        const { generatePartnerVideo } = await import('@/actions/chat');
        return await generatePartnerVideo(imageUrl, prompt, options);
    } catch (actionErr: any) {
        const msg = actionErr?.message || String(actionErr);
        console.error('[generatePartnerVideoClient] Server Action fallback failed:', msg);
        if (msg.includes('Server Action') || msg.includes('was not found') || msg.includes('failed-to-find-server-action')) {
            return {
                success: false,
                error: "Video animation temporarily synchronizing. Please refresh the page to reconnect."
            };
        }
        return {
            success: false,
            error: msg || "Failed to generate video."
        };
    }
}
