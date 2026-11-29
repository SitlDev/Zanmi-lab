-- Migration: Add locked_appearance column for avatar consistency
-- Date: 2026-10-16
-- 
-- MANUAL APPLY REQUIRED: This migration must be run manually against Railway Postgres.
-- Run with: psql $DATABASE_URL -f supabase/migrations/20261016_locked_appearance.sql
--
-- Purpose: Store a fixed detailed appearance string for each companion that is
-- locked at onboarding/creation time. This ensures consistent visual identity
-- across all generated images regardless of chat content.
--
-- The locked_appearance string contains:
-- - Gender (woman/man/person)
-- - Adult age (25+)
-- - Ethnicity/skin tone
-- - Hair color and style
-- - Eye color
-- - Body type
-- - Signature facial feature

-- 1. Add the locked_appearance column
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS locked_appearance TEXT;

-- 2. Add the avatar_image_url column for IP-Adapter face reference
-- This stores the URL to the onboarding avatar image (app-owned, not user-uploaded)
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS avatar_image_url TEXT;

-- 3. Backfill locked_appearance for existing companions from their avatar_id
-- This uses a mapping from avatar_id to appearance string based on the
-- VISUAL_ANCHORS constant in packages/core/src/constants/avatar-visuals.ts
--
-- The backfill generates appearance strings in the format:
-- "[age] [gender], [skin], [hair] [hairStyle], [eyes], [face], [body] build"
--
-- Example: "25 year old woman, fair porcelain skin, light golden blonde long luxurious waves, 
--           blue eyes, classic oval face refined profile, slender build"

-- For companions without avatar_id or unrecognized avatar_id, we set a generic appearance
-- based on their avatar_gender column.

UPDATE public.partners
SET locked_appearance = CASE
    -- Female avatars: extract age bracket from avatar_id and build appearance
    WHEN avatar_id LIKE 'f_18_19_%' THEN 
        '25 year old woman, ' || 
        COALESCE(physical_description, 'attractive feminine features, natural beauty') ||
        ', detailed facial features, consistent identity'
    WHEN avatar_id LIKE 'f_20s_%' THEN 
        '25 year old woman, ' || 
        COALESCE(physical_description, 'attractive feminine features, natural beauty') ||
        ', detailed facial features, consistent identity'
    WHEN avatar_id LIKE 'f_30s_%' THEN 
        '32 year old woman, ' || 
        COALESCE(physical_description, 'attractive feminine features, natural beauty') ||
        ', detailed facial features, consistent identity'
    WHEN avatar_id LIKE 'f_40s_%' THEN 
        '42 year old woman, ' || 
        COALESCE(physical_description, 'attractive feminine features, natural beauty') ||
        ', detailed facial features, consistent identity'
    WHEN avatar_id LIKE 'f_50s_%' THEN 
        '52 year old woman, ' || 
        COALESCE(physical_description, 'attractive feminine features, natural beauty') ||
        ', detailed facial features, consistent identity'
    WHEN avatar_id LIKE 'f_60s_%' THEN 
        '62 year old woman, ' || 
        COALESCE(physical_description, 'attractive feminine features, natural beauty') ||
        ', detailed facial features, consistent identity'
    -- Male avatars
    WHEN avatar_id LIKE 'm_18_19_%' THEN 
        '25 year old man, ' || 
        COALESCE(physical_description, 'handsome masculine features') ||
        ', detailed facial features, consistent identity'
    WHEN avatar_id LIKE 'm_20s_%' THEN 
        '25 year old man, ' || 
        COALESCE(physical_description, 'handsome masculine features') ||
        ', detailed facial features, consistent identity'
    WHEN avatar_id LIKE 'm_30s_%' THEN 
        '32 year old man, ' || 
        COALESCE(physical_description, 'handsome masculine features') ||
        ', detailed facial features, consistent identity'
    WHEN avatar_id LIKE 'm_40s_%' THEN 
        '42 year old man, ' || 
        COALESCE(physical_description, 'handsome masculine features') ||
        ', detailed facial features, consistent identity'
    WHEN avatar_id LIKE 'm_50s_%' THEN 
        '52 year old man, ' || 
        COALESCE(physical_description, 'handsome masculine features') ||
        ', detailed facial features, consistent identity'
    WHEN avatar_id LIKE 'm_60s_%' THEN 
        '62 year old man, ' || 
        COALESCE(physical_description, 'handsome masculine features') ||
        ', detailed facial features, consistent identity'
    -- Non-binary avatars
    WHEN avatar_id LIKE 'nb_%' THEN 
        '25 year old person, ' || 
        COALESCE(physical_description, 'androgynous features') ||
        ', detailed facial features, consistent identity'
    -- Fallback based on avatar_gender
    WHEN avatar_gender = 'f' OR avatar_gender = 'female' THEN 
        '25 year old woman, ' || 
        COALESCE(physical_description, 'attractive feminine features') ||
        ', detailed facial features, consistent identity'
    WHEN avatar_gender = 'm' OR avatar_gender = 'male' THEN 
        '25 year old man, ' || 
        COALESCE(physical_description, 'handsome masculine features') ||
        ', detailed facial features, consistent identity'
    WHEN avatar_gender = 'nb' OR avatar_gender = 'nonbinary' THEN 
        '25 year old person, ' || 
        COALESCE(physical_description, 'androgynous features') ||
        ', detailed facial features, consistent identity'
    -- Ultimate fallback
    ELSE 
        '25 year old person, attractive features, detailed facial features, consistent identity'
END
WHERE locked_appearance IS NULL;

-- 4. Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_partners_locked_appearance ON public.partners (locked_appearance) 
WHERE locked_appearance IS NOT NULL;

-- 5. Add comment for documentation
COMMENT ON COLUMN public.partners.locked_appearance IS 
'Fixed detailed appearance string locked at companion creation. Contains gender, age (25+), ethnicity, hair, eyes, body type. Prepended to every image prompt. Chat content cannot override this.';

COMMENT ON COLUMN public.partners.avatar_image_url IS 
'URL to the app-owned onboarding avatar image for IP-Adapter face reference. Only used with app-owned images, never user-uploaded photos.';
