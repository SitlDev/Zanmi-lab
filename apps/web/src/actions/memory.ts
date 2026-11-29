"use server";

import { sql } from '@/lib/db';
import { companionScope, activePartnerIdSql } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';
import { completeWithChatChain } from '@/lib/chat-completion';

const MICRO_UPDATE_EVERY = 5;   // revise micro context every N messages
const MACRO_LOCK_AT = 200;      // lock a macro capsule every N messages

// ── AI Summarization ──────────────────────────────────────────────────────────
// Same provider chain as companion chat: OpenRouter (Dolphin → UnslopNemo) → ModelsLab → Novita → Gemini → Cohere.
async function callSummaryAI(systemPrompt: string, userContent: string): Promise<string | null> {
    const result = await completeWithChatChain({
        system: systemPrompt,
        user: userContent,
        surface: 'Memory AI',
        temperature: 0.7,
        maxTokens: 1500,
        accept: (content) => content.length > 20,
    });
    if (!result) {
        console.error('[Memory AI] No provider in the chat chain returned a summary');
        return null;
    }
    console.log(`[Memory AI] Success with ${result.provider} ${result.model} (${result.content.length} chars)`);
    return result.content;
}

// ── updateMicroContext ────────────────────────────────────────────────────────
// Called every 5 messages. Revises the single running "micro" summary.
export async function updateMicroContext(
    recentMessages: { role: string; content: string }[],
    partnerName: string,
    userName: string
) {
    const user = await getAuthUser();
    if (!user) return { success: false };

    try {
        const partners = await sql`SELECT id FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;
        if (partners.length === 0) return { success: false };
        const partner = partners[0];

        // Fetch current micro to revise it
        const existingRows = await sql`
            SELECT id, content, message_count FROM conversation_contexts
            WHERE user_id = ${user.id} AND ${companionScope(user.id)} AND type = 'micro'
            ORDER BY updated_at DESC LIMIT 1
        `;
        const existing = existingRows[0] || null;

        const previousSummary = existing?.content || 'None — this is the beginning of the relationship.';
        const messageCount = (existing?.message_count || 0) + recentMessages.length;

        const conversation = recentMessages
            .map(m => `${m.role === 'user' ? userName : partnerName}: ${m.content}`)
            .join('\n');

        const systemPrompt = `You are a memory crystallization system for an AI companion named ${partnerName}.
Your job is to maintain a precise, emotionally-aware relationship summary for use as long-term memory.

Focus on:
- Emotional breakthroughs and vulnerable moments
- Inside references, running jokes, pet names
- Confessions, desires, fears shared by the user
- Tensions, disagreements, resolutions
- Relationship milestones and turning points
- User's personal life details (work, family, routines)

Rules:
- Write in third person (e.g. "The user told ${partnerName}...")
- Be specific and concrete — avoid vague statements
- Preserve ALL previously captured details, only expand and refine
- Maximum 600 words`;

        const userContent = `PREVIOUS SUMMARY:\n${previousSummary}\n\nNEW MESSAGES TO INTEGRATE:\n${conversation}\n\nREVISED SUMMARY:`;

        const newSummary = await callSummaryAI(systemPrompt, userContent);
        if (!newSummary) return { success: false, error: 'AI summarization failed' };

        if (existing?.id) {
            await sql`
                UPDATE conversation_contexts
                SET content = ${newSummary}, message_count = ${messageCount}, updated_at = now()
                WHERE id = ${existing.id}
            `;
        } else {
            await sql`
                INSERT INTO conversation_contexts (user_id, partner_id, type, content, message_count, batch_index)
                VALUES (${user.id}, ${partner.id}, 'micro', ${newSummary}, ${messageCount}, 0)
            `;
        }

        return { success: true, summary: newSummary };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}

// ── lockMacroAndUpdateMeta ────────────────────────────────────────────────────
// Called at every 200-message boundary.
// 1. Promotes the current micro to a permanent macro capsule.
// 2. Merges all macros into the single meta record.
// 3. Resets micro for the next batch.
export async function lockMacroAndUpdateMeta(partnerName: string, userName: string) {
    const user = await getAuthUser();
    if (!user) return { success: false };

    try {
        const partners = await sql`SELECT id FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;
        if (partners.length === 0) return { success: false };
        const partner = partners[0];

        // 1. Get the current micro
        const microRows = await sql`
            SELECT * FROM conversation_contexts
            WHERE user_id = ${user.id} AND ${companionScope(user.id)} AND type = 'micro'
            ORDER BY updated_at DESC LIMIT 1
        `;
        const micro = microRows[0] || null;

        if (!micro) return { success: false, error: 'No micro context to promote' };

        // 2. Get the next batch index
        const lastMacroRows = await sql`
            SELECT batch_index FROM conversation_contexts
            WHERE user_id = ${user.id} AND ${companionScope(user.id)} AND type = 'macro'
            ORDER BY batch_index DESC LIMIT 1
        `;
        const lastMacro = lastMacroRows[0] || null;

        const nextBatchIndex = (lastMacro?.batch_index ?? -1) + 1;

        // 3. Lock micro as a new permanent macro
        await sql`
            INSERT INTO conversation_contexts (user_id, partner_id, type, content, message_count, batch_index)
            VALUES (${user.id}, ${partner.id}, 'macro', ${micro.content}, ${micro.message_count}, ${nextBatchIndex})
        `;

        // 4. Fetch ALL macros to synthesize into meta
        const allMacros = await sql`
            SELECT content, batch_index, message_count FROM conversation_contexts
            WHERE user_id = ${user.id} AND ${companionScope(user.id)} AND type = 'macro'
            ORDER BY batch_index ASC
        `;

        if (allMacros && allMacros.length > 0) {
            const combinedMacros = allMacros
                .map((m, i) => `[Batch ${i + 1} — ${m.message_count} messages]\n${m.content}`)
                .join('\n\n---\n\n');

            const systemPrompt = `You are synthesizing a complete relationship history for an AI companion named ${partnerName}.
Merge all the following memory capsules into ONE comprehensive, emotionally-rich relationship chronicle.

Rules:
- Preserve ALL specific details from every batch — nothing is discarded
- Show the emotional arc and how the relationship has evolved over time
- Use third person (e.g. "The user..." / "${partnerName}...")
- Keep the most emotionally significant and character-defining details prominent
- Maximum 1200 words`;

            const metaSummary = await callSummaryAI(
                systemPrompt,
                `MEMORY CAPSULES TO SYNTHESIZE:\n\n${combinedMacros}\n\nCOMPREHENSIVE RELATIONSHIP CHRONICLE:`
            );

            if (metaSummary) {
                // Upsert the single meta record
                const existingMetaRows = await sql`
                    SELECT id FROM conversation_contexts
                    WHERE user_id = ${user.id} AND ${companionScope(user.id)} AND type = 'meta'
                    LIMIT 1
                `;
                const existingMeta = existingMetaRows[0] || null;

                const totalMsgCount = allMacros.reduce((s: number, m: any) => s + m.message_count, 0);

                if (existingMeta?.id) {
                    await sql`
                        UPDATE conversation_contexts
                        SET content = ${metaSummary}, message_count = ${totalMsgCount}, batch_index = ${nextBatchIndex}, updated_at = now()
                        WHERE id = ${existingMeta.id}
                    `;
                } else {
                    await sql`
                        INSERT INTO conversation_contexts (user_id, partner_id, type, content, message_count, batch_index)
                        VALUES (${user.id}, ${partner.id}, 'meta', ${metaSummary}, ${totalMsgCount}, ${nextBatchIndex})
                    `;
                }
            }
        }

        // 5. Reset micro for the next batch
        await sql`DELETE FROM conversation_contexts WHERE id = ${micro.id}`;

        return { success: true };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}

// ── loadMemoryContext ─────────────────────────────────────────────────────────
// Called on chat load. Returns the full memory primer for the AI.
export async function loadMemoryContext(): Promise<{
    meta: string | null;
    micro: string | null;
    totalMessagesCovered: number;
}> {
    const user = await getAuthUser();
    if (!user) return { meta: null, micro: null, totalMessagesCovered: 0 };

    try {
        const [metaRows, microRows] = await Promise.all([
            sql`
                SELECT content, message_count FROM conversation_contexts
                WHERE user_id = ${user.id} AND ${companionScope(user.id)} AND type = 'meta'
                ORDER BY updated_at DESC LIMIT 1
            `,
            sql`
                SELECT content, message_count FROM conversation_contexts
                WHERE user_id = ${user.id} AND ${companionScope(user.id)} AND type = 'micro'
                ORDER BY updated_at DESC LIMIT 1
            `,
        ]);

        const meta = metaRows[0] || null;
        const micro = microRows[0] || null;

        return {
            meta: meta?.content || null,
            micro: micro?.content || null,
            totalMessagesCovered: (meta?.message_count || 0) + (micro?.message_count || 0),
        };
    } catch (err) {
        return { meta: null, micro: null, totalMessagesCovered: 0 };
    }
}

