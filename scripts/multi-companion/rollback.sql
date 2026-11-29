-- ═══════════════════════════════════════════════════════════════════════════════
-- Multi-companion PR 1: rollback. Undoes 20261120_multi_companion_schema.sql + backfill.sql.
--     psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/multi-companion/rollback.sql
--
-- Safe while the app is on PR 1 code (nothing reads these columns yet). Loses no user data: every value
-- removed is derived from user_id. Do NOT run after PR 4 (second companions) without hiding them first.
--
-- Drops ONLY what this migration added:
--   * partner_id columns carrying the "added by 20261120_multi_companion_schema" marker
--     (messages / letters / conversation_contexts keep their original partner_id and its values),
--   * users.active_partner_id, partners.archived_at, the *_mc_* constraints, the idx_*_user_partner indexes.
-- Then removes the schema_migrations row, so the migration can be applied again later.
-- To keep backfilled partner_id values on messages/letters (the original columns), nothing is reset there.
-- ═══════════════════════════════════════════════════════════════════════════════
\set ON_ERROR_STOP 1

-- Indexes first (CONCURRENTLY, outside a transaction).
SELECT format('DROP INDEX CONCURRENTLY IF EXISTS public.%I', i.relname)
FROM pg_class i
WHERE i.relkind = 'i' AND (i.relname LIKE 'idx\_%\_user\_partner' ESCAPE '\' OR i.relname = 'idx_partners_user_active')
\gexec

BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
DECLARE r record;
BEGIN
    FOR r IN SELECT conrelid::regclass AS tbl, conname FROM pg_constraint
             WHERE conname LIKE '%\_mc\_%' ESCAPE '\' LOOP
        EXECUTE format('ALTER TABLE %s DROP CONSTRAINT IF EXISTS %I', r.tbl, r.conname);
    END LOOP;

    FOR r IN SELECT c.relname AS tbl, a.attname AS col
             FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
             JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
             WHERE NOT a.attisdropped AND a.attnum > 0
               AND col_description(a.attrelid, a.attnum) = 'multi-companion: added by 20261120_multi_companion_schema' LOOP
        EXECUTE format('ALTER TABLE public.%I DROP COLUMN IF EXISTS %I', r.tbl, r.col);
        RAISE NOTICE '[rollback] dropped %.%', r.tbl, r.col;
    END LOOP;

    ALTER TABLE public.partners DROP COLUMN IF EXISTS archived_at;

    IF to_regclass('public.schema_migrations') IS NOT NULL THEN
        DELETE FROM public.schema_migrations WHERE filename = '20261120_multi_companion_schema.sql';
    END IF;
END $$;
COMMIT;
\echo '[rollback] done'
