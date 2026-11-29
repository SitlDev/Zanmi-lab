-- ============================================================
-- System Settings Table
-- Key-value store for application feature flags and settings
-- ============================================================
-- 
-- IDEMPOTENT: Safe to run multiple times (IF NOT EXISTS)
-- 
-- This table is used by:
-- - Image safety audit (face_swap_explicit_enabled flag)
-- - Admin control panel settings
-- ============================================================

CREATE TABLE IF NOT EXISTS public.system_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL DEFAULT 'null'::jsonb,
    description TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create an index for fast lookups (though PRIMARY KEY already provides this)
CREATE INDEX IF NOT EXISTS idx_system_settings_key ON public.system_settings(key);

-- Insert default settings if they don't exist
INSERT INTO public.system_settings (key, value, description)
VALUES 
    ('face_swap_explicit_enabled', 'false'::jsonb, 'Allow face-swap on explicit images'),
    ('image_moderation_enabled', 'true'::jsonb, 'Enable output image moderation scan'),
    ('free_daily_image_limit', '3'::jsonb, 'Daily image limit for free users'),
    ('free_lifetime_image_limit', '50'::jsonb, 'Lifetime image limit for free users')
ON CONFLICT (key) DO NOTHING;
