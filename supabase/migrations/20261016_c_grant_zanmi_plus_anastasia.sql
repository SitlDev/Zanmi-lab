-- ============================================================
-- Grant Zanmi+ to User: Gilmore Girls email
-- Safely upgrades exactly one matching user to soulmate plan
-- ============================================================
-- 
-- IDEMPOTENT: Safe to run multiple times
-- SAFE: Only acts if EXACTLY ONE user matches the search
-- NO STRIPE CHANGES: Only updates local database
-- 
-- Search criteria: fuzzy match on email local part for 'gilmoregirl' variants
-- Catches: gilmoregirls@, gilmore.girls@, gilmore_girls123@, etc.
-- ============================================================

DO $$
DECLARE
    match_count INTEGER;
    matched_user_id TEXT;
    current_plan TEXT;
BEGIN
    -- Count matching users first (avoid MAX(uuid) which doesn't exist)
    SELECT COUNT(*) INTO match_count
    FROM public.users
    WHERE lower(regexp_replace(split_part(email, '@', 1), '[^a-z0-9]', '', 'g')) LIKE '%gilmoregirl%';
    
    -- Safety check: only proceed if exactly one match
    IF match_count = 0 THEN
        RAISE NOTICE 'Gilmore Girls upgrade: 0 users matched email criteria. No changes made.';
        RETURN;
    ELSIF match_count > 1 THEN
        RAISE NOTICE 'Gilmore Girls upgrade: % users matched email criteria. Ambiguous - no changes made.', match_count;
        RETURN;
    END IF;
    
    -- Exactly one match - fetch the user details
    SELECT id, plan_id INTO matched_user_id, current_plan
    FROM public.users
    WHERE lower(regexp_replace(split_part(email, '@', 1), '[^a-z0-9]', '', 'g')) LIKE '%gilmoregirl%';
    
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
    WHERE id = matched_user_id;
    
    RAISE NOTICE 'Gilmore Girls upgrade: SUCCESS - Granted Zanmi+ (plan_id=soulmate) to user %', matched_user_id;
END $$;
