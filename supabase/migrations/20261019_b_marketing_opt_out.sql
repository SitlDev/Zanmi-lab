-- Email opt-out flag for marketing / notification emails (brochure drip, evening check-in,
-- digest, reminders, seasons, admin broadcasts). Set by the public /unsubscribe flow
-- (RFC 8058 one-click) and by the Email notifications toggle in Settings.
-- Additive and idempotent; existing users stay opted in.
ALTER TABLE users ADD COLUMN IF NOT EXISTS marketing_opt_out BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS marketing_opt_out_at TIMESTAMPTZ;
