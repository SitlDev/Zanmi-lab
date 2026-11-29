-- ═══════════════════════════════════════════════════════════════════════════════
-- Multi-companion PR 1: read-only schema check. SELECTs only; safe on production.
--     psql "$DATABASE_URL" -X -f scripts/multi-companion/schema-check.sql
-- Confirms the live columns match what 20261120_multi_companion_schema.sql assumes.
-- ═══════════════════════════════════════════════════════════════════════════════
BEGIN TRANSACTION READ ONLY;

-- 1) id / user_id / partner_id columns per table. Expect:
--    * partners.id and users.id present (any type; the migration copies partners.id's type),
--    * every listed table that exists has user_id,
--    * partner_id present today only on messages / letters / conversation_contexts (same type as partners.id),
--    * users.active_partner_id and partners.archived_at ABSENT before the deploy.
SELECT t.tbl                                     AS table_name,
       (to_regclass('public.' || t.tbl) IS NOT NULL) AS table_exists,
       c.column_name,
       c.data_type,
       c.is_nullable
FROM unnest(ARRAY['users','partners','partner_lore','discovery','partner_milestones','partner_letters',
                  'memoirs','media','media_jobs','calls','wish_items','relationship_state','messages',
                  'letters','conversation_contexts','user_uploaded_images']) AS t(tbl)
LEFT JOIN information_schema.columns c
       ON c.table_schema = 'public' AND c.table_name = t.tbl
      AND c.column_name IN ('id','user_id','partner_id','active_partner_id','archived_at')
ORDER BY t.tbl, c.column_name;

-- 2) Type agreement: every user_id should have users.id's type, every partner_id partners.id's type.
SELECT c.table_name, c.column_name, c.data_type,
       CASE WHEN c.column_name = 'user_id'
            THEN (SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='id')
            ELSE (SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='partners' AND column_name='id')
       END AS expected_type
FROM information_schema.columns c
WHERE c.table_schema = 'public' AND c.column_name IN ('user_id','partner_id','active_partner_id')
  AND c.table_name IN ('users','partners','partner_lore','discovery','partner_milestones','partner_letters','memoirs',
                       'media','media_jobs','calls','wish_items','relationship_state','messages','letters','conversation_contexts')
ORDER BY 1, 2;

-- 3) Existing foreign keys on partner_id / user_id (migration skips adding one when a partner_id FK exists).
SELECT conrelid::regclass AS table_name, conname, convalidated, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'f' AND connamespace = 'public'::regnamespace
  AND pg_get_constraintdef(oid) ~ '\((partner_id|user_id|active_partner_id)\)'
ORDER BY 1, 2;

-- 4) Anything from this migration already present? (expect 0 rows before deploy)
SELECT 'column' AS kind, table_name || '.' || column_name AS name FROM information_schema.columns
 WHERE table_schema='public' AND ((table_name='users' AND column_name='active_partner_id') OR (table_name='partners' AND column_name='archived_at'))
UNION ALL SELECT 'constraint', conname FROM pg_constraint WHERE conname LIKE '%\_mc\_%'
UNION ALL SELECT 'migration row', filename FROM schema_migrations WHERE filename LIKE '%multi_companion%';

-- 5) Sizes (to pick a batch size) and accounts that already have more than one companion row.
SELECT relname AS table_name, n_live_tup AS approx_rows
FROM pg_stat_user_tables WHERE schemaname = 'public'
  AND relname IN ('users','partners','messages','media','discovery','partner_lore','memoirs','letters','conversation_contexts')
ORDER BY n_live_tup DESC;
SELECT count(*) AS users_with_multiple_companions
FROM (SELECT user_id FROM partners GROUP BY user_id HAVING count(*) > 1) x;

ROLLBACK;
