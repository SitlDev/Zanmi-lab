-- Create bug_reports table to track user feedback and reward credits
CREATE TABLE IF NOT EXISTS public.bug_reports (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    email       text,
    comment     text NOT NULL,
    acknowledged boolean DEFAULT false,
    created_at  timestamptz DEFAULT now()
);

-- Ensure acknowledged column exists
ALTER TABLE public.bug_reports ADD COLUMN IF NOT EXISTS acknowledged boolean DEFAULT false;
