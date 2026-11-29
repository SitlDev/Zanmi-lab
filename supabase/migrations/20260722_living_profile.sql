-- ============================================================
-- Zanmi: Living Profile & Memory System
-- Run this in your Supabase/Neon SQL editor
-- ============================================================

-- 1. Add dynamic profile columns (JSONB) for flexible learning
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS dynamic_profile JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS dynamic_profile JSONB DEFAULT '{}'::jsonb;

-- 2. Add growth/narration notes for the companion
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS avatar_growth_notes TEXT DEFAULT '';

-- 3. Add session history/insights to relationship state
ALTER TABLE public.relationship_state ADD COLUMN IF NOT EXISTS session_insights TEXT[] DEFAULT '{}'::text[];
ALTER TABLE public.relationship_state ADD COLUMN IF NOT EXISTS last_session_summary TEXT DEFAULT '';

-- 4. Create indexes on JSONB fields for query performance (using GIN index)
CREATE INDEX IF NOT EXISTS idx_partners_dynamic_profile ON public.partners USING gin (dynamic_profile);
CREATE INDEX IF NOT EXISTS idx_users_dynamic_profile ON public.users USING gin (dynamic_profile);
