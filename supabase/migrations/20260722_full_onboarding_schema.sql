-- ============================================================
-- Zanmi: Full Onboarding Data Schema Hardening
-- Adds all missing columns so every onboarding field persists
-- Run this in your Supabase/Neon SQL editor
-- ============================================================

-- ── PARTNERS TABLE: Avatar personality fields ─────────────────────────────────

-- Fix: inner_world was missing (was being stored in custom_traits by mistake)
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS inner_world TEXT;

-- Partner deep personality fields
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS fears TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS aspirations TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS hobbies TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS spirituality TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS politics TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS lifestyle TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS family_dynamic TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS sexual_experience TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS secret_wound TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS education TEXT;

-- Custom avatar portrait URL (user-uploaded or AI-generated)
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS custom_avatar_url TEXT;

-- ── USERS TABLE: User self-profile fields ────────────────────────────────────

-- User's own gender (selected during onboarding "About You")
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS gender TEXT;

-- User's own profile fields (what they share about themselves)
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS user_hobbies TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS user_lifestyle TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS user_education TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS user_spirituality TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS user_sexual_experience TEXT;

-- ── RELATIONSHIP STATE: missing metadata column ───────────────────────────────
ALTER TABLE public.relationship_state ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- ── VERIFY: Show all columns for both tables ──────────────────────────────────
-- Run these SELECT queries after migration to confirm all columns exist:
--
-- SELECT column_name, data_type FROM information_schema.columns
--   WHERE table_name = 'partners' ORDER BY ordinal_position;
--
-- SELECT column_name, data_type FROM information_schema.columns
--   WHERE table_name = 'users' ORDER BY ordinal_position;
