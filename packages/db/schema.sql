-- Users (managed by Supabase Auth)
CREATE TABLE users (
  id              uuid PRIMARY KEY,
  email           text UNIQUE,
  name            text,
  bio             text,
  plan_id         text,           -- 'companion' | 'intimate' | 'platinum'
  credits         integer DEFAULT 0,
  trial_started   timestamptz,
  age_verified    boolean DEFAULT false,
  theme           text DEFAULT 'romantic-dark',
  is_admin        boolean DEFAULT false,
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  text_message_count integer DEFAULT 0,
  image_message_count integer DEFAULT 0,
  video_message_count integer DEFAULT 0,
  timezone        text,
  initial_timezone text,
  stripe_customer_id text,
  stripe_subscription_id text,
  metadata        jsonb DEFAULT '{"daily_images": 1, "bonus_images": 0}'::jsonb, -- Quota tracking
  created_at      timestamptz DEFAULT now()
);

-- Newsletter Subscriptions
CREATE TABLE newsletter_subscriptions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email           text UNIQUE NOT NULL,
  user_id         uuid REFERENCES users(id) ON DELETE SET NULL,
  status          text DEFAULT 'active', -- 'active' | 'unsubscribed'
  source          text, -- 'footer', 'onboarding', etc.
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);

-- Affiliate Links
CREATE TABLE affiliate_links (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label           text NOT NULL, -- e.g. 'Kiiroo Haptics'
  url             text NOT NULL,
  click_count     integer DEFAULT 0,
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);

-- Partners
CREATE TABLE partners (
  id              uuid PRIMARY KEY,
  user_id         uuid REFERENCES users(id) ON DELETE CASCADE,
  name            text NOT NULL,
  age             integer CHECK (age >= 18),
  avatar_id       text,           -- Portrait ID: 'f1'..'f10', 'm1'..'m10'
  avatar_gender   text,           -- 'f' | 'm'
  temperament     text,
  humor           text,
  communication   text,
  love_language   text,
  culture         text,
  style           text,
  custom_traits   text,
  family_setup    text,
  life_story      text,
  family_history  text,
  career          text,
  goal            text,
  relationship_status text DEFAULT 'single',
  residence       text,           -- Permanent identity anchor: 'City, Country'
  voice_id        text,           -- ElevenLabs voice identifier based on age and home location
  is_celebrity    boolean DEFAULT false,
  celeb_expires   timestamptz,
  memory_summary  text,           -- Long-term relationship narrative
  physical_description text,      -- Hyper-detailed Visual DNA for image consistency
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);

-- Messages
CREATE TABLE messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES users(id) ON DELETE CASCADE,
  partner_id      uuid REFERENCES partners(id) ON DELETE CASCADE,
  role            text CHECK (role IN ('user','assistant')),
  content         text NOT NULL,
  metadata        jsonb,
  media_url       text,
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);

-- Letters
CREATE TABLE letters (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES users(id) ON DELETE CASCADE,
  partner_id      uuid REFERENCES partners(id) ON DELETE CASCADE,
  subject         text,
  body            text NOT NULL,
  occasion        text,
  is_read         boolean DEFAULT false,
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);

-- Wish List
CREATE TABLE wish_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES users(id) ON DELETE CASCADE,
  text            text NOT NULL,
  is_ordered      boolean DEFAULT false,
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);

-- Timeline Events
CREATE TABLE timeline_events (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES users(id) ON DELETE CASCADE,
  type            text,           -- 'message','letter','call','gift','reconciliation','milestone'
  note            text,
  meta            jsonb,
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);

-- Discovery Answers (what partner learned about user)
CREATE TABLE discovery (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES users(id) ON DELETE CASCADE,
  question        text NOT NULL,
  answer          text NOT NULL,
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);

-- Call Log
CREATE TABLE calls (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES users(id) ON DELETE CASCADE,
  duration_secs   integer,
  call_type       text,           -- 'voice' | 'agent'
  task            text,           -- for agent calls
  result          text,           -- agent call outcome
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);

-- Relationship State
CREATE TABLE relationship_state (
  user_id         uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  phase_id        integer DEFAULT 1,
  health_score    integer DEFAULT 60,
  mood_log        text[],         -- last 50 moods
  disagreement_active   boolean DEFAULT false,
  disagreement_trigger  text,
  disagreement_started  timestamptz,
  last_active     timestamptz,
  discovery_pending_q   text
);

-- Generated Books
CREATE TABLE memoirs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES users(id) ON DELETE CASCADE,
  title           text,
  content         text,           -- full text
  chapter_count   integer,
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);

-- Settings
CREATE TABLE user_settings (
  user_id         uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  notifs_enabled  boolean DEFAULT true,
  notif_frequency text DEFAULT 'daily',
  holidays        text[],
  sms_enabled     boolean DEFAULT false,
  phone_number    text,
  theme           text DEFAULT 'romantic-dark'
);

-- Resonance Sync (previously file-based logs)
CREATE TABLE resonance_sync (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES users(id) ON DELETE CASCADE,
  title           text NOT NULL,
  instructions    text NOT NULL,
  sync_id         text NOT NULL,
  last_seen_at    timestamptz DEFAULT now(),
  total_minutes_active integer DEFAULT 0,
  user_message_count integer DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);

-- Trigger: Create a profile in public.users when a user signs up in auth.users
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
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to increment user presence
CREATE OR REPLACE FUNCTION increment_user_presence(user_id uuid, minutes integer)
RETURNS void AS $$
BEGIN
  UPDATE public.users
  SET 
    total_minutes_active = COALESCE(total_minutes_active, 0) + minutes,
    last_seen_at = now()
  WHERE id = user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to increment user_message_count when a user message is sent
CREATE OR REPLACE FUNCTION increment_user_message_count()
RETURNS trigger AS $$
BEGIN
  IF NEW.role = 'user' THEN
    UPDATE public.users
    SET user_message_count = user_message_count + 1
    WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_user_message_sent
AFTER INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION increment_user_message_count();

-- Media Table (Generated images, etc)
CREATE TABLE media (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         text REFERENCES users(id) ON DELETE CASCADE,
  filename        text NOT NULL,
  content_type    text DEFAULT 'image/jpeg',
  data            bytea NOT NULL,
  created_at      timestamptz DEFAULT now(),
  metadata        jsonb
);

-- Email Logs
CREATE TABLE email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text NOT NULL,
  subject text,
  body_text text,
  created_at timestamptz DEFAULT now()
);

-- Storage Buckets
INSERT INTO storage.buckets (id, name, public) 
VALUES ('vault', 'vault', true), ('visions', 'visions', true)
ON CONFLICT (id) DO NOTHING;

-- Storage Policies (Allow authenticated users to upload to vault)
CREATE POLICY "Enable upload for authenticated users" ON storage.objects
FOR INSERT TO authenticated WITH CHECK (bucket_id = 'vault');

CREATE POLICY "Enable view for everyone" ON storage.objects
FOR SELECT TO public USING (bucket_id = 'vault');

-- User Uploaded Images & Selfies Gallery
CREATE TABLE user_uploaded_images (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES users(id) ON DELETE CASCADE,
  image_url       text NOT NULL,
  description     text NOT NULL,
  memory_topic    text,
  memory_detail   text,
  is_significant  boolean DEFAULT false,
  metadata        jsonb DEFAULT '{}'::jsonb,
  created_at      timestamptz DEFAULT now()
);

-- Site Visits & Visitor Origin Analytics
CREATE TABLE site_visits (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id      text,
  user_id         uuid REFERENCES users(id) ON DELETE SET NULL,
  path            text NOT NULL,
  referrer        text,
  source          text NOT NULL,
  medium          text,
  campaign        text,
  content         text,
  term            text,
  ref_code        text,
  utm_params      jsonb DEFAULT '{}'::jsonb,
  ip              text,
  country         text,
  city            text,
  device_type     text,
  browser         text,
  os              text,
  user_agent      text,
  created_at      timestamptz DEFAULT now()
);

CREATE INDEX idx_site_visits_created_at ON site_visits(created_at DESC);
CREATE INDEX idx_site_visits_source ON site_visits(source);
CREATE INDEX idx_site_visits_user_id ON site_visits(user_id);

