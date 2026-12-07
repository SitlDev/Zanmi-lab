-- Zanmi long-term fact store (layer 3 of the memory plan). Applied by the deploy migration runner; the app also
-- creates the table on first use (lib/memory-facts.ts, same statement) if it is missing.
-- scope 'user': shared by all of a user's companions (name, job, city only; partner_id NULL).
-- scope 'relationship': belongs to one companion. Embeddings are real[] compared in the app (no extension needed).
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
