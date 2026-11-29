-- Friend reference pool refresh (Nov 20, 2026, second pass): 12 friends regenerated so no two friends look alike
-- and none resembles a preset companion avatar (face-similarity check); descriptions now come from what each image
-- actually shows (vision model), not from the generation prompt. ethnicity column now holds the visible skin tone.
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
  ('f_20s_1', 'f', '20s', 29, 'deep brown', 'deep brown skin, black, long and straight, pulled back hair, full lips, defined eyebrows, bright smile, average build', '/friend-refs/f_20s_1_face.jpg', '/friend-refs/f_20s_1_body.jpg'),
  ('f_20s_2', 'f', '20s', 26, 'light olive', 'light olive skin, dark brown, shoulder-length wavy hair, bright smile, almond-shaped eyes, defined cheekbones, average build', '/friend-refs/f_20s_2_face.jpg', '/friend-refs/f_20s_2_body.jpg'),
  ('f_20s_3', 'f', '20s', 27, 'fair', 'fair skin, brown, long and wavy hair, full lips, defined eyebrows, rosy cheeks, average build', '/friend-refs/f_20s_3_face.jpg', '/friend-refs/f_20s_3_body.jpg'),
  ('f_20s_4', 'f', '20s', 28, 'medium brown', 'medium brown skin, dark brown, short curly hair, bright smile, expressive eyes, defined eyebrows, average build', '/friend-refs/f_20s_4_face.jpg', '/friend-refs/f_20s_4_body.jpg'),
  ('f_20s_5', 'f', '20s', 29, 'medium brown', 'medium brown skin, dark brown, long braided hair, prominent nose ring, full lips, defined eyebrows, average build', '/friend-refs/f_20s_5_face.jpg', '/friend-refs/f_20s_5_body.jpg'),
  ('f_30s_1', 'f', '30s', 31, 'medium brown', 'medium brown skin, black, shoulder-length bob with bangs hair, bright smile, almond-shaped eyes, high cheekbones, average build', '/friend-refs/f_30s_1_face.jpg', '/friend-refs/f_30s_1_body.jpg'),
  ('f_30s_2', 'f', '30s', 33, 'fair', 'fair skin, brown, shoulder-length wavy hair, bright smile, warm eyes, slight dimples, average build', '/friend-refs/f_30s_2_face.jpg', '/friend-refs/f_30s_2_body.jpg'),
  ('f_30s_3', 'f', '30s', 35, 'medium brown', 'medium brown skin, black, short curly hair, bright smile, defined eyebrows, small earrings, average build', '/friend-refs/f_30s_3_face.jpg', '/friend-refs/f_30s_3_body.jpg'),
  ('f_30s_4', 'f', '30s', 37, 'fair', 'fair skin, blonde, long and tied back in a ponytail hair, freckles on face and neck, warm smile, light eyes, average build', '/friend-refs/f_30s_4_face.jpg', '/friend-refs/f_30s_4_body.jpg'),
  ('f_30s_5', 'f', '30s', 39, 'medium brown', 'medium brown skin, short gray and black, slightly textured hair, bright smile, defined eyebrows, gold earrings, average build', '/friend-refs/f_30s_5_face.jpg', '/friend-refs/f_30s_5_body.jpg'),
  ('f_40s_1', 'f', '40s', 41, 'fair', 'fair skin, gray with dark roots, shoulder-length straight hair, prominent smile lines, blue eyes, slight freckles, average build', '/friend-refs/f_40s_1_face.jpg', '/friend-refs/f_40s_1_body.jpg'),
  ('f_40s_2', 'f', '40s', 43, 'medium brown', 'medium brown skin, dark brown, shoulder-length, slightly wavy hair, bright smile, small mole on forehead, almond-shaped eyes, average build', '/friend-refs/f_40s_2_face.jpg', '/friend-refs/f_40s_2_body.jpg'),
  ('f_40s_3', 'f', '40s', 45, 'fair', 'fair skin, gray and brown, shoulder-length wavy hair, prominent cheekbones, warm brown eyes, slight smile, average build', '/friend-refs/f_40s_3_face.jpg', '/friend-refs/f_40s_3_body.jpg'),
  ('f_40s_4', 'f', '40s', 47, 'medium brown', 'medium brown skin, short, curly, light gray hair, prominent cheekbones, warm brown eyes, subtle smile, average build', '/friend-refs/f_40s_4_face.jpg', '/friend-refs/f_40s_4_body.jpg'),
  ('f_40s_5', 'f', '40s', 49, 'medium brown', 'medium brown skin, black and gray, short braids hair, warm smile, expressive eyes, small earrings, average build', '/friend-refs/f_40s_5_face.jpg', '/friend-refs/f_40s_5_body.jpg'),
  ('f_50s_1', 'f', '50s', 51, 'medium brown', 'medium brown skin, gray and black, shoulder-length, wavy hair, bright smile, warm eyes, small mole on forehead, average build', '/friend-refs/f_50s_1_face.jpg', '/friend-refs/f_50s_1_body.jpg'),
  ('f_50s_2', 'f', '50s', 53, 'medium brown', 'medium brown skin, gray and brown, shoulder-length, wavy hair, warm smile, gold earrings, visible wrinkles, average build', '/friend-refs/f_50s_2_face.jpg', '/friend-refs/f_50s_2_body.jpg'),
  ('f_50s_3', 'f', '50s', 55, 'light olive', 'light olive skin, gray and black, curly, shoulder-length hair, red-framed, bright smile, warm eyes, gold earrings, average build', '/friend-refs/f_50s_3_face.jpg', '/friend-refs/f_50s_3_body.jpg'),
  ('f_50s_4', 'f', '50s', 57, 'medium brown', 'medium brown skin, gray and black dreadlocks, shoulder-length hair, warm smile, expressive eyes, visible wrinkles, average build', '/friend-refs/f_50s_4_face.jpg', '/friend-refs/f_50s_4_body.jpg'),
  ('f_50s_5', 'f', '50s', 59, 'fair', 'fair skin, gray and blonde, shoulder-length, wavy hair, gentle smile, light blue eyes, subtle wrinkles, average build', '/friend-refs/f_50s_5_face.jpg', '/friend-refs/f_50s_5_body.jpg'),
  ('f_60s_1', 'f', '60s', 61, 'fair', 'fair skin, gray, short and spiky hair, prominent cheekbones, slight smile, wrinkles around eyes, average build', '/friend-refs/f_60s_1_face.jpg', '/friend-refs/f_60s_1_body.jpg'),
  ('f_60s_2', 'f', '60s', 63, 'medium brown', 'medium brown skin, gray, shoulder-length curly hair, warm smile, expressive eyes, gold hoop earrings, average build', '/friend-refs/f_60s_2_face.jpg', '/friend-refs/f_60s_2_body.jpg'),
  ('f_60s_3', 'f', '60s', 65, 'medium brown', 'medium brown skin, gray, long braid hair, red bindi, warm smile, gold earring, average build', '/friend-refs/f_60s_3_face.jpg', '/friend-refs/f_60s_3_body.jpg'),
  ('f_60s_4', 'f', '60s', 67, 'fair', 'fair skin, silver gray, shoulder-length, wavy hair, prominent cheekbones, wrinkles around eyes, gentle smile, average build', '/friend-refs/f_60s_4_face.jpg', '/friend-refs/f_60s_4_body.jpg'),
  ('f_60s_5', 'f', '60s', 69, 'light olive', 'light olive skin, gray, curly, shoulder-length hair, warm smile, expressive eyes, wrinkles, average build', '/friend-refs/f_60s_5_face.jpg', '/friend-refs/f_60s_5_body.jpg'),
  ('m_20s_1', 'm', '20s', 25, 'fair', 'fair skin, red, curly, medium length hair, red beard and mustache, blue eyes, freckles, prominent cheekbones, average build', '/friend-refs/m_20s_1_face.jpg', '/friend-refs/m_20s_1_body.jpg'),
  ('m_20s_2', 'm', '20s', 26, 'medium brown', 'medium brown skin, dark brown, curly, medium length hair, trimmed beard and mustache, prominent eyebrows, wide smile, dimples, average build', '/friend-refs/m_20s_2_face.jpg', '/friend-refs/m_20s_2_body.jpg'),
  ('m_20s_3', 'm', '20s', 27, 'medium brown', 'medium brown skin, short black buzz cut hair, full beard and mustache, strong jawline, thick eyebrows, defined cheekbones, athletic build', '/friend-refs/m_20s_3_face.jpg', '/friend-refs/m_20s_3_body.jpg'),
  ('m_20s_4', 'm', '20s', 28, 'medium brown', 'medium brown skin, dark brown, long dreadlocks hair, trimmed beard and mustache, bright smile, defined cheekbones, expressive eyes, average build', '/friend-refs/m_20s_4_face.jpg', '/friend-refs/m_20s_4_body.jpg'),
  ('m_20s_5', 'm', '20s', 29, 'medium brown', 'medium brown skin, black, short curly, textured hair, trimmed beard and mustache, bright smile, defined eyebrows, expressive eyes, average build', '/friend-refs/m_20s_5_face.jpg', '/friend-refs/m_20s_5_body.jpg'),
  ('m_30s_1', 'm', '30s', 31, 'medium brown', 'medium brown skin, dark brown, curly, medium length hair, full beard and mustache, prominent eyebrows, dimples, thick eyelashes, average build', '/friend-refs/m_30s_1_face.jpg', '/friend-refs/m_30s_1_body.jpg'),
  ('m_30s_2', 'm', '30s', 33, 'medium brown', 'medium brown skin, short dark buzz cut hair, trimmed beard and mustache, prominent eyebrows, strong jawline, athletic build', '/friend-refs/m_30s_2_face.jpg', '/friend-refs/m_30s_2_body.jpg'),
  ('m_30s_3', 'm', '30s', 35, 'medium brown', 'medium brown skin, black dreadlocks, shoulder-length hair, full beard and mustache, bright smile, expressive eyes, defined eyebrows, average build', '/friend-refs/m_30s_3_face.jpg', '/friend-refs/m_30s_3_body.jpg'),
  ('m_30s_4', 'm', '30s', 37, 'medium brown', 'medium brown skin, dark brown, short and neatly styled hair, trimmed goatee, broad smile, defined eyebrows, warm eyes, average build', '/friend-refs/m_30s_4_face.jpg', '/friend-refs/m_30s_4_body.jpg'),
  ('m_30s_5', 'm', '30s', 39, 'medium brown', 'medium brown skin, dark brown, shoulder-length, slightly tousled hair, short beard and mustache, bright smile, expressive eyes, defined jawline, average build', '/friend-refs/m_30s_5_face.jpg', '/friend-refs/m_30s_5_body.jpg'),
  ('m_40s_1', 'm', '40s', 41, 'medium', 'medium skin, dark gray, medium length, slightly wavy hair, gray and dark beard, neatly trimmed, bright smile, expressive eyes, slight dimples, average build', '/friend-refs/m_40s_1_face.jpg', '/friend-refs/m_40s_1_body.jpg'),
  ('m_40s_2', 'm', '40s', 43, 'medium brown', 'medium brown skin, short, closely shaved hair, full beard with gray streaks, wide smile, prominent cheekbones, expressive eyes, average build', '/friend-refs/m_40s_2_face.jpg', '/friend-refs/m_40s_2_body.jpg'),
  ('m_40s_3', 'm', '40s', 45, 'deep brown', 'deep brown skin, black, very short, balding hair, salt-and-pepper beard and mustache, tortoiseshell round glasses, prominent nose, thick eyebrows, expressive eyes, average build', '/friend-refs/m_40s_3_face.jpg', '/friend-refs/m_40s_3_body.jpg'),
  ('m_40s_4', 'm', '40s', 47, 'medium brown', 'medium brown skin, gray and black, short and wavy hair, thick mustache, prominent smile, thick eyebrows, average build', '/friend-refs/m_40s_4_face.jpg', '/friend-refs/m_40s_4_body.jpg'),
  ('m_40s_5', 'm', '40s', 49, 'medium brown', 'medium brown skin, gray, short and neatly trimmed hair, gray beard and mustache, prominent cheekbones, warm eyes, slight smile, average build', '/friend-refs/m_40s_5_face.jpg', '/friend-refs/m_40s_5_body.jpg'),
  ('m_50s_1', 'm', '50s', 51, 'medium brown', 'medium brown skin, short black buzz cut hair, full gray beard, prominent cheekbones, thick eyebrows, warm smile, average build', '/friend-refs/m_50s_1_face.jpg', '/friend-refs/m_50s_1_body.jpg'),
  ('m_50s_2', 'm', '50s', 53, 'light olive', 'light olive skin, gray, short and spiky hair, light stubble, black rectangular frames, prominent eyebrows, slight smile, average build', '/friend-refs/m_50s_2_face.jpg', '/friend-refs/m_50s_2_body.jpg'),
  ('m_50s_3', 'm', '50s', 55, 'medium brown', 'medium brown skin, gray and black, short and curly hair, gray goatee, prominent cheekbones, deep-set eyes, average build', '/friend-refs/m_50s_3_face.jpg', '/friend-refs/m_50s_3_body.jpg'),
  ('m_50s_4', 'm', '50s', 57, 'light olive', 'light olive skin, gray, short and neatly styled hair, gray goatee, prominent smile lines, defined jawline, average build', '/friend-refs/m_50s_4_face.jpg', '/friend-refs/m_50s_4_body.jpg'),
  ('m_50s_5', 'm', '50s', 59, 'medium brown', 'medium brown skin, gray, short and neatly trimmed hair, full gray beard and mustache, prominent eyebrows, warm eyes, friendly smile, average build', '/friend-refs/m_50s_5_face.jpg', '/friend-refs/m_50s_5_body.jpg'),
  ('m_60s_1', 'm', '60s', 61, 'medium brown', 'medium brown skin, gray, short and neatly combed hair, prominent wrinkles, deep-set eyes, strong jawline, average build', '/friend-refs/m_60s_1_face.jpg', '/friend-refs/m_60s_1_body.jpg'),
  ('m_60s_2', 'm', '60s', 63, 'medium brown', 'medium brown skin, white, short and slightly wavy hair, full white beard and mustache, prominent wrinkles, kind eyes, warm smile, average build', '/friend-refs/m_60s_2_face.jpg', '/friend-refs/m_60s_2_body.jpg'),
  ('m_60s_3', 'm', '60s', 65, 'medium brown', 'medium brown skin, gray, short and receding hair, white handlebar mustache, prominent eyebrows, deep wrinkles, expressive eyes, average build', '/friend-refs/m_60s_3_face.jpg', '/friend-refs/m_60s_3_body.jpg'),
  ('m_60s_4', 'm', '60s', 67, 'fair', 'fair skin, white, medium length, slightly tousled hair, white beard and mustache, prominent eyebrows, deep-set eyes, wrinkles around eyes and forehead, average build', '/friend-refs/m_60s_4_face.jpg', '/friend-refs/m_60s_4_body.jpg'),
  ('m_60s_5', 'm', '60s', 69, 'fair', 'fair skin, white, short and slightly wavy hair, full white beard and mustache, black-rimmed rectangular glasses, prominent nose, deep-set eyes, wrinkles around eyes, average build', '/friend-refs/m_60s_5_face.jpg', '/friend-refs/m_60s_5_body.jpg')
ON CONFLICT (id) DO UPDATE SET gender = EXCLUDED.gender, age_group = EXCLUDED.age_group, age = EXCLUDED.age,
    ethnicity = EXCLUDED.ethnicity, look = EXCLUDED.look, face_path = EXCLUDED.face_path, body_path = EXCLUDED.body_path;
