-- Editable prompt instruction blocks. The code ships default text for every key
-- (apps/web/src/lib/prompt-blocks-defaults.ts); a row here overrides that key.
-- Delete a row to go back to the default.
CREATE TABLE IF NOT EXISTS prompt_blocks (
    key         TEXT PRIMARY KEY,
    content     TEXT NOT NULL,
    enabled     BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by  TEXT,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
