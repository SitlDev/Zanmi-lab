-- ═══════════════════════════════════════════════════════════════════════════════
-- Multi-companion PR 1: verification. Read-only (SELECTs only).
--
--   Per-user row counts, before and after (the diff must be empty: no row is added or lost):
--     psql "$DATABASE_URL" -X -A -t -v mode=counts -f scripts/multi-companion/verify.sql > before.txt
--     … run the migration + backfill …
--     psql "$DATABASE_URL" -X -A -t -v mode=counts -f scripts/multi-companion/verify.sql > after.txt
--     diff before.txt after.txt && echo "counts identical"
--
--   Post-backfill checks (every number in the "problem" columns must be 0):
--     psql "$DATABASE_URL" -X -v mode=checks -f scripts/multi-companion/verify.sql
-- ═══════════════════════════════════════════════════════════════════════════════
\set ON_ERROR_STOP 1
\if :{?mode}
\else
  \set mode checks
\endif
SELECT :'mode' = 'counts' AS is_counts \gset

\if :is_counts
-- table | user_id | rows   (one line per user per table; sorted, so before/after diff cleanly)
SELECT string_agg(
         format('SELECT %L AS t, user_id::text AS u, count(*) AS n FROM public.%I GROUP BY 2', c.table_name, c.table_name),
         ' UNION ALL ') || ' ORDER BY 1, 2'
FROM information_schema.columns c
WHERE c.table_schema = 'public' AND c.column_name = 'user_id'
  AND c.table_name = ANY (ARRAY['partners','partner_lore','discovery','partner_milestones','partner_letters','memoirs',
                                'media','media_jobs','calls','wish_items','relationship_state',
                                'messages','letters','conversation_contexts','user_uploaded_images'])
\gexec
\else
\echo '== 1. Per table: rows still without partner_id although the owner has a companion (problem: must be 0)'
SELECT string_agg(format($q$
    SELECT %1$L AS table_name,
           count(*) AS total_rows,
           count(*) FILTER (WHERE x.partner_id IS NOT NULL) AS with_partner,
           count(*) FILTER (WHERE x.partner_id IS NULL AND u.active_partner_id IS NOT NULL) AS problem_unfilled,
           count(*) FILTER (WHERE x.partner_id IS NULL AND u.active_partner_id IS NULL) AS owner_has_no_companion,
           count(*) FILTER (WHERE x.partner_id IS NOT NULL AND p.id IS NULL) AS problem_missing_partner,
           count(*) FILTER (WHERE p.id IS NOT NULL AND p.user_id::text <> x.user_id::text) AS problem_other_users_partner
    FROM public.%1$I x
    LEFT JOIN public.users u ON u.id::text = x.user_id::text
    LEFT JOIN public.partners p ON p.id::text = x.partner_id::text$q$, c.table_name), ' UNION ALL ') || ' ORDER BY 1'
FROM information_schema.columns c
WHERE c.table_schema = 'public' AND c.column_name = 'partner_id'
  AND c.table_name = ANY (ARRAY['partner_lore','discovery','partner_milestones','partner_letters','memoirs',
                                'media','media_jobs','calls','wish_items','relationship_state',
                                'messages','letters','conversation_contexts'])
\gexec

\echo '== 2. Users: companion pointer (problem columns must be 0)'
SELECT count(*) FILTER (WHERE EXISTS (SELECT 1 FROM public.partners p WHERE p.user_id::text = u.id::text)) AS users_with_companion,
       count(*) FILTER (WHERE u.active_partner_id IS NOT NULL) AS pointer_set,
       count(*) FILTER (WHERE u.active_partner_id IS NULL
                          AND EXISTS (SELECT 1 FROM public.partners p WHERE p.user_id::text = u.id::text)) AS problem_pointer_missing,
       count(*) FILTER (WHERE u.active_partner_id IS NOT NULL AND NOT EXISTS (
                          SELECT 1 FROM public.partners p
                          WHERE p.id = u.active_partner_id AND p.user_id::text = u.id::text)) AS problem_pointer_wrong_owner,
       count(*) FILTER (WHERE u.active_partner_id IS NOT NULL AND u.active_partner_id IS DISTINCT FROM (
                          SELECT p.id FROM public.partners p WHERE p.user_id::text = u.id::text ORDER BY p.ctid LIMIT 1)) AS pointer_differs_from_app_pick
FROM public.users u;

\echo '== 3. Accounts with more than one companion row today (check these by hand; the app shows the lowest-ctid one)'
SELECT left(u.email, 3) || '…' AS email_prefix, u.id::text AS user_id, count(p.*) AS companions,
       string_agg(p.name || ' (' || p.id::text || ')', ', ' ORDER BY p.ctid) AS names_in_app_order,
       (SELECT name FROM public.partners WHERE id = u.active_partner_id) AS active
FROM public.users u JOIN public.partners p ON p.user_id::text = u.id::text
GROUP BY u.id, u.email, u.active_partner_id HAVING count(p.*) > 1 ORDER BY 3 DESC;

\echo '== 4. Constraints and indexes from this migration (all should be valid)'
SELECT conrelid::regclass AS table_name, conname, convalidated FROM pg_constraint
WHERE conname LIKE '%\_mc\_%' ESCAPE '\' ORDER BY 1;
SELECT i.relname AS index_name, x.indisvalid FROM pg_index x JOIN pg_class i ON i.oid = x.indexrelid
WHERE i.relname LIKE 'idx\_%\_user\_partner' ESCAPE '\' OR i.relname = 'idx_partners_user_active' ORDER BY 1;
\endif
