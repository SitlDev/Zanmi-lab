-- ═══════════════════════════════════════════════════════════════════════════════
-- Referrals (two-sided reward). Additive only, safe to run on deploy.
--
--   * users.referral_code: nullable text, no default (metadata-only, no table rewrite).
--     Filled lazily the first time a user opens their invite link. Unique when set.
--   * referrals: new table, one row per referred user (referee_id is unique, so a person can only
--     ever be referred once). Status: pending -> rewarded, or rejected / capped.
--
-- Nothing is dropped, renamed or changed. Existing rows are untouched.
-- The id column types copy users.id, so this works whether ids are uuid or text.
-- Runs in one transaction (scripts/run-migrations.ts); lock_timeout makes a busy table fail fast.
-- Re-running is a no-op. Rollback: DROP TABLE referrals; DROP INDEX users_referral_code_key;
--   ALTER TABLE users DROP COLUMN referral_code;
-- ═══════════════════════════════════════════════════════════════════════════════

SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
    uid_type text;
BEGIN
    IF to_regclass('public.users') IS NULL THEN
        RAISE NOTICE '[referrals] users table missing, skipping';
        RETURN;
    END IF;

    SELECT format_type(a.atttypid, a.atttypmod) INTO uid_type
    FROM pg_attribute a
    WHERE a.attrelid = 'public.users'::regclass AND a.attname = 'id' AND NOT a.attisdropped;

    ALTER TABLE public.users ADD COLUMN IF NOT EXISTS referral_code text NULL;
    COMMENT ON COLUMN public.users.referral_code IS
        'referrals: this user''s invite code (created lazily, unique when set).';

    CREATE UNIQUE INDEX IF NOT EXISTS users_referral_code_key
        ON public.users (referral_code) WHERE referral_code IS NOT NULL;

    IF to_regclass('public.referrals') IS NULL THEN
        EXECUTE format($f$
            CREATE TABLE public.referrals (
                id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                referrer_id             %1$s NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
                referee_id              %1$s NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
                code                    text NOT NULL,
                status                  text NOT NULL DEFAULT 'pending'
                                        CHECK (status IN ('pending', 'rewarded', 'rejected', 'capped')),
                reject_reason           text NULL,
                created_at              timestamptz NOT NULL DEFAULT now(),
                referee_discount_at     timestamptz NULL,
                referee_paid_at         timestamptz NULL,
                rewarded_at             timestamptz NULL,
                reward_cents            integer NULL,
                stripe_invoice_id       text NULL,
                stripe_balance_txn_id   text NULL,
                CONSTRAINT referrals_referee_key UNIQUE (referee_id),
                CONSTRAINT referrals_no_self CHECK (referrer_id <> referee_id)
            )
        $f$, uid_type);

        CREATE INDEX referrals_referrer_status_idx ON public.referrals (referrer_id, status);
    END IF;
END $$;
