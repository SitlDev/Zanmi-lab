"use server";

import { sql } from '@/lib/db';
import { companionScope, resolveCompanionIdForWrite } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';

/**
 * Memory Journal — what the active companion knows about the user (the `discovery` table),
 * shown as editable entries. Keyword memories (lorebook) are edited through useLoreStore.
 */

export interface JournalFact {
    id: string;
    topic: string;
    detail: string;
    pinned: boolean;
    createdAt: string;
}

const TOPIC_MAX = 120;
const DETAIL_MAX = 1000;
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export async function listJournalFacts(): Promise<{ success: boolean; facts: JournalFact[] }> {
    const user = await getAuthUser();
    if (!user) return { success: false, facts: [] };
    try {
        const rows = await sql`
            SELECT id, question, answer, metadata, created_at FROM discovery
            WHERE user_id = ${user.id} AND ${companionScope(user.id)}
            ORDER BY (metadata->>'pinned')::boolean IS TRUE DESC, created_at DESC
            LIMIT 300`;
        return {
            success: true,
            facts: rows.map((r: any) => ({
                id: String(r.id),
                topic: r.question || '',
                detail: r.answer || '',
                pinned: r.metadata?.pinned === true,
                createdAt: r.created_at ? new Date(r.created_at).toISOString() : '',
            })),
        };
    } catch (err: any) {
        console.warn('[journal] list failed:', err?.code ?? err?.message);
        return { success: false, facts: [] };
    }
}

export async function addJournalFact(input: { topic: string; detail: string }) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Not signed in' };
    const topic = clean(input.topic, TOPIC_MAX) || 'Something to remember';
    const detail = clean(input.detail, DETAIL_MAX);
    if (!detail) return { success: false, error: 'Write the memory first.' };
    try {
        const rows = await sql`
            INSERT INTO discovery (user_id, question, answer, metadata, partner_id)
            VALUES (${user.id}, ${topic}, ${detail}, ${sql.json({ source: 'memory_journal', pinned: true })}, ${await resolveCompanionIdForWrite(user.id)})
            RETURNING id, created_at`;
        return { success: true, fact: { id: String(rows[0].id), topic, detail, pinned: true, createdAt: new Date(rows[0].created_at).toISOString() } };
    } catch {
        return { success: false, error: 'Could not save. Try again.' };
    }
}

export async function updateJournalFact(id: string, input: { topic?: string; detail?: string; pinned?: boolean }) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Not signed in' };
    const topic = input.topic === undefined ? null : clean(input.topic, TOPIC_MAX);
    const detail = input.detail === undefined ? null : clean(input.detail, DETAIL_MAX);
    if (detail === '') return { success: false, error: 'A memory can’t be empty. Delete it instead.' };
    try {
        const rows = await sql`
            UPDATE discovery SET
                question = COALESCE(${topic || null}, question),
                answer   = COALESCE(${detail}, answer),
                metadata = CASE WHEN ${input.pinned === undefined} THEN metadata
                                ELSE COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('pinned', ${input.pinned === true}, 'edited_by_user', true) END
            WHERE id = ${id} AND user_id = ${user.id}
            RETURNING id`;
        return rows.length ? { success: true } : { success: false, error: 'Memory not found' };
    } catch {
        return { success: false, error: 'Could not save. Try again.' };
    }
}

export async function deleteJournalFact(id: string) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Not signed in' };
    try {
        await sql`DELETE FROM discovery WHERE id = ${id} AND user_id = ${user.id}`;
        return { success: true };
    } catch {
        return { success: false, error: 'Could not delete. Try again.' };
    }
}
