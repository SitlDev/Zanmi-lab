-- Migration: Add custom_avatar_url to partners table
-- Run this in Supabase SQL Editor → New Query

ALTER TABLE partners
ADD COLUMN IF NOT EXISTS custom_avatar_url TEXT DEFAULT NULL;

COMMENT ON COLUMN partners.custom_avatar_url IS
  'URL of a user-generated custom avatar portrait (overrides avatar_id preset when set).';
