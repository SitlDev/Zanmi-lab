-- Zanmi Lab · Directives + Example Messages (Kindroid-style companion guidance).
-- Stored per companion on partners, so each companion keeps its own.
-- Additive and idempotent: safe to run more than once; existing rows get NULL (= no guidance).

ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS directives TEXT NULL;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS example_messages TEXT NULL;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS guidance_updated_at TIMESTAMPTZ NULL;

COMMENT ON COLUMN public.partners.directives IS
    'zanmi-lab: short user-written rules for how this companion behaves (max 1200 chars, enforced in app).';
COMMENT ON COLUMN public.partners.example_messages IS
    'zanmi-lab: sample replies that set this companion''s voice and tone (max 2000 chars, enforced in app).';

-- Live chat action: when this companion last rang the user (6h cooldown, enforced in app).
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS last_call_offer_at TIMESTAMPTZ NULL;
