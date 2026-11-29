-- ============================================================
-- Image Generation Safety Audit Tables
-- Tracks blocked prompt attempts and flagged image incidents
-- for child safety compliance and NCMEC reporting preparation
-- ============================================================
-- 
-- DEPLOYMENT NOTES:
-- 1. This migration is plain PostgreSQL (no Supabase-specific syntax)
-- 2. All statements are idempotent (IF NOT EXISTS / ON CONFLICT DO NOTHING)
-- 3. This app does NOT have an automated migration runner
-- 4. Apply manually via Railway console, psql, or your database admin tool:
--    psql $DATABASE_URL < supabase/migrations/20261016_image_safety_audit.sql
-- ============================================================

-- ── BLOCKED PROMPT ATTEMPTS ───────────────────────────────────────────────────
-- Logs attempts to generate images with prompts referencing minors or youthful descriptors
CREATE TABLE IF NOT EXISTS blocked_prompt_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    prompt TEXT NOT NULL,
    blocked_reason TEXT NOT NULL,
    matched_terms TEXT[], -- Array of blocklist terms that triggered the block
    classifier_score NUMERIC, -- Optional LLM classifier confidence score (0-1)
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blocked_prompt_attempts_user_id ON blocked_prompt_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_blocked_prompt_attempts_created_at ON blocked_prompt_attempts(created_at);

-- ── FLAGGED IMAGE INCIDENTS ───────────────────────────────────────────────────
-- Logs images flagged by CSAM/minor-detection services (Hive, Thorn Safer)
-- These records are retained for legal compliance and NCMEC reporting
CREATE TABLE IF NOT EXISTS flagged_image_incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    prompt TEXT,
    image_hash TEXT, -- SHA-256 hash of the flagged image (never store the actual image)
    detection_service TEXT NOT NULL, -- 'hive' | 'thorn_safer' | etc.
    detection_response JSONB, -- Full response from detection service for audit trail
    severity TEXT, -- 'potential_csam' | 'minor_detected' | 'youthful_appearance' etc.
    action_taken TEXT NOT NULL, -- 'blocked' | 'account_flagged' | 'reported_ncmec'
    ncmec_report_id TEXT, -- CyberTipline report ID if submitted
    ncmec_reported_at TIMESTAMPTZ,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_flagged_image_incidents_user_id ON flagged_image_incidents(user_id);
CREATE INDEX IF NOT EXISTS idx_flagged_image_incidents_created_at ON flagged_image_incidents(created_at);
CREATE INDEX IF NOT EXISTS idx_flagged_image_incidents_severity ON flagged_image_incidents(severity);

-- ── ACCOUNT SAFETY FLAGS ──────────────────────────────────────────────────────
-- Tracks accounts flagged for review due to safety violations
-- These columns may already exist from prior migrations - use IF NOT EXISTS
ALTER TABLE users ADD COLUMN IF NOT EXISTS safety_flagged BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS safety_flagged_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS safety_flag_reason TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS safety_review_status TEXT DEFAULT 'pending'; -- 'pending' | 'reviewed' | 'cleared' | 'suspended'

-- ── SYSTEM SETTINGS FOR FEATURE FLAGS ─────────────────────────────────────────
-- Insert default feature flag for face-swap on explicit images (disabled by default)
-- This table should already exist from prior migrations (admin settings use it)
INSERT INTO system_settings (key, value)
VALUES ('face_swap_explicit_enabled', 'false'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ============================================================
-- NOTE: Row Level Security (RLS) is NOT enabled in this migration
-- because RLS is a Supabase-specific feature. On Railway Postgres,
-- access control is handled at the application layer via the
-- service role connection and server-side checks.
-- ============================================================
