-- Record of every customer data export (GDPR/CCPA): when it was fulfilled and what it covered.
CREATE TABLE IF NOT EXISTS data_export_requests (
    id bigserial PRIMARY KEY,
    user_id text NOT NULL,
    email text,
    requested_at timestamptz NOT NULL DEFAULT NOW(),
    status text NOT NULL,              -- 'delivered' | 'failed'
    companions integer,
    messages integer,
    bytes integer,
    incomplete_sections text[],
    error text
);
CREATE INDEX IF NOT EXISTS idx_data_export_requests_user ON data_export_requests(user_id, requested_at DESC);
