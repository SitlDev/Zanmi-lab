import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/session';
import { isAdminEmail } from '@/lib/admins';
import { sql } from '@/lib/db';
import { companionScope, activePartnerIdForColumn } from '@/lib/active-companion';
import { generateCompanionImage } from '@/actions/chat';
import { updateChatMessageMetadata } from '@/actions/relationship';
import { imageDedupeKey, imageRequestDeduper } from '@/lib/image-request-dedupe';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(req: Request) {
    try {
        const user = await getAuthUser();
        if (!user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        let body: any = {};
        try {
            body = await req.json();
        } catch {
            return NextResponse.json({ success: false, error: 'Invalid JSON request body' }, { status: 400 });
        }

        const { messageId, prompt: clientPrompt } = body;
        const isAdmin = isAdminEmail(user.email) || Boolean((user as any).is_admin);

        // Per-user rate limit check (max 5 requests per minute)
        try {
            // mc:user-wide: per-account photo rate limit
            const recentRows = await sql`
                SELECT COUNT(id) as count 
                FROM media 
                WHERE user_id = ${user.id} AND created_at > NOW() - INTERVAL '1 minute'
            `;
            const recentCount = parseInt(recentRows[0]?.count || '0', 10);
            if (recentCount >= 5 && !isAdmin) {
                return NextResponse.json(
                    { success: false, error: 'Rate limit reached. Please wait a moment before requesting another photo.' },
                    { status: 429 }
                );
            }
        } catch (rateErr) {
            console.warn('[API /api/chat/image] Rate limit check skipped due to error:', rateErr);
        }

        // If messageId is provided, enforce server-authoritative lookup
        if (messageId) {
            const rows = await sql`
                SELECT 
                    m.id, m.content, m.metadata, m.role, m.user_id, m.created_at,
                    p.id as partner_id, p.name as partner_name, p.avatar_id, p.avatar_gender, 
                    p.age as partner_age, p.custom_avatar_url, p.physical_description,
                    rs.phase_id
                FROM messages m
                LEFT JOIN partners p ON p.id = COALESCE(m.partner_id, ${activePartnerIdForColumn('m.user_id')})
                LEFT JOIN relationship_state rs ON rs.user_id = m.user_id AND (rs.partner_id IS NULL OR rs.partner_id = p.id)
                WHERE m.id = ${messageId} AND m.user_id = ${user.id}
                LIMIT 1
            `;

            if (rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Message not found or unauthorized' }, { status: 404 });
            }

            const messageRow = rows[0];

            // Idempotency: Return existing image if already generated
            const currentMeta = messageRow.metadata || {};
            if (currentMeta.imageUrl) {
                return NextResponse.json({
                    success: true,
                    url: currentMeta.imageUrl,
                    isNsfw: currentMeta.isNsfw,
                    engine: currentMeta.engine,
                }, { status: 200 });
            }

            // Extract [IMAGE: ...] tag server-side from message content or metadata
            const content = messageRow.content || '';
            const imageMatch = content.match(/\[\s*IMAGE\s*[:\s]\s*([\s\S]*?)(?:\]|$)/i);
            const extractedPrompt = imageMatch ? imageMatch[1].trim() : (currentMeta.imagePrompt || null);

            if (!extractedPrompt) {
                return NextResponse.json({ success: false, error: 'No image tag found in companion message' }, { status: 400 });
            }

            // Load preceding user message for dialogue context (use created_at, not UUID ordering)
            let previousUserMessage = '';
            const messageCreatedAt = messageRow.created_at;
            try {
                const userMsgRows = await sql`
                    SELECT content FROM messages 
                    WHERE user_id = ${user.id} AND ${companionScope(user.id)} AND role = 'user' AND created_at < ${messageCreatedAt}
                    ORDER BY created_at DESC LIMIT 1
                `;
                if (userMsgRows.length > 0) {
                    previousUserMessage = userMsgRows[0].content || '';
                }
            } catch {
                // Non-fatal
            }

            // Server-authoritative context — ignore any client-sent prompt or context
            const serverContext = {
                avatar_gender: messageRow.avatar_gender,
                avatarId: messageRow.avatar_id,
                customAvatarUrl: messageRow.custom_avatar_url,
                physical_description: messageRow.physical_description,
                phase_id: messageRow.phase_id ?? 1,
                partner_name: messageRow.partner_name,
                userMessage: previousUserMessage,
                companionMessage: content,
                authUserOverride: user,
            };

            // Same photo already running (or just finished) for this user: reuse it instead of
            // starting a second full generation (lib/image-request-dedupe).
            const { promise, joined } = imageRequestDeduper.run(
                // Per message: she often repeats the same tag text for a new request, which must make a new photo.
                imageDedupeKey(user.id, `${messageId}::${extractedPrompt}`),
                () => generateCompanionImage(extractedPrompt, serverContext),
            );
            if (joined) {
                console.log('[API /api/chat/image] Duplicate request for a photo already in progress or just delivered; reusing it');
            }
            const result = await promise;

            if (result.success && result.url) {
                await updateChatMessageMetadata(messageId, {
                    imageUrl: result.url,
                    imagePrompt: extractedPrompt,
                    imageDescription: result.imageDescription,
                    isNsfw: result.isNsfw,
                    engine: result.engine,
                    isGeneratingImage: false,
                });
            } else if (!result.success) {
                await updateChatMessageMetadata(messageId, {
                    imageError: result.error || 'Failed to generate image',
                    isGeneratingImage: false,
                });
            }

            return NextResponse.json(result, { status: 200 });
        }

        // If no messageId, only admins are permitted to send direct prompts (e.g. testing)
        if (!isAdmin) {
            return NextResponse.json({ success: false, error: 'messageId is required' }, { status: 400 });
        }

        if (!clientPrompt || typeof clientPrompt !== 'string') {
            return NextResponse.json({ success: false, error: 'Missing prompt for admin test' }, { status: 400 });
        }

        const result = await generateCompanionImage(clientPrompt, {
            authUserOverride: user,
        });

        return NextResponse.json(result, { status: 200 });
    } catch (err: any) {
        const errorMsg = err?.message || String(err);
        console.error('[API /api/chat/image] Error:', errorMsg);

        const isAuthError = errorMsg.toLowerCase().includes('unauthorized');
        return NextResponse.json(
            {
                success: false,
                error: isAuthError ? 'Unauthorized' : errorMsg,
            },
            { status: isAuthError ? 401 : 500 }
        );
    }
}
