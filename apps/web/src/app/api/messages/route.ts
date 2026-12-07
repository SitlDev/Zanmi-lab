import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { companionScope, activePartnerIdSql } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

// ─── POST /api/messages ───────────────────────────────────────────────────────
// Saves a chat message to DB (REST API fallback for Server Actions)
export async function POST(req: Request) {
    try {
        const user = await getAuthUser();
        if (!user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const { role, content, metadata, cost_cents } = await req.json();
        if (!role || !content) {
            return NextResponse.json({ success: false, error: 'Missing role or content' }, { status: 400 });
        }

        const partners = await sql`SELECT id FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;
        if (partners.length === 0) {
            return NextResponse.json({ success: false, error: 'No partner found' }, { status: 404 });
        }
        const partner = partners[0];

        const result = await sql`
            INSERT INTO messages (user_id, partner_id, role, content, metadata, cost_cents)
            VALUES (${user.id}, ${partner.id}, ${role}, ${content}, ${metadata ? JSON.stringify(metadata) : null}, ${cost_cents || 0})
            RETURNING id
        `;

        if (role === 'assistant') {
            const { scheduleConversationMemoryUpdate } = await import('@/lib/conversation-memory');
            scheduleConversationMemoryUpdate(user.id, partner.id);
        }

        return NextResponse.json({
            success: true,
            id: result[0]?.id,
        });
    } catch (err: any) {
        console.error('[API Messages POST] Error saving message:', err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}

// ─── GET /api/messages ────────────────────────────────────────────────────────
// Fetches chat history for the authenticated user
export async function GET(req: Request) {
    try {
        const user = await getAuthUser();
        if (!user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const limit = 50;
        const messages = await sql`
            SELECT id, role, content, metadata, created_at
            FROM messages
            WHERE user_id = ${user.id} AND ${companionScope(user.id)}
            ORDER BY created_at DESC
            LIMIT ${limit}
        `;

        const totalRes = await sql`
            SELECT COUNT(id) as total FROM messages WHERE user_id = ${user.id} AND ${companionScope(user.id)} AND role = 'user'
        `;
        const totalMessages = parseInt(totalRes[0]?.total || '0', 10);

        const { normalizeMessageMetadata } = await import('@/lib/utils/metadata');
        return NextResponse.json({
            success: true,
            messages: messages.reverse().map((m: any) => ({
                id: m.id,
                role: m.role,
                content: m.content,
                metadata: normalizeMessageMetadata(m.metadata),
                createdAt: m.created_at,
            })),
            total_messages: totalMessages,
        });
    } catch (err: any) {
        console.error('[API Messages GET] Error fetching history:', err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
