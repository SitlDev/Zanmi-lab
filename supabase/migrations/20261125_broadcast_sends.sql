-- Additive only. Shared send-log for admin email campaigns (apology broadcast and Black Friday).
-- Re-running is a no-op. Safe if the table was already created at runtime by /api/admin/broadcast.

SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS broadcast_sends (
    campaign_id TEXT NOT NULL,
    email TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'sending',
    error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sent_at TIMESTAMPTZ,
    PRIMARY KEY (campaign_id, email)
);

CREATE INDEX IF NOT EXISTS broadcast_sends_campaign_status_idx
    ON broadcast_sends (campaign_id, status);
