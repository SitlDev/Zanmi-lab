-- Migration: Ensure media table has metadata jsonb column for storage of prompt and engine info
ALTER TABLE media ADD COLUMN IF NOT EXISTS metadata JSONB;
