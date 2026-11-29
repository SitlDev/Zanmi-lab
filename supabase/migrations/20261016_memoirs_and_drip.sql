-- ============================================================
-- Zanmi: Memoirs Table & Drip Progress Schema Fix
-- Idempotent migrations for missing memoirs table and
-- adding updated_at column to user_drip_progress
-- ============================================================

-- 1. Create memoirs table if not exists ─────────────────────
-- Used by memoir.ts for generateMemoirSegment() and saveMemoir()
CREATE TABLE IF NOT EXISTS public.memoirs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT REFERENCES public.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add indexes for memoirs table
CREATE INDEX IF NOT EXISTS idx_memoirs_user_id ON public.memoirs(user_id);
CREATE INDEX IF NOT EXISTS idx_memoirs_created_at ON public.memoirs(created_at DESC);

-- 2. Create user_drip_progress table with updated_at ────────
-- Table may exist without updated_at column, so we create it
-- with updated_at and also add the column if table exists
CREATE TABLE IF NOT EXISTS public.user_drip_progress (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    user_email TEXT NOT NULL,
    user_name TEXT,
    current_step INTEGER DEFAULT 1,
    status TEXT DEFAULT 'active',
    last_sent_at TIMESTAMPTZ,
    next_due_at TIMESTAMPTZ DEFAULT NOW(),
    sent_steps JSONB DEFAULT '[]'::jsonb,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add updated_at column if table exists but column doesn't
ALTER TABLE public.user_drip_progress ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Add index for updated_at ordering
CREATE INDEX IF NOT EXISTS idx_user_drip_progress_updated_at ON public.user_drip_progress(updated_at DESC);

-- Create trigger to auto-update updated_at on row changes
CREATE OR REPLACE FUNCTION update_drip_progress_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_drip_progress_updated_at ON public.user_drip_progress;
CREATE TRIGGER trg_drip_progress_updated_at
    BEFORE UPDATE ON public.user_drip_progress
    FOR EACH ROW
    EXECUTE FUNCTION update_drip_progress_updated_at();
