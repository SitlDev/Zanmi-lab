-- Zanmi Lab · Video calls step 1: a looping idle clip per companion, played the moment a call opens.
-- Idempotent.
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS idle_video_url TEXT NULL;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS idle_video_image TEXT NULL;          -- portrait it was made from
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS idle_video_status TEXT NULL;         -- pending | ready | failed
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS idle_video_requested_at TIMESTAMPTZ NULL;
