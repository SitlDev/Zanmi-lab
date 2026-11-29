-- ============================================================
-- FK Type Consistency Fix (Type-Adaptive)
-- Ensures user_id columns match the actual type of users.id
-- ============================================================
--
-- CONTEXT:
-- - Production database has users.id as TEXT (not UUID as schema suggests)
-- - This migration adapts to whatever type users.id actually is
-- - No-op if columns already match the users.id type
--
-- IDEMPOTENT: Safe to run multiple times
-- ============================================================

-- Log the actual users.id type for debugging
DO $$
DECLARE
    users_id_type TEXT;
BEGIN
    SELECT data_type INTO users_id_type
    FROM information_schema.columns
    WHERE table_schema = 'public' 
      AND table_name = 'users' 
      AND column_name = 'id';
    
    IF users_id_type IS NULL THEN
        RAISE NOTICE 'FK Type Fix: users table or id column not found - skipping';
        RETURN;
    END IF;
    
    RAISE NOTICE 'FK Type Fix: users.id is type %', users_id_type;
END $$;

-- Ensure bug_reports.user_id matches users.id type
DO $$
DECLARE
    users_id_type TEXT;
    col_type TEXT;
BEGIN
    -- Get the actual users.id type
    SELECT data_type INTO users_id_type
    FROM information_schema.columns
    WHERE table_schema = 'public' 
      AND table_name = 'users' 
      AND column_name = 'id';
    
    IF users_id_type IS NULL THEN
        RAISE NOTICE 'bug_reports fix: users table not found, skipping';
        RETURN;
    END IF;
    
    -- Get bug_reports.user_id type
    SELECT data_type INTO col_type
    FROM information_schema.columns
    WHERE table_schema = 'public' 
      AND table_name = 'bug_reports' 
      AND column_name = 'user_id';
    
    IF col_type IS NULL THEN
        RAISE NOTICE 'bug_reports fix: table does not exist yet, skipping';
        RETURN;
    END IF;
    
    IF col_type = users_id_type THEN
        RAISE NOTICE 'bug_reports.user_id already matches users.id type (%)', users_id_type;
        RETURN;
    END IF;
    
    RAISE NOTICE 'bug_reports.user_id is %, converting to % to match users.id...', col_type, users_id_type;
    
    -- Drop existing FK constraint
    BEGIN
        ALTER TABLE public.bug_reports 
        DROP CONSTRAINT IF EXISTS bug_reports_user_id_fkey;
    EXCEPTION WHEN undefined_object THEN
        NULL;
    END;
    
    -- Alter column type to match users.id
    IF users_id_type = 'uuid' THEN
        ALTER TABLE public.bug_reports 
        ALTER COLUMN user_id TYPE UUID USING user_id::uuid;
    ELSIF users_id_type = 'text' OR users_id_type = 'character varying' THEN
        ALTER TABLE public.bug_reports 
        ALTER COLUMN user_id TYPE TEXT USING user_id::text;
    END IF;
    
    -- Re-add FK constraint
    ALTER TABLE public.bug_reports
    ADD CONSTRAINT bug_reports_user_id_fkey 
    FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
    
    RAISE NOTICE 'bug_reports.user_id converted to % successfully', users_id_type;
END $$;

-- Ensure user_redemptions.user_id matches users.id type
DO $$
DECLARE
    users_id_type TEXT;
    col_type TEXT;
BEGIN
    SELECT data_type INTO users_id_type
    FROM information_schema.columns
    WHERE table_schema = 'public' 
      AND table_name = 'users' 
      AND column_name = 'id';
    
    IF users_id_type IS NULL THEN
        RAISE NOTICE 'user_redemptions fix: users table not found, skipping';
        RETURN;
    END IF;
    
    SELECT data_type INTO col_type
    FROM information_schema.columns
    WHERE table_schema = 'public' 
      AND table_name = 'user_redemptions' 
      AND column_name = 'user_id';
    
    IF col_type IS NULL THEN
        RAISE NOTICE 'user_redemptions fix: table does not exist yet, skipping';
        RETURN;
    END IF;
    
    IF col_type = users_id_type THEN
        RAISE NOTICE 'user_redemptions.user_id already matches users.id type (%)', users_id_type;
        RETURN;
    END IF;
    
    RAISE NOTICE 'user_redemptions.user_id is %, converting to %...', col_type, users_id_type;
    
    BEGIN
        ALTER TABLE public.user_redemptions 
        DROP CONSTRAINT IF EXISTS user_redemptions_user_id_fkey;
    EXCEPTION WHEN undefined_object THEN
        NULL;
    END;
    
    IF users_id_type = 'uuid' THEN
        ALTER TABLE public.user_redemptions 
        ALTER COLUMN user_id TYPE UUID USING user_id::uuid;
    ELSIF users_id_type = 'text' OR users_id_type = 'character varying' THEN
        ALTER TABLE public.user_redemptions 
        ALTER COLUMN user_id TYPE TEXT USING user_id::text;
    END IF;
    
    ALTER TABLE public.user_redemptions
    ADD CONSTRAINT user_redemptions_user_id_fkey 
    FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
    
    RAISE NOTICE 'user_redemptions.user_id converted to % successfully', users_id_type;
END $$;

-- Add FK constraint to image_quota if it exists but lacks FK
DO $$
DECLARE
    users_id_type TEXT;
BEGIN
    SELECT data_type INTO users_id_type
    FROM information_schema.columns
    WHERE table_schema = 'public' 
      AND table_name = 'users' 
      AND column_name = 'id';
    
    IF users_id_type IS NULL THEN
        RAISE NOTICE 'image_quota fix: users table not found, skipping';
        RETURN;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'image_quota'
    ) THEN
        RAISE NOTICE 'image_quota fix: table does not exist yet, skipping';
        RETURN;
    END IF;
    
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = 'public' 
          AND table_name = 'image_quota'
          AND constraint_type = 'FOREIGN KEY'
    ) THEN
        RAISE NOTICE 'image_quota already has FK constraint';
        RETURN;
    END IF;
    
    ALTER TABLE public.image_quota
    ADD CONSTRAINT image_quota_user_id_fkey 
    FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
    RAISE NOTICE 'Added FK constraint to image_quota.user_id';
END $$;
