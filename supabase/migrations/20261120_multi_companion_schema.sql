-- ═══════════════════════════════════════════════════════════════════════════════
-- Multi-companion support, PR 1 of 5: additive schema only (safe to run on deploy).
--
-- Runs automatically on deploy (scripts/run-migrations.ts, one transaction). Everything here is
-- metadata-only and finishes in milliseconds on any table size:
--   * new NULLable columns with no default (no table rewrite),
--   * foreign keys added NOT VALID (no table scan; checked for new rows only),
--   * lock_timeout so a busy table makes the deploy fail fast instead of queueing every query behind it.
-- Nothing is dropped, renamed, or changed. The app ignores these columns until PR 2.
--
-- NOT done here (run by hand, see scripts/multi-companion/README.md): the batched backfill, the
-- CONCURRENTLY-built indexes and the VALIDATE CONSTRAINT step. Those can take a while on big tables.
--
-- Column types copy partners.id, so this works whether ids are uuid or text (the repo's schema.sql says
-- uuid, but several migrations reference users(id) as TEXT, so production may use text).
-- Tables that don't exist are skipped. Re-running is a no-op.
-- Rollback: scripts/multi-companion/rollback.sql
-- ═══════════════════════════════════════════════════════════════════════════════

SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
    pid_type text;
    t text;
    -- Companion-scoped tables. Shared per-user data (user_uploaded_images, image_quota, user_settings)
    -- deliberately gets no partner_id: selfies, face references and photo quota are shared across companions.
    scoped_tables text[] := ARRAY[
        'partner_lore', 'discovery', 'partner_milestones', 'partner_letters', 'memoirs',
        'media', 'media_jobs', 'calls', 'wish_items', 'relationship_state',
        -- already have partner_id (only backfilled / indexed later):
        'messages', 'letters', 'conversation_contexts'
    ];
BEGIN
    IF to_regclass('public.partners') IS NULL OR to_regclass('public.users') IS NULL THEN
        RAISE NOTICE '[multi-companion] users/partners missing, skipping';
        RETURN;
    END IF;

    SELECT format_type(a.atttypid, a.atttypmod) INTO pid_type
    FROM pg_attribute a
    WHERE a.attrelid = 'public.partners'::regclass AND a.attname = 'id' AND NOT a.attisdropped;

    -- 1. Archive-only v1: hidden companions (archived, or extra after a downgrade) keep all their data.
    ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS archived_at timestamptz NULL;
    COMMENT ON COLUMN public.partners.archived_at IS
        'multi-companion: set when a companion is archived. Never delete companions in v1.';

    -- 2. Active companion pointer.
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'active_partner_id') THEN
        EXECUTE format('ALTER TABLE public.users ADD COLUMN active_partner_id %s NULL', pid_type);
        EXECUTE 'COMMENT ON COLUMN public.users.active_partner_id IS ''multi-companion: added by 20261120_multi_companion_schema''';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_mc_active_partner_fk') THEN
        ALTER TABLE public.users ADD CONSTRAINT users_mc_active_partner_fk
            FOREIGN KEY (active_partner_id) REFERENCES public.partners(id) ON DELETE SET NULL NOT VALID;
    END IF;

    -- 3. partner_id on every companion-scoped table.
    FOREACH t IN ARRAY scoped_tables LOOP
        IF to_regclass('public.' || t) IS NULL THEN
            RAISE NOTICE '[multi-companion] table % not found, skipping', t;
            CONTINUE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                       WHERE table_schema = 'public' AND table_name = t AND column_name = 'user_id') THEN
            RAISE NOTICE '[multi-companion] table % has no user_id, skipping', t;
            CONTINUE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                       WHERE table_schema = 'public' AND table_name = t AND column_name = 'partner_id') THEN
            EXECUTE format('ALTER TABLE public.%I ADD COLUMN partner_id %s NULL', t, pid_type);
            -- The marker lets rollback.sql drop only the columns this migration added.
            EXECUTE format('COMMENT ON COLUMN public.%I.partner_id IS %L', t,
                           'multi-companion: added by 20261120_multi_companion_schema');
        END IF;
        -- ON DELETE SET NULL: removing a companion row can never take memories/photos/messages with it.
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = t || '_mc_partner_fk')
           AND NOT EXISTS (  -- existing FK on partner_id (messages, letters, conversation_contexts) is kept as is
               SELECT 1 FROM pg_constraint c
               JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
               WHERE c.conrelid = ('public.' || t)::regclass AND c.contype = 'f' AND a.attname = 'partner_id') THEN
            EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (partner_id) REFERENCES public.partners(id) ON DELETE SET NULL NOT VALID',
                           t, t || '_mc_partner_fk');
        END IF;
    END LOOP;

    RAISE NOTICE '[multi-companion] schema ready (partner id type %). Run scripts/multi-companion/backfill.sql next.', pid_type;
END $$;
