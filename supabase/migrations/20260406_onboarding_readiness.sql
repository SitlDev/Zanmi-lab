-- ============================================================
-- Zanmi: Robust Database Migration & Schema Hardening
-- Use this to ensure ALL companion identity columns exist 
-- ============================================================

-- 1. Ensure Table Structure ──────────────────────────────────
CREATE TABLE IF NOT EXISTS public.users (
  id              uuid PRIMARY KEY,
  email           text UNIQUE,
  name            text,
  bio             text,
  plan_id         text DEFAULT 'signal',
  credits         integer DEFAULT 0,
  trial_started   timestamptz,
  age_verified    boolean DEFAULT false,
  theme           text DEFAULT 'romantic-dark',
  is_admin        boolean DEFAULT false,
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  timezone        text,
  initial_timezone text,
  metadata        jsonb DEFAULT '{"daily_images": 1, "bonus_images": 0}'::jsonb,
  created_at      timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.partners (
  id              uuid PRIMARY KEY,
  user_id         uuid REFERENCES public.users(id) ON DELETE CASCADE,
  name            text NOT NULL,
  age             integer CHECK (age >= 18),
  avatar_id       text,
  avatar_gender   text,
  created_at      timestamptz DEFAULT now()
);

-- 2. Schema Hardening for 'partners' (New Identity Columns) ──
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS temperament TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS humor TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS communication TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS love_language TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS culture TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS style TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS custom_traits TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS family_setup TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS life_story TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS family_history TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS career TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS goal TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS relationship_status TEXT DEFAULT 'single';
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS residence TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS is_celebrity BOOLEAN DEFAULT false;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS celeb_expires TIMESTAMPTZ;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS memory_summary TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS physical_description TEXT;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS total_minutes_active INTEGER DEFAULT 0;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS user_message_count INTEGER DEFAULT 0;

-- 3. Operational Tables (discovery, relationship_state, messages) ──
CREATE TABLE IF NOT EXISTS public.messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES public.users(id) ON DELETE CASCADE,
  partner_id      uuid REFERENCES public.partners(id) ON DELETE CASCADE,
  role            text CHECK (role IN ('user','assistant')),
  content         text NOT NULL,
  metadata        jsonb,
  created_at      timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.discovery (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES public.users(id) ON DELETE CASCADE,
  question        text NOT NULL,
  answer          text NOT NULL,
  metadata        jsonb DEFAULT '{}'::jsonb,
  created_at      timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.relationship_state (
  user_id         uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  phase_id        integer DEFAULT 1,
  health_score    integer DEFAULT 60,
  mood_log        text[],
  disagreement_active   boolean DEFAULT false,
  disagreement_trigger  text,
  disagreement_started  timestamptz,
  last_active     timestamptz,
  discovery_pending_q   text
);

-- 4. Logic & Metadata Hardening ───────────────────────────────
ALTER TABLE public.discovery ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS initial_timezone TEXT;

-- 5. Row Level Security & Access Policies ────────────────────
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relationship_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discovery ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can view own profile" ON public.users;
    CREATE POLICY "Users can view own profile" ON public.users FOR SELECT USING (auth.uid() = id);
EXCEPTION WHEN undefined_object THEN NULL; END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can update own profile" ON public.users;
    CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE USING (auth.uid() = id);
EXCEPTION WHEN undefined_object THEN NULL; END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can manage own partners" ON public.partners;
    CREATE POLICY "Users can manage own partners" ON public.partners FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN undefined_object THEN NULL; END $$;

-- Policies for other tables follow same pattern
DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can manage own relationship state" ON public.relationship_state;
    CREATE POLICY "Users can manage own relationship state" ON public.relationship_state FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN undefined_object THEN NULL; END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can manage own messages" ON public.messages;
    CREATE POLICY "Users can manage own messages" ON public.messages FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN undefined_object THEN NULL; END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can manage own discovery data" ON public.discovery;
    CREATE POLICY "Users can manage own discovery data" ON public.discovery FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN undefined_object THEN NULL; END $$;

-- 6. High-Intimacy Tracking: Add metadata to discovery column
ALTER TABLE public.discovery ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- 7. Trigger Setup for New Users ─────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, email, name, plan_id, metadata)
  VALUES (
    new.id, 
    new.email, 
    new.raw_user_meta_data->>'full_name', 
    'signal',
    '{"daily_images": 1, "bonus_images": 0}'::jsonb
  ) ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DO $$ BEGIN
    DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
EXCEPTION WHEN undefined_object THEN NULL; END $$;
