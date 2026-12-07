/**
 * Long-term fact store (layer 3 of the memory plan).
 *
 * After each companion reply, an extractor reads the latest exchange plus the facts already known and returns add,
 * update, retire or seen operations, so facts don't pile up as duplicates and a newer fact replaces an older one.
 * Each turn the chat gets the core facts (shared name, job and city; people; boundaries; the most important) plus the
 * facts most relevant to what was just said, ranked by embedding similarity × importance × recency.
 *
 * Scope (Ari, Dec 7): name, job and city are shared by all of a user's companions; everything else belongs to one
 * companion. Free users keep at most free_max_memories facts per companion (admin setting, default 20).
 *
 * Embeddings: OpenAI text-embedding-3-small, then Gemini gemini-embedding-001 if OpenAI is unavailable. Vectors are
 * stored as real[] with the model name, and similarity is computed in the app (a few hundred facts per companion at
 * most), so no database extension is needed. If no embedding is available, ranking falls back to keyword overlap.
 */
import { sql as defaultSql } from './db';
import { completeWithChatChain, parseJsonObject } from './chat-completion';
import {
    normalizeFactOps, selectFactsForTurn, factsToRetireForCap, selfFactsToRetire, discoveryRowToFact, formatFactLines, formatSelfLines,
    cosine, keywordOverlap, PAID_FACT_CAP, SELF_FACT_KEEP, type StoredFact,
} from './memory-facts-plan';

type SqlLike = typeof defaultSql;

/** Same statement as supabase/migrations/20261207_memory_facts.sql. Column types follow users.id / partners.id. */
export const MEMORY_FACTS_DDL = `
DO $$
DECLARE
    uid_type text;
    pid_type text;
BEGIN
    -- Copy the live id types: production users.id is TEXT although schema.sql says uuid.
    SELECT format_type(a.atttypid, a.atttypmod) INTO uid_type
      FROM pg_attribute a WHERE a.attrelid = 'public.users'::regclass AND a.attname = 'id' AND NOT a.attisdropped;
    SELECT format_type(a.atttypid, a.atttypmod) INTO pid_type
      FROM pg_attribute a WHERE a.attrelid = 'public.partners'::regclass AND a.attname = 'id' AND NOT a.attisdropped;
    IF to_regclass('public.memory_facts') IS NULL THEN
        EXECUTE format($f$
            CREATE TABLE public.memory_facts (
                id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id         %s NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
                partner_id      %s REFERENCES public.partners(id) ON DELETE CASCADE,
                scope           text NOT NULL DEFAULT 'relationship' CHECK (scope IN ('user', 'relationship')),
                kind            text NOT NULL DEFAULT 'other',
                subject         text NOT NULL DEFAULT '',
                fact            text NOT NULL,
                importance      int  NOT NULL DEFAULT 3,
                source          text NOT NULL DEFAULT 'chat',
                mention_count   int  NOT NULL DEFAULT 1,
                first_seen      timestamptz NOT NULL DEFAULT now(),
                last_seen       timestamptz NOT NULL DEFAULT now(),
                retired_at      timestamptz,
                superseded_by   uuid,
                embedding       real[],
                embedding_model text
            )$f$, uid_type, pid_type);
    END IF;
    CREATE INDEX IF NOT EXISTS idx_memory_facts_owner ON public.memory_facts (user_id, partner_id) WHERE retired_at IS NULL;
END $$;
`;

let tableReady: Promise<boolean> | null = null;

export function ensureMemoryFactsTable(db: SqlLike = defaultSql): Promise<boolean> {
    if (!tableReady) {
        tableReady = (async () => {
            try {
                await db.unsafe(MEMORY_FACTS_DDL);
                return true;
            } catch (e: any) {
                console.warn('[Facts] Could not create memory_facts:', e?.message);
                tableReady = null; // try again next time
                return false;
            }
        })();
    }
    return tableReady;
}

// ── Embeddings ────────────────────────────────────────────────────────────────────────────

export const OPENAI_EMBED_MODEL = 'text-embedding-3-small';
export const GEMINI_EMBED_MODEL = 'gemini-embedding-001';

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
        return await fetch(url, { ...init, signal: ctrl.signal });
    } finally {
        clearTimeout(t);
    }
}

/** Embeds texts with the first provider that works. Returns null if none does; callers fall back to keywords. */
export async function embedTexts(texts: string[], timeoutMs = 4000): Promise<{ model: string; vectors: number[][] } | null> {
    const inputs = texts.map(t => t.slice(0, 2000));
    if (inputs.length === 0) return null;
    const openaiKey = process.env.OPENAI_API_KEY;
    if (openaiKey) {
        try {
            const res = await fetchWithTimeout('https://api.openai.com/v1/embeddings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openaiKey}` },
                body: JSON.stringify({ model: OPENAI_EMBED_MODEL, input: inputs }),
            }, timeoutMs);
            if (res.ok) {
                const data: any = await res.json();
                const vectors = (data?.data || []).sort((a: any, b: any) => a.index - b.index).map((d: any) => d.embedding as number[]);
                if (vectors.length === inputs.length) return { model: OPENAI_EMBED_MODEL, vectors };
            } else {
                console.warn(`[Facts] OpenAI embeddings HTTP ${res.status}`);
            }
        } catch (e: any) {
            console.warn('[Facts] OpenAI embeddings failed:', e?.message);
        }
    }
    const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_STUDIO_KEY || process.env.GOOGLE_API_KEY;
    if (geminiKey) {
        try {
            const res = await fetchWithTimeout(
                `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_EMBED_MODEL}:batchEmbedContents?key=${encodeURIComponent(geminiKey)}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        requests: inputs.map(text => ({ model: `models/${GEMINI_EMBED_MODEL}`, content: { parts: [{ text }] }, outputDimensionality: 768 })),
                    }),
                },
                timeoutMs,
            );
            if (res.ok) {
                const data: any = await res.json();
                const vectors = (data?.embeddings || []).map((e: any) => e.values as number[]);
                if (vectors.length === inputs.length) return { model: GEMINI_EMBED_MODEL, vectors };
            } else {
                console.warn(`[Facts] Gemini embeddings HTTP ${res.status}`);
            }
        } catch (e: any) {
            console.warn('[Facts] Gemini embeddings failed:', e?.message);
        }
    }
    return null;
}

const toPgReal = (v: number[] | null | undefined) => (v && v.length ? `{${v.map(n => (Number.isFinite(n) ? n : 0)).join(',')}}` : null);

function parseVector(v: unknown): number[] | null {
    if (Array.isArray(v)) return v.map(Number);
    if (typeof v === 'string' && v.startsWith('{')) return v.slice(1, -1).split(',').filter(Boolean).map(Number);
    return null;
}

// ── Reads ─────────────────────────────────────────────────────────────────────────────────

async function loadActiveFacts(userId: string, partnerId: string, db: SqlLike): Promise<StoredFact[]> {
    const rows = await db`
        SELECT id, scope, kind, subject, fact, importance, last_seen, embedding, embedding_model
        FROM memory_facts
        WHERE user_id = ${userId} AND retired_at IS NULL
          AND (partner_id = ${partnerId} OR (scope = 'user' AND partner_id IS NULL))
        ORDER BY last_seen DESC
        LIMIT ${PAID_FACT_CAP + 50}
    ` as any[];
    return rows.map(r => ({
        id: String(r.id), scope: r.scope, kind: r.kind, subject: r.subject || '', fact: r.fact,
        importance: Number(r.importance || 3), last_seen: r.last_seen,
        embedding: parseVector(r.embedding), embedding_model: r.embedding_model || null,
    }));
}

const backfilled = new Set<string>();

/**
 * One-time import of this companion's legacy `discovery` rows (and the user's unassigned ones, if this is the
 * companion they've talked with most), so existing users don't start from nothing. Runs only while the companion
 * has no facts at all.
 */
export async function backfillFromDiscovery(userId: string, partnerId: string, db: SqlLike = defaultSql): Promise<number> {
    const key = `${userId}:${partnerId}`;
    if (backfilled.has(key)) return 0;
    backfilled.add(key);
    try {
        const [have] = await db`SELECT COUNT(*)::int AS c FROM memory_facts WHERE user_id = ${userId} AND (partner_id = ${partnerId} OR partner_id IS NULL)` as any[];
        if (Number(have?.c || 0) > 0) return 0;
        const [top] = await db`
            SELECT partner_id FROM messages WHERE user_id = ${userId} AND partner_id IS NOT NULL
            GROUP BY partner_id ORDER BY COUNT(*) DESC LIMIT 1
        ` as any[];
        const includeUnassigned = top?.partner_id != null && String(top.partner_id) === partnerId;
        const rows = await db`
            SELECT question, answer, partner_id FROM discovery
            WHERE user_id = ${userId} AND (partner_id = ${partnerId} ${includeUnassigned ? db`OR partner_id IS NULL` : db``})
            ORDER BY created_at DESC
            LIMIT 60
        ` as any[];
        const facts = rows.map(discoveryRowToFact).filter((f): f is NonNullable<typeof f> => !!f);
        if (!facts.length) return 0;
        const emb = await embedTexts(facts.map(f => f.fact));
        let n = 0;
        for (let i = 0; i < facts.length; i++) {
            const f = facts[i];
            const vec = emb?.vectors[i] ?? null;
            if (f.scope === 'user') {
                const [dup] = await db`SELECT id FROM memory_facts WHERE user_id = ${userId} AND scope = 'user' AND subject = ${f.subject} AND retired_at IS NULL LIMIT 1` as any[];
                if (dup) continue;
            }
            await db`
                INSERT INTO memory_facts (user_id, partner_id, scope, kind, subject, fact, importance, source, embedding, embedding_model)
                VALUES (${userId}, ${f.scope === 'user' ? null : partnerId}, ${f.scope}, ${f.kind}, ${f.subject}, ${f.fact}, ${f.importance}, 'discovery',
                        ${toPgReal(vec)}::real[], ${vec ? emb!.model : null})
            `;
            n++;
        }
        console.log(`[Facts] Backfilled ${n} facts from discovery for one companion`);
        return n;
    } catch (e: any) {
        backfilled.delete(key);
        console.warn('[Facts] Discovery backfill failed:', e?.message);
        return 0;
    }
}

/**
 * Prompt lines for this turn: core facts plus the facts most relevant to `queryText` (the latest messages), and
 * separately what the companion has said about its own life. Never throws.
 */
export async function loadMemoryForTurn(userId: string, partnerId: string, queryText: string, db: SqlLike = defaultSql): Promise<{ facts: string[]; self: string[] }> {
    const empty = { facts: [] as string[], self: [] as string[] };
    try {
        if (!(await ensureMemoryFactsTable(db))) return empty;
        // Never on the reply's critical path: the first turn still has the old discovery memories from the client.
        void backfillFromDiscovery(userId, partnerId, db);
        const facts = await loadActiveFacts(userId, partnerId, db);
        if (!facts.length) return empty;

        const similarity = new Map<string, number>();
        const query = queryText.trim().slice(0, 1500);
        const embedded = facts.filter(f => f.embedding?.length);
        let qEmb: { model: string; vectors: number[][] } | null = null;
        if (query && embedded.length) qEmb = await embedTexts([query], 1500);
        for (const f of facts) {
            const sim = qEmb && f.embedding_model === qEmb.model ? Math.max(0, cosine(qEmb.vectors[0], f.embedding)) : keywordOverlap(query, `${f.subject} ${f.fact}`);
            similarity.set(f.id, sim);
        }
        // Embedding similarities sit in a narrower band than keyword overlap; only clearly related facts pass.
        const sel = selectFactsForTurn(facts, similarity, { minRelevance: qEmb ? 0.3 : 0.2 });
        return { facts: formatFactLines(sel), self: formatSelfLines(sel.self) };
    } catch (e: any) {
        console.warn('[Facts] Could not load facts:', e?.message);
        return empty;
    }
}

/** Facts about the user only (kept for callers that don't use the companion's self-memory). */
export async function loadRelevantFacts(userId: string, partnerId: string, queryText: string, db: SqlLike = defaultSql): Promise<string[]> {
    return (await loadMemoryForTurn(userId, partnerId, queryText, db)).facts;
}

// ── Writes ────────────────────────────────────────────────────────────────────────────────

async function factCapFor(userId: string, db: SqlLike): Promise<number> {
    try {
        const [u] = await db`SELECT email, plan_id FROM users WHERE id = ${userId} LIMIT 1` as any[];
        if (u?.plan_id === 'soulmate') return PAID_FACT_CAP;
        const { isAdminEmail } = await import('./admins');
        if (isAdminEmail(u?.email)) return PAID_FACT_CAP;
        const { readTemporaryPremiumConfig, readFreeUserCostConfig } = await import('./system-settings');
        if ((await readTemporaryPremiumConfig()).enabled) return PAID_FACT_CAP;
        const cap = Number((await readFreeUserCostConfig()).free_max_memories);
        return Number.isFinite(cap) && cap > 0 ? Math.min(cap, PAID_FACT_CAP) : 20;
    } catch {
        return 20;
    }
}

const lastProcessed = new Map<string, string>();

/**
 * Reads the newest exchange and updates the fact store. Safe to call after every saved reply: it skips work when the
 * latest user message was already processed.
 */
export async function extractAndStoreFacts(
    userId: string,
    partnerId: string,
    names: { partnerName: string; userName: string },
    db: SqlLike = defaultSql,
): Promise<{ added: number; updated: number; retired: number } | null> {
    if (!(await ensureMemoryFactsTable(db))) return null;
    const recent = await db`
        SELECT id, role, content FROM messages
        WHERE user_id = ${userId} AND partner_id = ${partnerId}
        ORDER BY created_at DESC, id DESC
        LIMIT 6
    ` as any[];
    const latestUser = recent.find(m => m.role === 'user');
    if (!latestUser) return null;
    const key = `${userId}:${partnerId}`;
    if (lastProcessed.get(key) === String(latestUser.id)) return null;
    lastProcessed.set(key, String(latestUser.id));

    await backfillFromDiscovery(userId, partnerId, db);
    const known = await loadActiveFacts(userId, partnerId, db);
    const listed = known.slice(0, 80);
    const knownText = listed.length ? listed.map((f, i) => `${i + 1}. [${f.scope === 'user' ? 'shared' : f.kind}] ${f.fact}`).join('\n') : '(none yet)';
    const transcript = recent
        .slice()
        .reverse()
        .map(m => `${m.role === 'user' ? names.userName : names.partnerName}: ${String(m.content || '').replace(/\[[^\]]*\]/g, '[photo]').replace(/\s+/g, ' ').trim().slice(0, 500)}`)
        .join('\n');

    const system = `You maintain long-term memory for ${names.partnerName}, an AI companion, about ${names.userName}.
From the latest messages, record lasting facts worth remembering weeks from now: people in ${names.userName}'s life and their names,
${names.userName}'s job, city, plans and dates, likes and dislikes, important events, boundaries, pet names, and promises or plans made together.
Rules:
- Facts about ${names.userName}: only what ${names.userName} actually said, or what the two agreed. Not guesses, not small talk or passing moods.
- Also record what ${names.partnerName} said about ${names.partnerName}'s OWN life that must stay consistent later: a project being worked on and how far along it is, plans, opinions, things about the day, promises made. Use kind "companion_self" and name ${names.partnerName} ("${names.partnerName} is painting a mural for a cafe and is halfway done."). Skip flirting, feelings of the moment and anything only role-played.
- Health or other sensitive matters only when ${names.userName} stated them plainly; mark them "sensitive": true.
- One short third-person sentence per fact, naming ${names.userName} ("${names.userName}'s sister is called Maya.").
- If a known fact is now wrong or changed, "update" it by its number. If it is no longer true, "retire" it. If it was mentioned again, mark it "seen".
- Never add something already known. Most turns have nothing new: return {"ops": []}.
- "scope": "user" only for ${names.userName}'s own name, job or city; everything else "relationship".
Return only JSON: {"ops":[{"op":"add","scope":"relationship","kind":"person|preference|event|plan|place|boundary|relationship|identity|companion_self|other","subject":"few words","fact":"...","importance":1-5,"sensitive":false},{"op":"update","ref":3,"fact":"...","importance":4},{"op":"retire","ref":5},{"op":"seen","ref":2}]}`;

    const res = await completeWithChatChain({
        system,
        user: `KNOWN FACTS:\n${knownText}\n\nLATEST MESSAGES (oldest first):\n${transcript}\n\nJSON:`,
        surface: 'Memory AI',
        temperature: 0.1,
        maxTokens: 700,
        preferNormalModel: true,
        accept: (c) => parseJsonObject(c) !== null,
    });
    if (!res) return null;
    const ops = normalizeFactOps(parseJsonObject(res.content), listed.length);
    if (!ops.length) return { added: 0, updated: 0, retired: 0 };

    // One embedding call for every new sentence; vecFor(op) finds its vector.
    const embedOps = ops.filter((o): o is Extract<typeof o, { fact: string }> => o.op === 'add' || o.op === 'update');
    const emb = embedOps.length ? await embedTexts(embedOps.map(o => o.fact)) : null;
    const vecFor = (op: (typeof ops)[number]) => {
        const i = embedOps.indexOf(op as any);
        return i >= 0 ? emb?.vectors[i] ?? null : null;
    };

    let added = 0, updated = 0, retired = 0;
    const adds = ops.filter(o => o.op === 'add');
    for (const op of ops) {
        if (op.op === 'add') continue;
        const target = listed[op.ref - 1];
        if (!target) continue;
        if (op.op === 'seen') {
            await db`UPDATE memory_facts SET last_seen = now(), mention_count = mention_count + 1 WHERE id = ${target.id}`;
        } else if (op.op === 'retire') {
            await db`UPDATE memory_facts SET retired_at = now() WHERE id = ${target.id} AND retired_at IS NULL`;
            retired++;
        } else if (op.op === 'update') {
            const vec = vecFor(op);
            const [row] = await db`
                INSERT INTO memory_facts (user_id, partner_id, scope, kind, subject, fact, importance, source, embedding, embedding_model)
                VALUES (${userId}, ${target.scope === 'user' ? null : partnerId}, ${target.scope}, ${target.kind}, ${target.subject}, ${op.fact},
                        ${op.importance ?? target.importance}, 'chat', ${toPgReal(vec)}::real[], ${vec ? emb!.model : null})
                RETURNING id
            ` as any[];
            await db`UPDATE memory_facts SET retired_at = now(), superseded_by = ${row.id} WHERE id = ${target.id}`;
            updated++;
        }
    }

    if (adds.length) {
        const cap = await factCapFor(userId, db);
        const current = await loadActiveFacts(userId, partnerId, db);
        const relationshipFacts = current.filter(f => f.scope !== 'user');
        const newRelationship = adds.filter(a => a.op === 'add' && a.scope === 'relationship' && a.kind !== 'companion_self').length;
        const newSelf = adds.filter(a => a.op === 'add' && a.kind === 'companion_self').length;
        const retireIds = [
            ...factsToRetireForCap(relationshipFacts, cap, newRelationship),
            ...selfFactsToRetire(current, newSelf, SELF_FACT_KEEP),
        ];
        for (const id of retireIds) {
            await db`UPDATE memory_facts SET retired_at = now() WHERE id = ${id} AND retired_at IS NULL`;
            retired++;
        }
        for (const op of adds) {
            if (op.op !== 'add') continue;
            const vec = vecFor(op);
            if (op.scope === 'user') {
                // One fact per shared identity subject: a new job replaces the old one.
                await db`UPDATE memory_facts SET retired_at = now() WHERE user_id = ${userId} AND scope = 'user' AND subject = ${op.subject} AND retired_at IS NULL`;
            }
            await db`
                INSERT INTO memory_facts (user_id, partner_id, scope, kind, subject, fact, importance, source, embedding, embedding_model)
                VALUES (${userId}, ${op.scope === 'user' ? null : partnerId}, ${op.scope}, ${op.kind}, ${op.subject}, ${op.fact}, ${op.importance},
                        'chat', ${toPgReal(vec)}::real[], ${vec ? emb!.model : null})
            `;
            added++;
        }
    }
    if (added || updated || retired) console.log(`[Facts] +${added} ~${updated} -${retired} for one companion`);
    return { added, updated, retired };
}

/** All of a user's facts, for the data export. */
export async function exportMemoryFacts(userId: string, db: SqlLike = defaultSql): Promise<any[]> {
    try {
        if (!(await ensureMemoryFactsTable(db))) return [];
        return await db`
            SELECT partner_id, scope, kind, subject, fact, importance, first_seen, last_seen, retired_at
            FROM memory_facts WHERE user_id = ${userId}
            ORDER BY first_seen ASC
        ` as any[];
    } catch {
        return [];
    }
}
