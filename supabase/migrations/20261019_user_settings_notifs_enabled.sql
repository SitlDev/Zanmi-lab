-- Evening check-in cron filters on user_settings.notifs_enabled (opt-out of companion emails),
-- but the production user_settings table was created from 20260329_db_first_stores.sql, which
-- never had that column, so the cron query fails with 42703. Additive and idempotent.
ALTER TABLE IF EXISTS user_settings ADD COLUMN IF NOT EXISTS notifs_enabled BOOLEAN DEFAULT TRUE;
