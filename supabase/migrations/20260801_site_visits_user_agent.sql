-- Migration: Ensure site_visits table has user_agent column
ALTER TABLE site_visits ADD COLUMN IF NOT EXISTS user_agent TEXT;
