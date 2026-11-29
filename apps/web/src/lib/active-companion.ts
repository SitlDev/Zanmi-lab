/**
 * Multi-companion phase 2: which companion a new row belongs to.
 *
 * Every INSERT/UPSERT into a companion-scoped table (discovery, media, media_jobs, relationship_state,
 * memoirs, messages, partner_lore, partner_milestones, wish_items, conversation_contexts) stores
 * partner_id = the user's current companion:
 *   1. users.active_partner_id, if it points at one of the user's own companions;
 *   2. otherwise the user's non-archived companion (there is one per user today; if there were several,
 *      the one the app shows today: `partners … LIMIT 1` without ORDER BY = lowest ctid).
 *
 * Never throws: on any error it returns null and the row is written exactly as before (partner_id NULL,
 * which the backfill fills later). Reads, UI and limits are unchanged in this phase.
 */
import { sql as defaultSql } from '@/lib/db';

type Query = (strings: TemplateStringsArray, ...values: any[]) => PromiseLike<any[]>;

export async function resolveCompanionIdForWrite(
    userId: string | null | undefined,
    db: Query = defaultSql as unknown as Query,
): Promise<string | null> {
    if (!userId) return null;
    try {
        const rows = await db`
            SELECT COALESCE(
                (SELECT p.id FROM partners p
                  WHERE p.user_id = ${userId}
                    AND p.id = (SELECT u.active_partner_id FROM users u WHERE u.id = ${userId})),
                (SELECT p.id FROM partners p
                  WHERE p.user_id = ${userId} AND p.archived_at IS NULL
                  ORDER BY p.ctid LIMIT 1)
            ) AS partner_id`;
        const id = rows?.[0]?.partner_id;
        return id == null ? null : String(id);
    } catch (err: any) {
        if (err?.code === '42703') {
            // Columns from 20261120_multi_companion_schema not there yet (un-migrated dev DB): today's pick.
            try {
                const rows = await db`SELECT id FROM partners WHERE user_id = ${userId} LIMIT 1`;
                const id = rows?.[0]?.id;
                return id == null ? null : String(id);
            } catch { /* fall through */ }
        }
        console.warn('[active-companion] could not resolve companion for write:', err?.code ?? err?.message ?? 'error');
        return null;
    }
}

/**
 * Adds partner_id to a row object for upserts, only when it resolves and the caller didn't set one.
 * (So an upsert never overwrites an existing partner_id with NULL.)
 */
export async function withCompanionId<T extends Record<string, any>>(
    userId: string | null | undefined,
    row: T,
    db?: Query,
): Promise<T & { partner_id?: string }> {
    if (row.partner_id != null) return row;
    const partnerId = await resolveCompanionIdForWrite(userId, db);
    return partnerId ? { ...row, partner_id: partnerId } : row;
}

// ── Phase 3: reads scoped to the active companion ────────────────────────────
//
// SQL fragments (postgres.js) so call sites need no extra round trip and stay single-statement.
// The pick matches resolveCompanionIdForWrite: the pointer if it is one of the user's own companions,
// else the non-archived companion the app showed before (lowest ctid); as a last resort an archived one,
// so a user whose only companion is archived still sees it exactly as before.
//
// NULL partner_id (transition window): rows with partner_id NULL are treated as belonging to the active
// companion. After the backfill they only come from writes where no companion existed yet (e.g. facts saved
// during onboarding) or from rows written by older code during a deploy overlap. Showing them keeps today's
// single-companion behaviour identical; a later backfill run claims them for the active companion and
// Phase 5 adds NOT NULL, after which the `IS NULL` branch can go.

type SqlLike = any; // postgres.js Sql (the lib/db proxy or a test instance)

/** `(SELECT id FROM partners …)`: the active companion's id for userId, as a scalar subquery. */
export function activePartnerIdSql(userId: string, db: SqlLike = defaultSql) {
    return db`(SELECT ap.id FROM partners ap
                WHERE ap.user_id = ${userId}
                ORDER BY (ap.id IS NOT DISTINCT FROM (SELECT au.active_partner_id FROM users au WHERE au.id = ${userId})) DESC,
                         (ap.archived_at IS NULL) DESC,
                         ap.ctid
                LIMIT 1)`;
}

/**
 * WHERE-clause fragment for companion-scoped tables:
 *   (partner_id IS NULL OR partner_id = <active companion>)
 * `column` may be qualified ('m.partner_id') when the query uses an alias.
 */
export function companionScope(userId: string, column = 'partner_id', db: SqlLike = defaultSql) {
    const col = db(column);
    return db`(${col} IS NULL OR ${col} = ${activePartnerIdSql(userId, db)})`;
}

/** The active companion's id (same pick as activePartnerIdSql), or null if the user has no companion. Throws on DB error. */
export async function resolveActivePartnerId(userId: string, db: SqlLike = defaultSql): Promise<string | null> {
    const rows = await db`SELECT ${activePartnerIdSql(userId, db)} AS id`;
    const id = rows?.[0]?.id;
    return id == null ? null : String(id);
}

/** updateTable('partners', …) for the active companion only (was: every companion row of the user). */
export async function updateActivePartner(userId: string, data: Record<string, any>) {
    const id = await resolveActivePartnerId(userId);
    if (!id) return Object.assign([], { count: 0 });
    const { updateTable } = await import('@/lib/db');
    return updateTable('partners', { id, user_id: userId }, data);
}

/**
 * For set-based queries (crons, joins) where the user id is a column, not a value:
 *   JOIN partners p ON p.id = ${activePartnerIdForColumn('u.id')}
 * Same pick as activePartnerIdSql. Column names are code constants, never user input.
 */
export function activePartnerIdForColumn(userIdColumn: string, db: SqlLike = defaultSql) {
    if (!/^[a-z_][a-z0-9_]*(\.[a-z_][a-z0-9_]*)?$/i.test(userIdColumn)) throw new Error('bad column');
    return db.unsafe(`(SELECT ap.id FROM partners ap
        WHERE ap.user_id = ${userIdColumn}
        ORDER BY (ap.id IS NOT DISTINCT FROM (SELECT au.active_partner_id FROM users au WHERE au.id = ${userIdColumn})) DESC,
                 (ap.archived_at IS NULL) DESC,
                 ap.ctid
        LIMIT 1)`);
}


/**
 * Multi-companion: upsert the relationship_state row of one companion.
 * Conflict target is (user_id, partner_id) (migration 20261129_b_multi_companion_state). On a database
 * where that index doesn't exist yet (42P10), falls back to the old one-row-per-user key.
 */
export async function upsertRelationshipState(userId: string, row: Record<string, any>): Promise<void> {
    const { upsertTable } = await import('@/lib/db');
    try {
        await upsertTable('relationship_state', ['user_id', 'partner_id'], await withCompanionId(userId, { ...row, user_id: userId }));
    } catch (err: any) {
        if (err?.code !== '42P10') throw err;
        await upsertTable('relationship_state', ['user_id'], await withCompanionId(userId, { ...row, user_id: userId }));
    }
}
