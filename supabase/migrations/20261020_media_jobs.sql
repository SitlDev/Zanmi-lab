-- Background media jobs (video first). A job is submitted to the provider's queue
-- with a webhook; the result is written onto the chat message when it arrives,
-- so it survives the app being closed and server restarts/deploys.
CREATE TABLE IF NOT EXISTS media_jobs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             TEXT NOT NULL,
    message_id          TEXT,                         -- messages.id the result is attached to
    kind                TEXT NOT NULL DEFAULT 'video',
    status              TEXT NOT NULL DEFAULT 'queued', -- queued | processing | succeeded | failed
    provider            TEXT NOT NULL DEFAULT 'fal',
    model               TEXT,
    provider_request_id TEXT,
    status_url          TEXT,
    response_url        TEXT,
    input               JSONB NOT NULL DEFAULT '{}'::jsonb,
    result_url          TEXT,
    error               TEXT,
    attempts            INTEGER NOT NULL DEFAULT 0,
    last_checked_at     TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_media_jobs_user_created ON media_jobs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_jobs_open ON media_jobs(status) WHERE status IN ('queued', 'processing');
