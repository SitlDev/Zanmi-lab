-- Realistic fixtures. Literal ids work for uuid and text id variants.
\set ON_ERROR_STOP 1
SELECT format_type(atttypid, atttypmod) AS idt FROM pg_attribute WHERE attrelid='public.users'::regclass AND attname='id' \gset
-- Tables the app uses whose migration points at Supabase auth.users (missing locally): create like prod would have them.
CREATE TABLE IF NOT EXISTS partner_lore (id :idt PRIMARY KEY DEFAULT gen_random_uuid(), user_id :idt NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, key text NOT NULL, value text NOT NULL, is_enabled boolean DEFAULT true, created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS partner_milestones (id :idt PRIMARY KEY DEFAULT gen_random_uuid(), user_id :idt NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, title text NOT NULL, description text NOT NULL, created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS partner_letters (id :idt PRIMARY KEY DEFAULT gen_random_uuid(), user_id :idt NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, sender text NOT NULL DEFAULT 'partner', subject text DEFAULT '', content text NOT NULL, created_at timestamptz DEFAULT now());

-- u1 = Ari-like account with companion KJ; u2 = account with TWO companion rows (old duplicate bug);
-- u3 = account with no companion but some rows; u4 = plain single-companion user.
INSERT INTO users (id, email, name, plan_id) VALUES
 ('11111111-1111-4111-8111-111111111111','ari@example.com','Ari','soulmate'),
 ('22222222-2222-4222-8222-222222222222','dup@example.com','Dee','soulmate'),
 ('33333333-3333-4333-8333-333333333333','none@example.com','Noel','signal'),
 ('44444444-4444-4444-8444-444444444444','sam@example.com','Sam','signal');
INSERT INTO partners (id, user_id, name, age, avatar_id, life_story) VALUES
 ('aaaaaaaa-0000-4000-8000-00000000000a','11111111-1111-4111-8111-111111111111','KJ',30,'custom','KJ grew up in Oakland…'),
 ('bbbbbbbb-0000-4000-8000-00000000000b','22222222-2222-4222-8222-222222222222','Mia',28,'f_30s_1','first row'),
 ('bbbbbbbb-0000-4000-8000-00000000000c','22222222-2222-4222-8222-222222222222','Mia (dup)',28,'f_30s_1','second row'),
 ('dddddddd-0000-4000-8000-00000000000d','44444444-4444-4444-8444-444444444444','Leo',35,'m_30s_1','Leo…');

-- KJ: lots of data, so batches really loop.
INSERT INTO messages (user_id, partner_id, role, content)
  SELECT '11111111-1111-4111-8111-111111111111', CASE WHEN g % 3 = 0 THEN CAST('aaaaaaaa-0000-4000-8000-00000000000a' AS :idt) END,
         CASE WHEN g % 2 = 0 THEN 'user' ELSE 'assistant' END, 'msg ' || g FROM generate_series(1, 12000) g;
INSERT INTO partner_lore (user_id, key, value) SELECT '11111111-1111-4111-8111-111111111111', 'key'||g, 'lore '||g FROM generate_series(1,40) g;
INSERT INTO discovery (user_id, question, answer) SELECT '11111111-1111-4111-8111-111111111111', 'q'||g, 'a'||g FROM generate_series(1,250) g;
INSERT INTO partner_milestones (user_id, title, description) VALUES ('11111111-1111-4111-8111-111111111111','First date','Pier');
INSERT INTO partner_letters (user_id, content) VALUES ('11111111-1111-4111-8111-111111111111','Dear Ari…');
INSERT INTO memoirs (user_id, title, content) VALUES ('11111111-1111-4111-8111-111111111111','Our story','…');
INSERT INTO media (user_id, filename, data) SELECT '11111111-1111-4111-8111-111111111111', 'kj_photo_'||g||'.jpg', '\x00ff'::bytea FROM generate_series(1,300) g;
INSERT INTO media (user_id, filename, data) VALUES ('11111111-1111-4111-8111-111111111111','user_canonical_selfie.jpg','\x00'::bytea);
INSERT INTO media_jobs (id, user_id, kind, status) SELECT gen_random_uuid(), '11111111-1111-4111-8111-111111111111', 'image', 'done' FROM generate_series(1,20);
INSERT INTO calls (user_id) SELECT '11111111-1111-4111-8111-111111111111' FROM generate_series(1,3);
INSERT INTO wish_items (user_id, text) VALUES ('11111111-1111-4111-8111-111111111111','Visit Lisbon');
INSERT INTO relationship_state (user_id, phase_id) VALUES ('11111111-1111-4111-8111-111111111111',3), ('22222222-2222-4222-8222-222222222222',2), ('44444444-4444-4444-8444-444444444444',1);
INSERT INTO letters (user_id, partner_id, body) VALUES ('11111111-1111-4111-8111-111111111111', NULL, 'unlinked letter');
INSERT INTO conversation_contexts (user_id, partner_id, type, content) VALUES ('11111111-1111-4111-8111-111111111111','aaaaaaaa-0000-4000-8000-00000000000a','meta','ctx');
INSERT INTO user_uploaded_images (user_id, image_url, description) VALUES ('11111111-1111-4111-8111-111111111111','https://x/selfie.jpg','selfie');
-- u2 (two companions): some rows already tied to the SECOND row; they must keep it.
INSERT INTO messages (user_id, partner_id, role, content) VALUES
 ('22222222-2222-4222-8222-222222222222', NULL, 'user', 'hi'),
 ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-0000-4000-8000-00000000000c', 'user', 'tied to dup');
INSERT INTO partner_lore (user_id, key, value) VALUES ('22222222-2222-4222-8222-222222222222','k','v');
-- u3 (no companion): rows stay NULL.
INSERT INTO messages (user_id, role, content) VALUES ('33333333-3333-4333-8333-333333333333','user','orphan');
INSERT INTO discovery (user_id, question, answer) VALUES ('33333333-3333-4333-8333-333333333333','q','a');
-- u4
INSERT INTO messages (user_id, role, content) SELECT '44444444-4444-4444-8444-444444444444','user','m'||g FROM generate_series(1,50) g;
-- Make u2's physical order differ from created order: update the first row so its ctid moves after the dup.
UPDATE partners SET life_story = life_story || ' (edited)' WHERE id = 'bbbbbbbb-0000-4000-8000-00000000000b';
