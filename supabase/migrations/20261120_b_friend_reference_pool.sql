-- Friend reference pool (Nov 20, 2026): pre-generated, checked adult friends for companion group photos.
-- 5 men + 5 women per age group (20s-60s). Images live in apps/web/public/friend-refs/.
-- companion_friends remembers which pool friends a companion has, so the same friends come back.
-- Safe to re-run: IF NOT EXISTS + ON CONFLICT.

CREATE TABLE IF NOT EXISTS friend_reference_pool (
    id TEXT PRIMARY KEY,
    gender CHAR(1) NOT NULL CHECK (gender IN ('f', 'm')),
    age_group TEXT NOT NULL,
    age INT NOT NULL CHECK (age >= 25),
    ethnicity TEXT,
    look TEXT,
    face_path TEXT NOT NULL,
    body_path TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS companion_friends (
    partner_id TEXT NOT NULL,
    pool_id TEXT NOT NULL REFERENCES friend_reference_pool(id),
    friend_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (partner_id, pool_id)
);
CREATE INDEX IF NOT EXISTS idx_companion_friends_partner ON companion_friends(partner_id);

INSERT INTO friend_reference_pool (id, gender, age_group, age, ethnicity, look, face_path, body_path) VALUES
  ('f_20s_1', 'f', '20s', 29, 'Black', 'sleek dark hair in a low bun, slim build', '/friend-refs/f_20s_1_face.jpg', '/friend-refs/f_20s_1_body.jpg'),
  ('f_20s_2', 'f', '20s', 26, 'South Asian', 'sleek shoulder-length black bob, curvy build', '/friend-refs/f_20s_2_face.jpg', '/friend-refs/f_20s_2_body.jpg'),
  ('f_20s_3', 'f', '20s', 27, 'white', 'long wavy chestnut hair, athletic build', '/friend-refs/f_20s_3_face.jpg', '/friend-refs/f_20s_3_body.jpg'),
  ('f_20s_4', 'f', '20s', 28, 'Filipina', 'short curly natural hair, average build', '/friend-refs/f_20s_4_face.jpg', '/friend-refs/f_20s_4_body.jpg'),
  ('f_20s_5', 'f', '20s', 29, 'Native American', 'honey-blonde hair in a loose ponytail, athletic build', '/friend-refs/f_20s_5_face.jpg', '/friend-refs/f_20s_5_body.jpg'),
  ('f_30s_1', 'f', '30s', 31, 'South Asian', 'sleek shoulder-length black bob, athletic build', '/friend-refs/f_30s_1_face.jpg', '/friend-refs/f_30s_1_body.jpg'),
  ('f_30s_2', 'f', '30s', 33, 'white', 'long wavy chestnut hair, tall and lean build', '/friend-refs/f_30s_2_face.jpg', '/friend-refs/f_30s_2_body.jpg'),
  ('f_30s_3', 'f', '30s', 35, 'Filipina', 'short curly natural hair, slim build', '/friend-refs/f_30s_3_face.jpg', '/friend-refs/f_30s_3_body.jpg'),
  ('f_30s_4', 'f', '30s', 37, 'Native American', 'honey-blonde hair in a loose ponytail, curvy build', '/friend-refs/f_30s_4_face.jpg', '/friend-refs/f_30s_4_body.jpg'),
  ('f_30s_5', 'f', '30s', 39, 'Black', 'short natural hair with a few grey strands, athletic build', '/friend-refs/f_30s_5_face.jpg', '/friend-refs/f_30s_5_body.jpg'),
  ('f_40s_1', 'f', '40s', 41, 'white', 'chin-length black bob, athletic build', '/friend-refs/f_40s_1_face.jpg', '/friend-refs/f_40s_1_body.jpg'),
  ('f_40s_2', 'f', '40s', 43, 'Filipina', 'long dark hair with a side part, petite build', '/friend-refs/f_40s_2_face.jpg', '/friend-refs/f_40s_2_body.jpg'),
  ('f_40s_3', 'f', '40s', 45, 'Native American', 'auburn waves, athletic build', '/friend-refs/f_40s_3_face.jpg', '/friend-refs/f_40s_3_body.jpg'),
  ('f_40s_4', 'f', '40s', 47, 'Black', 'short sandy-blonde hair, tall and lean build', '/friend-refs/f_40s_4_face.jpg', '/friend-refs/f_40s_4_body.jpg'),
  ('f_40s_5', 'f', '40s', 49, 'South Asian', 'locs tied back, slim build', '/friend-refs/f_40s_5_face.jpg', '/friend-refs/f_40s_5_body.jpg'),
  ('f_50s_1', 'f', '50s', 51, 'Filipina', 'long dark hair with a side part, athletic build', '/friend-refs/f_50s_1_face.jpg', '/friend-refs/f_50s_1_body.jpg'),
  ('f_50s_2', 'f', '50s', 53, 'Native American', 'auburn waves, average build', '/friend-refs/f_50s_2_face.jpg', '/friend-refs/f_50s_2_body.jpg'),
  ('f_50s_3', 'f', '50s', 55, 'Black', 'short sandy-blonde hair, athletic build', '/friend-refs/f_50s_3_face.jpg', '/friend-refs/f_50s_3_body.jpg'),
  ('f_50s_4', 'f', '50s', 57, 'South Asian', 'locs tied back, petite build', '/friend-refs/f_50s_4_face.jpg', '/friend-refs/f_50s_4_body.jpg'),
  ('f_50s_5', 'f', '50s', 59, 'white', 'shoulder-length layered brown hair, athletic build', '/friend-refs/f_50s_5_face.jpg', '/friend-refs/f_50s_5_body.jpg'),
  ('f_60s_1', 'f', '60s', 61, 'Native American', 'short grey pixie cut, slim build', '/friend-refs/f_60s_1_face.jpg', '/friend-refs/f_60s_1_body.jpg'),
  ('f_60s_2', 'f', '60s', 63, 'Black', 'shoulder-length grey waves, curvy build', '/friend-refs/f_60s_2_face.jpg', '/friend-refs/f_60s_2_body.jpg'),
  ('f_60s_3', 'f', '60s', 65, 'South Asian', 'short silver hair, athletic build', '/friend-refs/f_60s_3_face.jpg', '/friend-refs/f_60s_3_body.jpg'),
  ('f_60s_4', 'f', '60s', 67, 'white', 'grey bob, average build', '/friend-refs/f_60s_4_face.jpg', '/friend-refs/f_60s_4_body.jpg'),
  ('f_60s_5', 'f', '60s', 69, 'Filipina', 'salt-and-pepper curls, athletic build', '/friend-refs/f_60s_5_face.jpg', '/friend-refs/f_60s_5_body.jpg'),
  ('m_20s_1', 'm', '20s', 25, 'East Asian', 'short fade haircut, average build', '/friend-refs/m_20s_1_face.jpg', '/friend-refs/m_20s_1_body.jpg'),
  ('m_20s_2', 'm', '20s', 26, 'Latino', 'messy dark curly hair, stocky build', '/friend-refs/m_20s_2_face.jpg', '/friend-refs/m_20s_2_body.jpg'),
  ('m_20s_3', 'm', '20s', 27, 'Middle Eastern', 'buzz cut, average build', '/friend-refs/m_20s_3_face.jpg', '/friend-refs/m_20s_3_body.jpg'),
  ('m_20s_4', 'm', '20s', 28, 'mixed-race Black and white', 'shoulder-length hair tied back, athletic build', '/friend-refs/m_20s_4_face.jpg', '/friend-refs/m_20s_4_body.jpg'),
  ('m_20s_5', 'm', '20s', 29, 'Pacific Islander', 'neat side-parted brown hair, tall and lean build', '/friend-refs/m_20s_5_face.jpg', '/friend-refs/m_20s_5_body.jpg'),
  ('m_30s_1', 'm', '30s', 31, 'Latino', 'messy dark curly hair, average build', '/friend-refs/m_30s_1_face.jpg', '/friend-refs/m_30s_1_body.jpg'),
  ('m_30s_2', 'm', '30s', 33, 'Middle Eastern', 'buzz cut, broad-shouldered build', '/friend-refs/m_30s_2_face.jpg', '/friend-refs/m_30s_2_body.jpg'),
  ('m_30s_3', 'm', '30s', 35, 'mixed-race Black and white', 'shoulder-length hair tied back, average build', '/friend-refs/m_30s_3_face.jpg', '/friend-refs/m_30s_3_body.jpg'),
  ('m_30s_4', 'm', '30s', 37, 'Pacific Islander', 'neat side-parted brown hair, stocky build', '/friend-refs/m_30s_4_face.jpg', '/friend-refs/m_30s_4_body.jpg'),
  ('m_30s_5', 'm', '30s', 39, 'East Asian', 'short locs, average build', '/friend-refs/m_30s_5_face.jpg', '/friend-refs/m_30s_5_body.jpg'),
  ('m_40s_1', 'm', '40s', 41, 'Middle Eastern', 'wavy dark hair, tall and lean build', '/friend-refs/m_40s_1_face.jpg', '/friend-refs/m_40s_1_body.jpg'),
  ('m_40s_2', 'm', '40s', 43, 'mixed-race Black and white', 'shaved head with a full beard, slim build', '/friend-refs/m_40s_2_face.jpg', '/friend-refs/m_40s_2_body.jpg'),
  ('m_40s_3', 'm', '40s', 45, 'Pacific Islander', 'receding hairline, short hair, average build', '/friend-refs/m_40s_3_face.jpg', '/friend-refs/m_40s_3_body.jpg'),
  ('m_40s_4', 'm', '40s', 47, 'East Asian', 'short curly hair, broad-shouldered build', '/friend-refs/m_40s_4_face.jpg', '/friend-refs/m_40s_4_body.jpg'),
  ('m_40s_5', 'm', '40s', 49, 'Latino', 'short cropped hair, average build', '/friend-refs/m_40s_5_face.jpg', '/friend-refs/m_40s_5_body.jpg'),
  ('m_50s_1', 'm', '50s', 51, 'mixed-race Black and white', 'shaved head with a full beard, average build', '/friend-refs/m_50s_1_face.jpg', '/friend-refs/m_50s_1_body.jpg'),
  ('m_50s_2', 'm', '50s', 53, 'Pacific Islander', 'receding hairline, short hair, athletic build', '/friend-refs/m_50s_2_face.jpg', '/friend-refs/m_50s_2_body.jpg'),
  ('m_50s_3', 'm', '50s', 55, 'East Asian', 'short curly hair, tall and lean build', '/friend-refs/m_50s_3_face.jpg', '/friend-refs/m_50s_3_body.jpg'),
  ('m_50s_4', 'm', '50s', 57, 'Latino', 'short cropped hair, slim build', '/friend-refs/m_50s_4_face.jpg', '/friend-refs/m_50s_4_body.jpg'),
  ('m_50s_5', 'm', '50s', 59, 'Middle Eastern', 'close-cropped hair with a trimmed beard, average build', '/friend-refs/m_50s_5_face.jpg', '/friend-refs/m_50s_5_body.jpg'),
  ('m_60s_1', 'm', '60s', 61, 'Pacific Islander', 'grey buzz cut and stubble, average build', '/friend-refs/m_60s_1_face.jpg', '/friend-refs/m_60s_1_body.jpg'),
  ('m_60s_2', 'm', '60s', 63, 'East Asian', 'short white hair and a white beard, stocky build', '/friend-refs/m_60s_2_face.jpg', '/friend-refs/m_60s_2_body.jpg'),
  ('m_60s_3', 'm', '60s', 65, 'Latino', 'bald with a grey goatee, average build', '/friend-refs/m_60s_3_face.jpg', '/friend-refs/m_60s_3_body.jpg'),
  ('m_60s_4', 'm', '60s', 67, 'Middle Eastern', 'silver hair combed back, athletic build', '/friend-refs/m_60s_4_face.jpg', '/friend-refs/m_60s_4_body.jpg'),
  ('m_60s_5', 'm', '60s', 69, 'mixed-race Black and white', 'thin grey hair, clean-shaven, tall and lean build', '/friend-refs/m_60s_5_face.jpg', '/friend-refs/m_60s_5_body.jpg')
ON CONFLICT (id) DO UPDATE SET gender = EXCLUDED.gender, age_group = EXCLUDED.age_group, age = EXCLUDED.age,
    ethnicity = EXCLUDED.ethnicity, look = EXCLUDED.look, face_path = EXCLUDED.face_path, body_path = EXCLUDED.body_path;
