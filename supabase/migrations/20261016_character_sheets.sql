-- Migration: Add character sheet support for enhanced avatar consistency
-- Date: 2026-10-16
-- 
-- MANUAL APPLY REQUIRED: This migration must be run manually against Railway Postgres.
-- Run with: psql $DATABASE_URL -f supabase/migrations/20261016_character_sheets.sql
--
-- Purpose: Store character sheets (multi-angle reference images) and generation
-- parameters for each companion to ensure absolute visual consistency.
--
-- New columns:
-- - character_sheet_url: URL to the full character sheet image (front, 3/4, profile, close-up)
-- - face_closeup_url: URL to the cropped face close-up for IP-Adapter reference
-- - avatar_seed: Fixed seed for deterministic generation
-- - avatar_sampler: Fixed sampler (e.g. "DPM++ 2M Karras")
-- - avatar_guidance_scale: Fixed CFG scale for portraits
-- - character_sheet_generated_at: Timestamp when sheet was generated

-- 1. Add character sheet columns
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS character_sheet_url TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS face_closeup_url TEXT;

-- 2. Add fixed generation parameters for consistency
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS avatar_seed BIGINT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS avatar_sampler TEXT DEFAULT 'DPM++ 2M Karras';
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS avatar_guidance_scale NUMERIC(4,2) DEFAULT 7.0;

-- 3. Add timestamp for sheet generation
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS character_sheet_generated_at TIMESTAMPTZ;

-- 4. Create index for companions needing character sheet generation
CREATE INDEX IF NOT EXISTS idx_partners_needs_character_sheet 
ON public.partners (id) 
WHERE character_sheet_url IS NULL AND avatar_id IS NOT NULL;

-- 5. Add feature flags table entry for face similarity check (if table exists)
-- This is optional - if feature_flags table doesn't exist, skip this
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'feature_flags') THEN
        INSERT INTO public.feature_flags (name, enabled, description)
        VALUES (
            'face_similarity_check',
            false,
            'Enable lightweight face-similarity check versus reference with automatic retry if below threshold. Requires API access.'
        )
        ON CONFLICT (name) DO NOTHING;
    END IF;
END $$;

-- 6. Add comments for documentation
COMMENT ON COLUMN public.partners.character_sheet_url IS 
'URL to the full character sheet image containing front view, 3/4 view, profile view, and face close-up. Generated at onboarding from locked_appearance.';

COMMENT ON COLUMN public.partners.face_closeup_url IS 
'URL to cropped face close-up extracted from character sheet. Used as IP-Adapter reference for all subsequent image generation.';

COMMENT ON COLUMN public.partners.avatar_seed IS 
'Fixed seed used for all portrait generation. Ensures visual consistency across generations when combined with fixed sampler and guidance.';

COMMENT ON COLUMN public.partners.avatar_sampler IS 
'Fixed sampler name for portrait generation (e.g. DPM++ 2M Karras). Part of the locked generation parameters.';

COMMENT ON COLUMN public.partners.avatar_guidance_scale IS 
'Fixed CFG guidance scale for portrait generation. Part of the locked generation parameters.';

COMMENT ON COLUMN public.partners.character_sheet_generated_at IS 
'Timestamp when the character sheet was generated. Used for cache invalidation and regeneration tracking.';
