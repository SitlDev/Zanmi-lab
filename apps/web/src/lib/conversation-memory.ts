/**
 * Server-side conversation memory (layer 2 of the long-term memory plan).
 *
 * Before: the browser revised one "micro" summary every 5 reply bubbles from its last 10 messages, and the
 * 200-message chapter lock never fired reliably (its counter was set once at page load). Nothing ran during
 * voice calls or when the tab was closed, and the chat never read the result.
 *
 * Now, after each companion reply is saved:
 *  - messages that have left the verbatim window (the newest KEEP_RECENT) are folded into the running summary
 *    in batches of at least MIN_BATCH, at most MAX_BATCH per run, oldest first, so nothing is skipped;
 *  - every CHAPTER_SIZE summarized messages, the running summary is locked as a chapter ("macro") and the
 *    relationship arc ("meta") is rewritten from all chapters;
 *  - each turn the chat loads arc + last chapter + running summary from the database (loadConversationMemory),
 *    so it is never stale.
 *
 * Summaries use the normal-chat model (DeepSeek V3.2) first; the uncensored chain stays as the fallback.
 */
import { sql as defaultSql } from './db';
import { completeWithChatChain } from './chat-completion';

export { KEEP_RECENT, MIN_BATCH, MAX_BATCH, CHAPTER_SIZE, planSummaryBatch, shouldLockChapter, composeConversationMemory } from './conversation-memory-plan';
import { planSummaryBatch, shouldLockChapter, composeConversationMemory, KEEP_RECENT } from './conversation-memory-plan';

type SqlLike = typeof defaultSql;

async function summarize(system: string, user: string, maxTokens: number): Promise<string | null> {
    const result = await completeWithChatChain({
        system,
        user,
        surface: 'Memory AI',
        temperature: 0.4,
        maxTokens,
        preferNormalModel: true,
        accept: (c) => c.trim().length > 40,
    });
    return result?.content?.trim() || null;
}

/** Arc + last chapter + running summary for one companion, for the chat prompt. Never throws. */
export async function loadConversationMemory(userId: string, partnerId: string, db: SqlLike = defaultSql): Promise<string> {
    try {
        const rows = await db`
            SELECT type, content, batch_index FROM conversation_contexts
            WHERE user_id = ${userId} AND partner_id = ${partnerId} AND type IN ('meta', 'macro', 'micro')
            ORDER BY updated_at DESC
        ` as any[];
        const meta = rows.find(r => r.type === 'meta')?.content || null;
        const lastChapter = rows.filter(r => r.type === 'macro').sort((a, b) => (b.batch_index ?? 0) - (a.batch_index ?? 0))[0]?.content || null;
        const running = rows.find(r => r.type === 'micro')?.content || null;
        return composeConversationMemory({ meta, lastChapter, running });
    } catch (e: any) {
        console.warn('[Memory] Could not load conversation memory:', e?.message);
        return '';
    }
}

const running = new Set<string>();

/**
 * Fold messages that left the verbatim window into the running summary; lock a chapter when full.
 * Safe to call after every saved reply: it returns quickly when there is nothing to do, and one run per
 * companion at a time.
 */
export async function updateConversationMemory(
    userId: string,
    partnerId: string,
    names: { partnerName?: string; userName?: string } = {},
    db: SqlLike = defaultSql,
): Promise<{ summarized: number; lockedChapter: boolean } | null> {
    if (running.has(partnerId)) return null;
    running.add(partnerId);
    try {
        const { partnerName, userName } = await resolveNames(userId, partnerId, names, db);

        const [countRow] = await db`SELECT COUNT(*)::int AS c FROM messages WHERE user_id = ${userId} AND partner_id = ${partnerId}` as any[];
        const total = Number(countRow?.c || 0);
        const ctxRows = await db`
            SELECT id, type, content, message_count, batch_index FROM conversation_contexts
            WHERE user_id = ${userId} AND partner_id = ${partnerId} AND type IN ('macro', 'micro')
        ` as any[];
        const chaptersCovered = ctxRows.filter(r => r.type === 'macro').reduce((s, r) => s + Number(r.message_count || 0), 0);
        const micro = ctxRows.filter(r => r.type === 'micro').sort((a, b) => Number(b.message_count || 0) - Number(a.message_count || 0))[0] || null;
        // The old browser-side writer added 10 per run over overlapping windows, so a running summary it left can
        // claim more messages than exist. Clamp its coverage to what has left the verbatim window, or new messages
        // would never be summarized for that companion.
        const coverable = Math.max(0, total - KEEP_RECENT);
        let microCount = Number(micro?.message_count || 0);
        if (chaptersCovered + microCount > coverable) microCount = Math.max(0, coverable - chaptersCovered);
        const summarized = chaptersCovered + microCount;

        const plan = planSummaryBatch(total, summarized);
        if (!plan) return { summarized: 0, lockedChapter: false };

        const batch = await db`
            SELECT role, content FROM messages
            WHERE user_id = ${userId} AND partner_id = ${partnerId}
            ORDER BY created_at ASC, id ASC
            OFFSET ${plan.from} LIMIT ${plan.to - plan.from}
        ` as any[];
        if (!batch.length) return { summarized: 0, lockedChapter: false };

        const transcript = batch
            .map(m => `${m.role === 'user' ? userName : partnerName}: ${String(m.content || '').replace(/\[[^\]]*\]/g, '[photo]').replace(/\s+/g, ' ').trim().slice(0, 600)}`)
            .join('\n');
        const previous = micro?.content || 'None yet: this is the start of this chapter.';
        const system = `You keep the long-term memory of ${partnerName}, an AI companion, about their relationship with ${userName}.
Revise the running summary so it includes the new messages. Keep every concrete detail that matters later:
names of people and pets, places, dates, plans and promises, preferences, jokes and pet names, feelings shared,
things ${partnerName} said about their own life and work, and how things were left.
Rules: third person; concrete, never vague; keep earlier details unless the new messages correct them;
write plain sentences grouped by topic; at most 700 words.`;
        const summary = await summarize(system, `RUNNING SUMMARY SO FAR:\n${previous}\n\nNEW MESSAGES (oldest first):\n${transcript}\n\nREVISED RUNNING SUMMARY:`, 1400);
        if (!summary) return null;

        const newCount = microCount + batch.length;
        if (micro?.id) {
            await db`UPDATE conversation_contexts SET content = ${summary}, message_count = ${newCount}, updated_at = now() WHERE id = ${micro.id}`;
            // Older duplicate running summaries from the browser-side writer would double-count coverage.
            await db`DELETE FROM conversation_contexts WHERE user_id = ${userId} AND partner_id = ${partnerId} AND type = 'micro' AND id <> ${micro.id}`;
        } else {
            await db`
                INSERT INTO conversation_contexts (user_id, partner_id, type, content, message_count, batch_index)
                VALUES (${userId}, ${partnerId}, 'micro', ${summary}, ${newCount}, 0)
            `;
        }

        let lockedChapter = false;
        if (shouldLockChapter(newCount)) {
            lockedChapter = await lockChapter(userId, partnerId, summary, newCount, { partnerName, userName }, db);
        }
        console.log(`[Memory] Summarized ${batch.length} messages (${plan.from}-${plan.to} of ${total})${lockedChapter ? ', locked a chapter' : ''}`);
        return { summarized: batch.length, lockedChapter };
    } catch (e: any) {
        console.warn('[Memory] Conversation memory update failed:', e?.message);
        return null;
    } finally {
        running.delete(partnerId);
    }
}

async function lockChapter(
    userId: string,
    partnerId: string,
    chapterText: string,
    chapterCount: number,
    names: { partnerName: string; userName: string },
    db: SqlLike,
): Promise<boolean> {
    const [last] = await db`
        SELECT COALESCE(MAX(batch_index), -1)::int AS b FROM conversation_contexts
        WHERE user_id = ${userId} AND partner_id = ${partnerId} AND type = 'macro'
    ` as any[];
    const nextIndex = Number(last?.b ?? -1) + 1;
    await db`
        INSERT INTO conversation_contexts (user_id, partner_id, type, content, message_count, batch_index)
        VALUES (${userId}, ${partnerId}, 'macro', ${chapterText}, ${chapterCount}, ${nextIndex})
    `;
    await db`DELETE FROM conversation_contexts WHERE user_id = ${userId} AND partner_id = ${partnerId} AND type = 'micro'`;

    const chapters = await db`
        SELECT content, message_count, batch_index FROM conversation_contexts
        WHERE user_id = ${userId} AND partner_id = ${partnerId} AND type = 'macro'
        ORDER BY batch_index ASC
    ` as any[];
    const combined = chapters.map((c, i) => `[Chapter ${i + 1}, ${c.message_count} messages]\n${c.content}`).join('\n\n---\n\n');
    const arc = await summarize(
        `You write the relationship arc for ${names.partnerName}, an AI companion, and ${names.userName}.
Merge the chapters into one chronicle of how the relationship has gone. Keep every lasting fact (people, places,
dates, plans, preferences, boundaries) and the emotional turning points. Third person, at most 900 words.`,
        `CHAPTERS (oldest first):\n\n${combined}\n\nRELATIONSHIP ARC:`,
        1800,
    );
    if (arc) {
        const total = chapters.reduce((s, c) => s + Number(c.message_count || 0), 0);
        const existing = await db`SELECT id FROM conversation_contexts WHERE user_id = ${userId} AND partner_id = ${partnerId} AND type = 'meta' LIMIT 1` as any[];
        if (existing[0]?.id) {
            await db`UPDATE conversation_contexts SET content = ${arc}, message_count = ${total}, batch_index = ${nextIndex}, updated_at = now() WHERE id = ${existing[0].id}`;
        } else {
            await db`
                INSERT INTO conversation_contexts (user_id, partner_id, type, content, message_count, batch_index)
                VALUES (${userId}, ${partnerId}, 'meta', ${arc}, ${total}, ${nextIndex})
            `;
        }
    }
    return true;
}

const pendingUpdates = new Map<string, ReturnType<typeof setTimeout>>();
/** Wait this long after the last saved bubble, so a reply sent as several bubbles triggers one run. */
export const MEMORY_UPDATE_DEBOUNCE_MS = 6000;

/**
 * Fire-and-forget hook for the places that save a companion reply: updates the conversation summary, then the fact
 * store (lib/memory-facts). Debounced per companion.
 */
export function scheduleConversationMemoryUpdate(userId: string, partnerId: string, names?: { partnerName?: string; userName?: string }): void {
    const key = `${userId}:${partnerId}`;
    const existing = pendingUpdates.get(key);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
        pendingUpdates.delete(key);
        (async () => {
            const resolved = await resolveNames(userId, partnerId, names);
            await updateConversationMemory(userId, partnerId, resolved);
            const { extractAndStoreFacts } = await import('./memory-facts');
            await extractAndStoreFacts(userId, partnerId, resolved);
        })().catch((e) => console.warn('[Memory] Scheduled update failed:', e?.message));
    }, MEMORY_UPDATE_DEBOUNCE_MS);
    (timer as any).unref?.();
    pendingUpdates.set(key, timer);
}

async function resolveNames(userId: string, partnerId: string, names: { partnerName?: string; userName?: string } = {}, db: SqlLike = defaultSql) {
    let partnerName = names.partnerName || '';
    let userName = names.userName || '';
    if (!partnerName || !userName) {
        const [p] = await db`SELECT name FROM partners WHERE id = ${partnerId} LIMIT 1` as any[];
        const [u] = await db`SELECT name FROM users WHERE id = ${userId} LIMIT 1` as any[];
        partnerName = partnerName || p?.name || 'the companion';
        userName = userName || u?.name || 'the user';
    }
    return { partnerName, userName };
}
