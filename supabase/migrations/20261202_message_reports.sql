-- Zanmi Lab · Report a companion message (App Store guideline 1.2: a way to report objectionable content).
-- Idempotent.
CREATE TABLE IF NOT EXISTS public.message_reports (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    partner_id    uuid NULL,
    message_id    text NULL,          -- messages.id when known (client dbId); NULL for unsaved messages
    reason        text NOT NULL CHECK (reason IN ('sexual','harmful','hateful','self_harm','harassment','false_info','other')),
    note          text NULL,
    content       text NOT NULL,      -- snapshot of the reported text (max 4000 chars, app-enforced)
    image_url     text NULL,
    surface       text NOT NULL DEFAULT 'web',   -- web | ios | android
    status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewed','actioned','dismissed')),
    created_at    timestamptz NOT NULL DEFAULT now(),
    reviewed_at   timestamptz NULL
);
CREATE INDEX IF NOT EXISTS message_reports_status_created_idx ON public.message_reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS message_reports_user_idx ON public.message_reports (user_id);
