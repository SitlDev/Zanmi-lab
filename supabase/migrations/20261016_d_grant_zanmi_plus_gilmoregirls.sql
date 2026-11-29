-- ============================================================
-- Grant Zanmi+ to User (retry)
-- Safely upgrades exactly one matching user to soulmate plan
-- ============================================================
-- 
-- NOTE: This is a retry of 20261016_c_grant_zanmi_plus_anastasia.sql
-- which was incorrectly marked as "objects exist" by the migration
-- runner without actually executing.
--
-- IDEMPOTENT: Safe to run multiple times
-- SAFE: Only acts if EXACTLY ONE user matches the search
-- NO STRIPE CHANGES: Only updates local database
-- ============================================================

DO $$
DECLARE
    match_count INTEGER;
    matched_user_id TEXT;
    current_plan TEXT;
    current_credits INTEGER;
    new_plan TEXT;
    new_credits INTEGER;
BEGIN
    -- Count matching users by exact email (case-insensitive)
    SELECT COUNT(*) INTO match_count
    FROM public.users
    WHERE lower(email) = lower('gilmoregirls28@gmail.com');
    
    -- Safety check: only proceed if exactly one match
    IF match_count = 0 THEN
        RAISE NOTICE 'Gilmore Girls upgrade: 0 users matched email criteria. No changes made.';
        RETURN;
    ELSIF match_count > 1 THEN
        RAISE NOTICE 'Gilmore Girls upgrade: % users matched email criteria. Ambiguous - no changes made.', match_count;
        RETURN;
    END IF;
    
    -- Exactly one match - fetch the user details
    SELECT id, plan_id, COALESCE(credits, 0) INTO matched_user_id, current_plan, current_credits
    FROM public.users
    WHERE lower(email) = lower('gilmoregirls28@gmail.com');
    
    -- Log current state before any change
    RAISE NOTICE 'Gilmore Girls upgrade: BEFORE - user_id=%, plan_id=%, credits=%', matched_user_id, current_plan, current_credits;
    
    -- Check if already upgraded
    IF current_plan = 'soulmate' THEN
        RAISE NOTICE 'Gilmore Girls upgrade: User % already has plan_id=soulmate. No changes needed.', matched_user_id;
        RETURN;
    END IF;
    
    -- Upgrade the single matched user
    UPDATE public.users
    SET 
        plan_id = 'soulmate',
        credits = GREATEST(COALESCE(credits, 0), 100),
        metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
            'upgraded_by_admin', true,
            'upgraded_at', NOW()::text,
            'previous_plan', current_plan
        )
    WHERE id = matched_user_id
    RETURNING plan_id, credits INTO new_plan, new_credits;
    
    RAISE NOTICE 'Gilmore Girls upgrade: SUCCESS - user % upgraded', matched_user_id;
    RAISE NOTICE 'Gilmore Girls upgrade: AFTER - plan_id=%, credits=%', new_plan, new_credits;
END $$;
