-- ============================================================
-- VirtualHeart: Full DB-First Storage Migration
-- Run this in your Supabase SQL editor
-- ============================================================

-- ── USER SETTINGS ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    theme TEXT DEFAULT 'romantic-dark',
    love_language TEXT DEFAULT 'Words of Affirmation',
    whisper_mode BOOLEAN DEFAULT FALSE,
    haptic_enabled BOOLEAN DEFAULT TRUE,
    haptic_intensity NUMERIC DEFAULT 0.8,
    voice_volume NUMERIC DEFAULT 0.8,
    ambient_volume NUMERIC DEFAULT 0.2,
    voice_id TEXT DEFAULT 'nova',
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ── LETTERS ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS partner_letters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    sender TEXT NOT NULL DEFAULT 'partner',
    subject TEXT DEFAULT '',
    content TEXT NOT NULL,
    paper_style TEXT DEFAULT 'classic',
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_partner_letters_user_id ON partner_letters(user_id);

-- ── MILESTONES ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS partner_milestones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    icon TEXT,
    category TEXT DEFAULT 'relationship',
    intensity INTEGER DEFAULT 3,
    phase_id INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_partner_milestones_user_id ON partner_milestones(user_id);

-- ── LOREBOOK ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS partner_lore (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    is_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_partner_lore_user_id ON partner_lore(user_id);

-- ── AGE VERIFICATION (add columns to users if needed) ─────────────────────────
ALTER TABLE users ADD COLUMN IF NOT EXISTS age_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS age_verified_at TIMESTAMPTZ;

-- ── ROW LEVEL SECURITY ────────────────────────────────────────────────────────
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_lore ENABLE ROW LEVEL SECURITY;

-- User Settings policies
CREATE POLICY "Users can manage own settings"
    ON user_settings FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Letters policies
CREATE POLICY "Users can manage own letters"
    ON partner_letters FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Milestones policies
CREATE POLICY "Users can manage own milestones"
    ON partner_milestones FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Lore policies
CREATE POLICY "Users can manage own lore"
    ON partner_lore FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
