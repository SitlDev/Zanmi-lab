/**
 * Pure helpers for the long-term fact store (layer 3 of the memory plan). No database, network or model imports,
 * so they run in tests without dependencies. lib/memory-facts.ts does the I/O.
 */

export const FACT_KINDS = ['identity', 'person', 'preference', 'event', 'plan', 'place', 'boundary', 'relationship', 'sensitive', 'companion_self', 'other'] as const;
export type FactKind = (typeof FACT_KINDS)[number];
export type FactScope = 'user' | 'relationship';

/** Only these identity facts are shared by all of a user's companions (Ari, Dec 7: name, job, city). */
export const SHARED_IDENTITY_SUBJECTS = ['name', 'occupation', 'location'] as const;

/** Paid users keep at most this many active facts per companion; the admin setting free_max_memories caps free users. */
export const PAID_FACT_CAP = 500;
export const CORE_FACT_LIMIT = 15;
export const RELEVANT_FACT_LIMIT = 12;
/** What the companion has said about its own life: newest first, kept outside the user-fact cap. */
export const SELF_FACT_LIMIT = 8;
export const SELF_FACT_KEEP = 40;

export interface StoredFact {
    id: string;
    scope: FactScope;
    kind: string;
    subject: string;
    fact: string;
    importance: number;
    last_seen: string | Date;
    embedding?: number[] | null;
    embedding_model?: string | null;
}

export type FactOp =
    | { op: 'add'; scope: FactScope; kind: FactKind; subject: string; fact: string; importance: number }
    | { op: 'update'; ref: number; fact: string; importance?: number }
    | { op: 'retire'; ref: number }
    | { op: 'seen'; ref: number };

const clampImportance = (n: unknown, fallback = 3) => {
    const v = Math.round(Number(n));
    return Number.isFinite(v) ? Math.min(5, Math.max(1, v)) : fallback;
};

const cleanText = (s: unknown, max: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Maps a free-form subject to a shared identity key, or null. */
export function identitySubject(subject: string): (typeof SHARED_IDENTITY_SUBJECTS)[number] | null {
    const s = subject.toLowerCase();
    if (/\b(name|called|goes by|nickname)\b/.test(s) && !/\b(pet|dog|cat|partner|wife|husband|friend|mom|dad|mother|father|sister|brother|son|daughter|boss)\b/.test(s)) return 'name';
    if (/\b(job|occupation|work|career|profession|employer|works as)\b/.test(s)) return 'occupation';
    if (/\b(city|location|lives in|hometown|where .* lives?|town|country)\b/.test(s)) return 'location';
    return null;
}

/**
 * Validates the extractor's JSON. `refCount` is how many existing facts were listed (refs are 1-based).
 * Anything malformed is dropped rather than guessed at. Only name, job and city may be user-wide.
 */
export function normalizeFactOps(raw: unknown, refCount: number): FactOp[] {
    const list = Array.isArray((raw as any)?.ops) ? (raw as any).ops : Array.isArray(raw) ? raw : [];
    const out: FactOp[] = [];
    const validRef = (r: unknown) => {
        const n = Math.round(Number(r));
        return Number.isFinite(n) && n >= 1 && n <= refCount ? n : null;
    };
    for (const item of list.slice(0, 20)) {
        if (!item || typeof item !== 'object') continue;
        const op = String((item as any).op || '').toLowerCase();
        if (op === 'add') {
            const fact = cleanText((item as any).fact, 240);
            if (fact.length < 4) continue;
            const subject = cleanText((item as any).subject, 60);
            let kind = String((item as any).kind || 'other').toLowerCase() as FactKind;
            if (!(FACT_KINDS as readonly string[]).includes(kind)) kind = 'other';
            if ((item as any).sensitive === true && kind !== 'companion_self') kind = 'sensitive';
            const wantsShared = String((item as any).scope || '').toLowerCase() === 'user';
            const shared = wantsShared && kind !== 'sensitive' && kind !== 'companion_self' && identitySubject(subject || fact) !== null;
            out.push({
                op: 'add',
                scope: shared ? 'user' : 'relationship',
                kind: shared ? 'identity' : kind === 'identity' ? 'other' : kind,
                subject: shared ? identitySubject(subject || fact)! : subject,
                fact,
                importance: clampImportance((item as any).importance),
            });
        } else if (op === 'update') {
            const ref = validRef((item as any).ref ?? (item as any).id);
            const fact = cleanText((item as any).fact, 240);
            if (ref && fact.length >= 4) {
                const imp = (item as any).importance;
                out.push(imp == null ? { op: 'update', ref, fact } : { op: 'update', ref, fact, importance: clampImportance(imp) });
            }
        } else if (op === 'retire' || op === 'seen') {
            const ref = validRef((item as any).ref ?? (item as any).id);
            if (ref) out.push({ op, ref });
        }
    }
    return out;
}

export function cosine(a: ArrayLike<number> | null | undefined, b: ArrayLike<number> | null | undefined): number {
    if (!a || !b || a.length !== b.length || a.length === 0) return 0;
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        na += a[i] * a[i];
        nb += b[i] * b[i];
    }
    return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

const WORD = /[a-z0-9']{3,}/g;
const STOP = new Set(['the', 'and', 'you', 'your', 'are', 'was', 'for', 'with', 'that', 'this', 'have', 'has', 'but', 'not', 'what', 'when', 'how', 'who', 'they', 'them', 'their', 'she', 'him', 'her', 'his', 'our', 'out', 'too', 'just', 'like', 'about', 'from', 'did', 'does', 'its', 'it\'s', 'i\'m', 'can', 'will', 'would', 'should', 'could', 'been', 'were', 'there', 'then', 'than', 'also', 'really', 'very', 'yeah', 'okay', 'how\'s', 'what\'s', 'that\'s', 'doing', 'going', 'good', 'know', 'want', 'think', 'tell', 'today']);

/** Share of the query's content words that appear in the fact; the fallback when no embeddings are available. */
export function keywordOverlap(query: string, fact: string): number {
    const q = new Set((query.toLowerCase().match(WORD) || []).filter(w => !STOP.has(w)));
    if (q.size === 0) return 0;
    const f = new Set((fact.toLowerCase().match(WORD) || []).filter(w => !STOP.has(w)));
    let hit = 0;
    for (const w of q) if (f.has(w) || (w.length > 4 && [...f].some(x => x.startsWith(w.slice(0, 5))))) hit++;
    return hit / q.size;
}

function recency(lastSeen: string | Date, now: number): number {
    const t = new Date(lastSeen).getTime();
    if (!Number.isFinite(t)) return 0;
    const days = Math.max(0, (now - t) / 86_400_000);
    return 1 / (1 + days / 30);
}

export const isSelfFact = (f: { kind: string }) => f.kind === 'companion_self';
const isCore = (f: StoredFact) => !isSelfFact(f) && (f.scope === 'user' || f.kind === 'boundary' || f.kind === 'person' || f.importance >= 5);

/**
 * Facts for this turn: core facts (shared identity, people, boundaries, importance 5) always, then the most relevant
 * of the rest by similarity × importance × recency. `similarity` maps fact id to a 0..1 score.
 */
export function selectFactsForTurn(
    facts: StoredFact[],
    similarity: Map<string, number>,
    opts: { now?: number; coreLimit?: number; relevantLimit?: number; minRelevance?: number } = {},
): { core: StoredFact[]; relevant: StoredFact[]; self: StoredFact[] } {
    const now = opts.now ?? Date.now();
    const coreLimit = opts.coreLimit ?? CORE_FACT_LIMIT;
    const relevantLimit = opts.relevantLimit ?? RELEVANT_FACT_LIMIT;
    const minRelevance = opts.minRelevance ?? 0.05;

    const core = facts
        .filter(isCore)
        .sort((a, b) => (a.scope === 'user' ? -1 : 0) - (b.scope === 'user' ? -1 : 0) || b.importance - a.importance || recency(b.last_seen, now) - recency(a.last_seen, now))
        .slice(0, coreLimit);
    const coreIds = new Set(core.map(f => f.id));

    const scored = facts
        .filter(f => !coreIds.has(f.id) && !isSelfFact(f))
        .map(f => {
            const sim = similarity.get(f.id) ?? 0;
            const score = 0.65 * sim + 0.25 * (f.importance / 5) + 0.10 * recency(f.last_seen, now);
            return { f, sim, score };
        })
        .filter(x => x.sim >= minRelevance || x.f.importance >= 4)
        .sort((a, b) => b.score - a.score)
        .slice(0, relevantLimit)
        .map(x => x.f);
    // The companion's own statements: the most recent ones, plus any that match what was just said.
    const selfFacts = facts.filter(isSelfFact);
    const byRecency = [...selfFacts].sort((a, b) => recency(b.last_seen, now) - recency(a.last_seen, now));
    const matching = selfFacts.filter(f => (similarity.get(f.id) ?? 0) >= minRelevance).sort((a, b) => (similarity.get(b.id) ?? 0) - (similarity.get(a.id) ?? 0));
    const self: StoredFact[] = [];
    for (const f of [...matching.slice(0, 3), ...byRecency]) {
        if (self.length >= SELF_FACT_LIMIT) break;
        if (!self.includes(f)) self.push(f);
    }
    return { core, relevant: scored, self };
}

/**
 * Which facts to retire so a companion stays within its cap after adding `incoming` new ones: lowest importance first,
 * then the longest unseen. Shared identity facts are never retired for space.
 */
export function factsToRetireForCap(active: StoredFact[], cap: number, incoming = 0, now = Date.now()): string[] {
    const over = active.filter(f => !isSelfFact(f) && f.scope !== 'user').length + incoming - cap;
    if (over <= 0) return [];
    return active
        .filter(f => f.scope !== 'user' && !isSelfFact(f))
        .sort((a, b) => a.importance - b.importance || recency(a.last_seen, now) - recency(b.last_seen, now))
        .slice(0, over)
        .map(f => f.id);
}

/** Keeps the companion's own statements to the newest SELF_FACT_KEEP; returns ids to retire. */
export function selfFactsToRetire(active: StoredFact[], incoming = 0, keep = SELF_FACT_KEEP, now = Date.now()): string[] {
    const self = active.filter(isSelfFact);
    const over = self.length + incoming - keep;
    if (over <= 0) return [];
    return self
        .sort((a, b) => a.importance - b.importance || recency(a.last_seen, now) - recency(b.last_seen, now))
        .slice(0, over)
        .map(f => f.id);
}

// Market-research rows in `discovery` are for the business, not things a companion should bring up.
const NOT_A_MEMORY = /^(product & item interests|brand affinities|monetization|feature wish|gifting intent|daily pain points|upcoming purchase trigger|lifestyle & aesthetic|primary emotional & relationship need)/i;

/** Turns a legacy `discovery` question/answer row into a fact, or null when it is not a personal memory. */
export function discoveryRowToFact(row: { question?: string | null; answer?: string | null }): Omit<Extract<FactOp, { op: 'add' }>, 'op'> | null {
    const q = cleanText(row.question, 80);
    const a = cleanText(row.answer, 200);
    if (!q || !a || NOT_A_MEMORY.test(q)) return null;
    if (/^intimate history/i.test(q)) return { scope: 'relationship', kind: 'relationship', subject: 'intimacy', fact: `${q}: ${a}`, importance: 3 };
    const ident = /^user (occupation|location)$/i.test(q) ? identitySubject(q) : null;
    if (ident) return { scope: 'user', kind: 'identity', subject: ident, fact: `${q.replace(/^user /i, '')}: ${a}`, importance: 4 };
    return { scope: 'relationship', kind: 'other', subject: q.slice(0, 60), fact: `${q}: ${a}`, importance: /birthday|age/i.test(q) ? 4 : 3 };
}

/**
 * Prompt lines for the facts chosen this turn. Core facts go last because the prompt fitter trims list sections from
 * the front, so under a tight budget the relevant extras go before the core facts do.
 */
export function formatSelfLines(self: StoredFact[]): string[] {
    return self.map(f => `- ${f.fact}`);
}

export function formatFactLines(sel: { core: StoredFact[]; relevant: StoredFact[] }): string[] {
    return [...sel.relevant, ...sel.core].map(f => `- ${f.fact}`);
}
