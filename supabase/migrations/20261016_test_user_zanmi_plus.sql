-- ============================================================
-- Grant Zanmi+ to Test User
-- Sets plan_id='soulmate' for the specified test email
-- ============================================================
-- 
-- IDEMPOTENT: Safe to run multiple times
-- NO STRIPE CHANGES: Only updates local database
-- 
-- Test user email: mario-zanmi@mail.grokbot.com
-- ============================================================

-- Update the user's plan to 'soulmate' (Zanmi+ tier)
-- Also set any related subscription status columns the app checks
UPDATE public.users
SET 
    plan_id = 'soulmate',
    -- Ensure credits are available for Zanmi+ features
    credits = COALESCE(credits, 0) + CASE WHEN plan_id != 'soulmate' THEN 100 ELSE 0 END,
    -- Update metadata to reflect Zanmi+ benefits
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
        'zanmi_plus_granted', true,
        'zanmi_plus_granted_at', NOW()::text,
        'daily_images', 999,
        'bonus_images', 100
    )
WHERE email = 'mario-zanmi@mail.grokbot.com';

-- Log the change (optional, for audit trail)
DO $$
DECLARE
    affected_rows INTEGER;
BEGIN
    GET DIAGNOSTICS affected_rows = ROW_COUNT;
    IF affected_rows > 0 THEN
        RAISE NOTICE 'Granted Zanmi+ (plan_id=soulmate) to mario-zanmi@mail.grokbot.com';
    ELSE
        RAISE NOTICE 'User mario-zanmi@mail.grokbot.com not found (may need to sign up first)';
    END IF;
END $$;
