'use server';

import { getAuthUser } from '@/lib/session';
import { sql } from '@/lib/db';
import { resolveCompanionIdForWrite, companionScope } from '@/lib/active-companion';
import { revalidatePath } from 'next/cache';

/**
 * Directly update the text content of the active micro context.
 * Used for the Transparent Memory Editing (Mind Map) feature.
 */
export async function updateMicroMemoryContent(content: string) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Unauthorized' };

    try {
        // Find the active micro context
        const rows = await sql`
            SELECT id FROM conversation_contexts
            WHERE user_id = ${user.id} AND ${companionScope(user.id)} AND type = 'micro'
            ORDER BY updated_at DESC LIMIT 1
        `;

        if (rows.length > 0) {
            await sql`
                UPDATE conversation_contexts
                SET content = ${content}, updated_at = NOW()
                WHERE id = ${rows[0].id}
            `;
        } else {
            // Create one if it doesn't exist
            await sql`
                INSERT INTO conversation_contexts (user_id, partner_id, type, content, message_count, batch_index)
                VALUES (${user.id}, ${await resolveCompanionIdForWrite(user.id)}, 'micro', ${content}, 0, 0)
            `;
        }
        
        revalidatePath('/app/chat');
        return { success: true };
    } catch (err: any) {
        console.error('Failed to update memory:', err);
        return { success: false, error: err.message };
    }
}
