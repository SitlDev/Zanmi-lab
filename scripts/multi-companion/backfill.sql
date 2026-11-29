-- ═══════════════════════════════════════════════════════════════════════════════
-- Multi-companion PR 1: backfill + indexes + constraint validation.
-- Run with psql AFTER the deploy migration 20261120_multi_companion_schema.sql:
--     psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -v batch=5000 -f scripts/multi-companion/backfill.sql
--
-- * Idempotent: only fills NULLs, never changes a value that is set. Safe to re-run any time
--   (and again right before PR 2 ships, to catch rows written in between).
-- * Batched: each batch is its own short transaction (COMMIT inside a procedure), so no long row locks.
-- * Indexes are built CONCURRENTLY (no write lock). VALIDATE CONSTRAINT does not block reads/writes.
-- * "Current companion" = exactly what the app shows today: it reads
--   `partners WHERE user_id = … LIMIT 1` with no ORDER BY and no index, i.e. the lowest ctid.
--   Accounts with more than one companion row are listed by verify.sql so they can be checked by hand.
--   If users.active_partner_id is already set, it is kept.
-- ═══════════════════════════════════════════════════════════════════════════════
\set ON_ERROR_STOP 1
\if :{?batch}
\else
  \set batch 5000
\endif

CREATE OR REPLACE PROCEDURE pg_temp.mc_backfill(batch_size int)
LANGUAGE plpgsql AS $proc$
DECLARE
    t text;
    n bigint;
    total bigint;
    scoped_tables text[] := ARRAY[
        'partner_lore', 'discovery', 'partner_milestones', 'partner_letters', 'memoirs',
        'media', 'media_jobs', 'calls', 'wish_items', 'relationship_state',
        'messages', 'letters', 'conversation_contexts'
    ];
BEGIN
    -- 1. Active companion pointer.
    total := 0;
    LOOP
        WITH todo AS (
            SELECT u.id FROM public.users u
            WHERE u.active_partner_id IS NULL
              AND EXISTS (SELECT 1 FROM public.partners p WHERE p.user_id::text = u.id::text)
            LIMIT batch_size
        )
        UPDATE public.users u
        SET active_partner_id = (
            SELECT p.id FROM public.partners p
            WHERE p.user_id::text = u.id::text
            ORDER BY p.ctid
            LIMIT 1)
        FROM todo WHERE u.id = todo.id;
        GET DIAGNOSTICS n = ROW_COUNT;
        total := total + n;
        COMMIT;
        EXIT WHEN n < batch_size;
    END LOOP;
    RAISE NOTICE '[backfill] users.active_partner_id set on % rows', total;

    -- 2. partner_id on every scoped table = the owner's active companion (NULLs only).
    FOREACH t IN ARRAY scoped_tables LOOP
        IF to_regclass('public.' || t) IS NULL OR NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = t AND column_name = 'partner_id') THEN
            RAISE NOTICE '[backfill] % skipped (table or partner_id column missing)', t;
            CONTINUE;
        END IF;
        total := 0;
        LOOP
            EXECUTE format($q$
                WITH todo AS (
                    SELECT x.ctid AS rid, u.active_partner_id AS pid
                    FROM public.%I x
                    JOIN public.users u ON u.id::text = x.user_id::text
                    WHERE x.partner_id IS NULL AND u.active_partner_id IS NOT NULL
                    LIMIT %s
                )
                UPDATE public.%I x SET partner_id = todo.pid
                FROM todo WHERE x.ctid = todo.rid AND x.partner_id IS NULL
            $q$, t, batch_size, t);
            GET DIAGNOSTICS n = ROW_COUNT;
            total := total + n;
            COMMIT;
            EXIT WHEN n = 0;
        END LOOP;
        RAISE NOTICE '[backfill] %.partner_id filled on % rows', t, total;
    END LOOP;
END
$proc$;

CALL pg_temp.mc_backfill(:batch);

-- 3. Indexes (CONCURRENTLY: no write lock; IF NOT EXISTS: re-runnable). Skipped for missing tables.
SELECT format('CREATE INDEX CONCURRENTLY IF NOT EXISTS %I ON public.%I (user_id, partner_id)',
              'idx_' || c.table_name || '_user_partner', c.table_name)
FROM information_schema.columns c
WHERE c.table_schema = 'public' AND c.column_name = 'partner_id'
  AND c.table_name = ANY (ARRAY['partner_lore','discovery','partner_milestones','partner_letters','memoirs',
                                'media','media_jobs','calls','wish_items','relationship_state',
                                'messages','letters','conversation_contexts'])
  AND EXISTS (SELECT 1 FROM information_schema.columns c2
              WHERE c2.table_schema = 'public' AND c2.table_name = c.table_name AND c2.column_name = 'user_id')
ORDER BY c.table_name
\gexec
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_partners_user_active ON public.partners (user_id) WHERE archived_at IS NULL;

-- A failed CONCURRENTLY build leaves an INVALID index; drop it so a re-run rebuilds it.
SELECT format('DROP INDEX CONCURRENTLY IF EXISTS public.%I', i.relname)
FROM pg_index x JOIN pg_class i ON i.oid = x.indexrelid
WHERE NOT x.indisvalid AND i.relname LIKE 'idx\_%\_user\_partner' ESCAPE '\'
\gexec

-- 4. Validate the NOT VALID foreign keys (SHARE UPDATE EXCLUSIVE: reads and writes continue).
SELECT format('ALTER TABLE %s VALIDATE CONSTRAINT %I', conrelid::regclass, conname)
FROM pg_constraint
WHERE conname LIKE '%\_mc\_%' ESCAPE '\' AND NOT convalidated
\gexec

\echo '[backfill] done. Now run scripts/multi-companion/verify.sql'
