#!/usr/bin/env npx tsx
/**
 * Multi-companion backfill, run on deploy (in the background, after the server starts).
 *
 * Node port of scripts/multi-companion/backfill.sql. Started by scripts/start.sh; never blocks or
 * fails the deploy: every outcome (success, error, lock busy, time budget hit) exits 0.
 *
 * - Run-once: completion is recorded in public.mc_backfill_runs (created additively). Later starts skip.
 *   Bump BACKFILL_NAME (e.g. "_v2") to make the next deploy re-fill rows written since (only NULLs).
 * - One runner at a time: pg_try_advisory_lock; a second replica logs and skips.
 * - Short locks: lock_timeout 5s, statement_timeout per statement, small batches (each its own
 *   transaction), indexes CONCURRENTLY, then VALIDATE CONSTRAINT (reads/writes continue).
 * - Idempotent: only fills NULLs; never changes a value that is set.
 * - "Current companion" = what the app shows today (`partners … LIMIT 1` without ORDER BY = lowest ctid).
 * - Logs aggregate numbers only ([mc-backfill] lines). Never logs DATABASE_URL or personal data.
 *
 * Env: DATABASE_URL (required), MC_BACKFILL_DISABLED=1 (skip), MC_BACKFILL_FORCE=1 (ignore marker),
 *      MC_BACKFILL_BATCH (default 2000), MC_BACKFILL_BUDGET_MS (default 15 min).
 */

export const BACKFILL_NAME = 'multi_companion_backfill_v1';
export const ADVISORY_LOCK_KEY = 20261120; // distinct from the migration runner's lock
export const SCOPED_TABLES = [
    'partner_lore', 'discovery', 'partner_milestones', 'partner_letters', 'memoirs',
    'media', 'media_jobs', 'calls', 'wish_items', 'relationship_state',
    'messages', 'letters', 'conversation_contexts',
];

// Minimal surface of the `postgres` package we use (keeps this file dependency-free for tsc).
type Row = Record<string, any>;
export interface Sql {
    unsafe(query: string, params?: any[]): Promise<Row[] & { count: number }>;
    end(opts?: { timeout?: number }): Promise<void>;
}

export interface BackfillOptions {
    batchSize?: number;
    force?: boolean;
    log?: (msg: string) => void;
    statementTimeout?: string;   // per batch statement
    ddlTimeout?: string;         // index builds / validate
    lockTimeout?: string;
    pauseMs?: number;            // breather between batches
}

export interface BackfillResult {
    status: 'done' | 'already_done' | 'locked' | 'not_ready' | 'incomplete';
    usersPointerSet?: number;
    filled?: Record<string, number>;
    skippedTables?: string[];
    problems?: Record<string, number>;
    multiCompanionAccounts?: number;
    usersWithActivePartner?: number;
    maxBatchMs?: number;
    lockRetries?: number;
    durationMs?: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ident = (s: string) => '"' + s.replace(/"/g, '""') + '"';

function defaultLog(msg: string) {
    console.log(`[${new Date().toISOString()}] [mc-backfill] ${msg}`);
}

export async function runBackfill(sql: Sql, opts: BackfillOptions = {}): Promise<BackfillResult> {
    const batch = Math.max(1, Math.floor(opts.batchSize ?? 2000));
    const log = opts.log ?? defaultLog;
    const pause = opts.pauseMs ?? 25;
    const t0 = Date.now();
    let maxBatchMs = 0;
    let lockRetries = 0;

    await sql.unsafe(`SET application_name = 'mc-backfill'`);
    await sql.unsafe(`SET lock_timeout = '${opts.lockTimeout ?? '5s'}'`);
    await sql.unsafe(`SET statement_timeout = '${opts.statementTimeout ?? '60s'}'`);

    // Ready? (the deploy migration 20261120_multi_companion_schema.sql must have run)
    const [ready] = await sql.unsafe(`
        SELECT EXISTS (SELECT 1 FROM information_schema.columns
                       WHERE table_schema='public' AND table_name='users' AND column_name='active_partner_id') AS ok`);
    if (!ready?.ok) {
        log('schema not ready (users.active_partner_id missing); skipping');
        return { status: 'not_ready' };
    }

    const [lock] = await sql.unsafe(`SELECT pg_try_advisory_lock($1) AS got`, [ADVISORY_LOCK_KEY]);
    if (!lock?.got) {
        log('another instance holds the backfill lock; skipping');
        return { status: 'locked' };
    }
    try {
        await sql.unsafe(`CREATE TABLE IF NOT EXISTS public.mc_backfill_runs (
            name text PRIMARY KEY,
            completed_at timestamptz NOT NULL DEFAULT now(),
            stats jsonb)`);
        if (!opts.force) {
            const done = await sql.unsafe(`SELECT completed_at FROM public.mc_backfill_runs WHERE name = $1`, [BACKFILL_NAME]);
            if (done.length) {
                log(`already completed at ${new Date(done[0].completed_at).toISOString()}; skipping`);
                return { status: 'already_done' };
            }
        }
        log(`start (batch ${batch})`);

        // One batch = one autocommit statement = one short transaction. Retries on lock timeout.
        const runBatch = async (q: string): Promise<number> => {
            for (let attempt = 0; ; attempt++) {
                const b0 = Date.now();
                try {
                    const res = await sql.unsafe(q);
                    maxBatchMs = Math.max(maxBatchMs, Date.now() - b0);
                    return res.count ?? 0;
                } catch (e: any) {
                    if (e?.code === '55P03' && attempt < 5) {   // lock_not_available
                        lockRetries++;
                        await sleep(1000 * (attempt + 1));
                        continue;
                    }
                    throw e;
                }
            }
        };

        // 1. Active companion pointer (NULLs only).
        let usersPointerSet = 0;
        for (;;) {
            const n = await runBatch(`
                WITH todo AS (
                    SELECT u.id FROM public.users u
                    WHERE u.active_partner_id IS NULL
                      AND EXISTS (SELECT 1 FROM public.partners p WHERE p.user_id::text = u.id::text)
                    LIMIT ${batch}
                )
                UPDATE public.users u
                SET active_partner_id = (SELECT p.id FROM public.partners p
                                         WHERE p.user_id::text = u.id::text ORDER BY p.ctid LIMIT 1)
                FROM todo WHERE u.id = todo.id AND u.active_partner_id IS NULL`);
            usersPointerSet += n;
            if (n < batch) break;
            await sleep(pause);
        }
        log(`users.active_partner_id set on ${usersPointerSet} rows`);

        // 2. partner_id on companion-scoped tables = owner's active companion (NULLs only).
        const present = await sql.unsafe(`
            SELECT table_name FROM information_schema.columns
            WHERE table_schema='public' AND column_name='partner_id' AND table_name = ANY($1::text[])
              AND table_name IN (SELECT table_name FROM information_schema.columns
                                 WHERE table_schema='public' AND column_name='user_id')`, [SCOPED_TABLES]);
        const presentSet = new Set(present.map((r) => r.table_name as string));
        const tables = SCOPED_TABLES.filter((t) => presentSet.has(t));
        const skippedTables = SCOPED_TABLES.filter((t) => !presentSet.has(t));
        if (skippedTables.length) log(`skipped (table or column missing): ${skippedTables.join(', ')}`);

        const filled: Record<string, number> = {};
        for (const t of tables) {
            let total = 0;
            const tb0 = Date.now();
            for (;;) {
                const n = await runBatch(`
                    WITH todo AS (
                        SELECT x.ctid AS rid, u.active_partner_id AS pid
                        FROM public.${ident(t)} x
                        JOIN public.users u ON u.id::text = x.user_id::text
                        WHERE x.partner_id IS NULL AND u.active_partner_id IS NOT NULL
                        LIMIT ${batch}
                    )
                    UPDATE public.${ident(t)} x SET partner_id = todo.pid
                    FROM todo WHERE x.ctid = todo.rid AND x.partner_id IS NULL`);
                total += n;
                if (n === 0) break;
                await sleep(pause);
            }
            filled[t] = total;
            log(`${t}.partner_id filled on ${total} rows (${Date.now() - tb0} ms)`);
        }

        // 3. Indexes, CONCURRENTLY (no write lock). Drop leftovers of a failed earlier build first.
        await sql.unsafe(`SET statement_timeout = '${opts.ddlTimeout ?? '10min'}'`);
        const dropInvalid = async () => {
            const invalid = await sql.unsafe(`
                SELECT i.relname FROM pg_index x JOIN pg_class i ON i.oid = x.indexrelid
                JOIN pg_namespace n ON n.oid = i.relnamespace
                WHERE n.nspname='public' AND NOT x.indisvalid
                  AND (i.relname LIKE 'idx\\_%\\_user\\_partner' ESCAPE '\\' OR i.relname = 'idx_partners_user_active')`);
            for (const r of invalid) {
                await sql.unsafe(`DROP INDEX CONCURRENTLY IF EXISTS public.${ident(r.relname)}`);
                log(`dropped invalid index ${r.relname}`);
            }
        };
        await dropInvalid();
        const indexes = [
            ...tables.map((t) => `CREATE INDEX CONCURRENTLY IF NOT EXISTS ${ident('idx_' + t + '_user_partner')} ON public.${ident(t)} (user_id, partner_id)`),
            `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_partners_user_active ON public.partners (user_id) WHERE archived_at IS NULL`,
        ];
        let indexErrors = 0;
        for (const q of indexes) {
            try { await sql.unsafe(q); } catch (e: any) {
                indexErrors++;
                log(`index build failed (${e?.code ?? 'error'}: ${String(e?.message ?? e).slice(0, 160)}); will retry next start`);
            }
        }
        if (indexErrors) await dropInvalid();

        // 4. Validate the NOT VALID foreign keys (SHARE UPDATE EXCLUSIVE: reads and writes continue).
        const pending = await sql.unsafe(`
            SELECT conrelid::regclass::text AS tbl, conname FROM pg_constraint
            WHERE conname LIKE '%\\_mc\\_%' ESCAPE '\\' AND NOT convalidated AND connamespace = 'public'::regnamespace`);
        let validateErrors = 0;
        for (const c of pending) {
            try { await sql.unsafe(`ALTER TABLE ${c.tbl} VALIDATE CONSTRAINT ${ident(c.conname)}`); } catch (e: any) {
                validateErrors++;
                log(`validate ${c.conname} failed (${e?.code ?? 'error'}: ${String(e?.message ?? e).slice(0, 160)}); will retry next start`);
            }
        }
        await sql.unsafe(`SET statement_timeout = '${opts.statementTimeout ?? '60s'}'`);

        // 5. Post-checks (same as verify.sql checks; aggregate numbers only).
        const problems: Record<string, number> = { problem_unfilled: 0, problem_missing_partner: 0, problem_other_users_partner: 0 };
        for (const t of tables) {
            const [r] = await sql.unsafe(`
                SELECT count(*) FILTER (WHERE x.partner_id IS NULL AND u.active_partner_id IS NOT NULL)::int AS problem_unfilled,
                       count(*) FILTER (WHERE x.partner_id IS NOT NULL AND p.id IS NULL)::int AS problem_missing_partner,
                       count(*) FILTER (WHERE p.id IS NOT NULL AND p.user_id::text <> x.user_id::text)::int AS problem_other_users_partner
                FROM public.${ident(t)} x
                LEFT JOIN public.users u ON u.id::text = x.user_id::text
                LEFT JOIN public.partners p ON p.id::text = x.partner_id::text`);
            for (const k of Object.keys(problems)) problems[k] += r[k];
        }
        const [u] = await sql.unsafe(`
            SELECT count(*) FILTER (WHERE u.active_partner_id IS NOT NULL)::int AS with_active,
                   count(*) FILTER (WHERE u.active_partner_id IS NULL
                       AND EXISTS (SELECT 1 FROM public.partners p WHERE p.user_id::text = u.id::text))::int AS problem_pointer_missing,
                   count(*) FILTER (WHERE u.active_partner_id IS NOT NULL AND NOT EXISTS (
                       SELECT 1 FROM public.partners p WHERE p.id = u.active_partner_id AND p.user_id::text = u.id::text))::int AS problem_pointer_wrong_owner
            FROM public.users u`);
        problems.problem_pointer_missing = u.problem_pointer_missing;
        problems.problem_pointer_wrong_owner = u.problem_pointer_wrong_owner;
        const [m] = await sql.unsafe(`
            SELECT count(*)::int AS n FROM (SELECT user_id FROM public.partners GROUP BY user_id HAVING count(*) > 1) s`);
        const [v] = await sql.unsafe(`
            SELECT (SELECT count(*) FROM pg_constraint WHERE conname LIKE '%\\_mc\\_%' ESCAPE '\\' AND NOT convalidated)::int AS unvalidated,
                   (SELECT count(*) FROM pg_index x JOIN pg_class i ON i.oid = x.indexrelid
                     WHERE NOT x.indisvalid AND (i.relname LIKE 'idx\\_%\\_user\\_partner' ESCAPE '\\' OR i.relname = 'idx_partners_user_active'))::int AS invalid_indexes`);
        problems.problem_unvalidated_constraints = v.unvalidated;
        problems.problem_invalid_indexes = v.invalid_indexes + indexErrors;
        if (validateErrors) problems.problem_unvalidated_constraints = Math.max(problems.problem_unvalidated_constraints, validateErrors);

        const durationMs = Date.now() - t0;
        const result: BackfillResult = {
            status: Object.values(problems).every((n) => n === 0) ? 'done' : 'incomplete',
            usersPointerSet, filled, skippedTables, problems,
            multiCompanionAccounts: m.n, usersWithActivePartner: u.with_active,
            maxBatchMs, lockRetries, durationMs,
        };
        log(`checks: ${Object.entries(problems).map(([k, n]) => `${k}=${n}`).join(' ')}`);
        log(`users with active_partner_id: ${u.with_active}; accounts with >1 companion: ${m.n}`);
        log(`max batch ${maxBatchMs} ms, lock retries ${lockRetries}, duration ${durationMs} ms`);
        if (result.status === 'done') {
            await sql.unsafe(`
                INSERT INTO public.mc_backfill_runs (name, completed_at, stats) VALUES ($1, now(), $2::jsonb)
                ON CONFLICT (name) DO UPDATE SET completed_at = now(), stats = EXCLUDED.stats`,
                [BACKFILL_NAME, JSON.stringify(result)]);
            log('done; marked complete');
        } else {
            log('finished with problems; NOT marked complete (will retry on next start)');
        }
        return result;
    } finally {
        await sql.unsafe(`SELECT pg_advisory_unlock($1)`, [ADVISORY_LOCK_KEY]).catch(() => {});
    }
}

/** Entry point. Always resolves to 0: the backfill must never take the app down. */
export async function main(env: Record<string, string | undefined> = process.env, log: (m: string) => void = defaultLog): Promise<number> {
    if (env.MC_BACKFILL_DISABLED === '1') { log('disabled (MC_BACKFILL_DISABLED=1)'); return 0; }
    const url = env.DATABASE_URL;
    if (!url) { log('DATABASE_URL not set; skipping'); return 0; }
    const budgetMs = Number(env.MC_BACKFILL_BUDGET_MS) || 15 * 60 * 1000;
    let sql: Sql | undefined;
    let timer: NodeJS.Timeout | undefined;
    try {
        const postgres = (await import('postgres')).default as any;
        sql = postgres(url, {
            max: 1, idle_timeout: 20, connect_timeout: 10, onnotice: () => {},
            // Session settings at connect time too, so a reconnect keeps them.
            connection: { application_name: 'mc-backfill', lock_timeout: '5s', statement_timeout: '60s' },
        }) as Sql;
        const budget = new Promise<'budget'>((r) => { timer = setTimeout(() => r('budget'), budgetMs); });
        const run = runBackfill(sql, { batchSize: Number(env.MC_BACKFILL_BATCH) || 2000, force: env.MC_BACKFILL_FORCE === '1', log });
        run.catch(() => {}); // if the budget wins, closing the connection rejects this; already handled below
        const outcome = await Promise.race([run, budget]);
        if (outcome === 'budget') log(`time budget of ${budgetMs} ms reached; stopping (finished batches are kept; next start continues)`);
    } catch (e: any) {
        // Never echo the connection string; postgres errors don't include the password.
        log(`error (${e?.code ?? 'unknown'}): ${String(e?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, '<url>').slice(0, 300)}; app keeps serving`);
    } finally {
        if (timer) clearTimeout(timer);
        if (sql) await sql.end({ timeout: 0 }).catch(() => {});
    }
    return 0;
}

if (/mc-backfill\.(js|ts)$/.test(process.argv[1] ?? '')) {
    main().then((code) => process.exit(code), () => process.exit(0));
}
