-- Free user monthly image quota tracking (server-only, not in user metadata)
-- This table is NOT accessible via Supabase client to prevent client-side manipulation

CREATE TABLE IF NOT EXISTS image_quota (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    month_key VARCHAR(7) NOT NULL,  -- Format: "YYYY-MM" (e.g., "2026-10")
    used INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, month_key)
);

-- Index for efficient lookups by user
CREATE INDEX IF NOT EXISTS idx_image_quota_user_id ON image_quota(user_id);

-- Add comment for documentation
COMMENT ON TABLE image_quota IS 'Server-only table tracking free user monthly image generation quota. Not exposed to Supabase client APIs.';
COMMENT ON COLUMN image_quota.month_key IS 'UTC month in YYYY-MM format for quota reset tracking';
COMMENT ON COLUMN image_quota.used IS 'Number of images generated this month (limit: 5 for free users)';
