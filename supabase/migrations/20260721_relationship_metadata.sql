-- Add metadata column to store dynamic relationship state (intimacyScore, mood, unlocks, etc)
ALTER TABLE relationship_state ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;
