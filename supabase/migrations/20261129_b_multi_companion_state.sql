-- Zanmi Lab · Multiple companions (PR 3/4 of the multi-companion plan).
-- relationship_state was one row per user (PRIMARY KEY user_id). Each companion now gets its own row:
-- unique (user_id, partner_id). Run AFTER scripts/multi-companion/backfill.sql has filled partner_id.
-- Idempotent. Needs Postgres 15+ (NULLS NOT DISTINCT).

SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
    pk_name text;
    pk_cols text[];
BEGIN
    IF to_regclass('public.relationship_state') IS NULL THEN
        RAISE NOTICE '[mc-state] relationship_state missing, skipping';
        RETURN;
    END IF;

    -- 1. Fill any partner_id still NULL with the user's current companion (same pick as the app).
    UPDATE public.relationship_state rs
       SET partner_id = COALESCE(
             (SELECT u.active_partner_id FROM public.users u
               JOIN public.partners p ON p.id = u.active_partner_id AND p.user_id = u.id
              WHERE u.id = rs.user_id),
             (SELECT p.id FROM public.partners p WHERE p.user_id = rs.user_id AND p.archived_at IS NULL ORDER BY p.ctid LIMIT 1))
     WHERE rs.partner_id IS NULL;

    -- 2. Drop the old one-row-per-user primary key (only if it is exactly (user_id)).
    SELECT c.conname, array_agg(a.attname ORDER BY a.attnum)
      INTO pk_name, pk_cols
      FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
     WHERE c.conrelid = 'public.relationship_state'::regclass AND c.contype = 'p'
     GROUP BY c.conname;
    IF pk_name IS NOT NULL AND pk_cols = ARRAY['user_id']::text[] THEN
        EXECUTE format('ALTER TABLE public.relationship_state DROP CONSTRAINT %I', pk_name);
        RAISE NOTICE '[mc-state] dropped primary key %', pk_name;
    END IF;
END $$;

-- 3. One state row per (user, companion). Upserts use ON CONFLICT (user_id, partner_id).
CREATE UNIQUE INDEX IF NOT EXISTS relationship_state_user_partner_uq
    ON public.relationship_state (user_id, partner_id) NULLS NOT DISTINCT;
