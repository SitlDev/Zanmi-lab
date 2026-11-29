# Friend reference pool generator

Made the 50 pre-generated friends in `apps/web/public/friend-refs/` (Nov 20, 2026). Runs on the GRU server, using the
Apps bot's fal key through the GRU secrets broker and the OpenRouter key in /root/.env for checks.

- `gen.py [ids...]` — face close-up (FLUX 1.1 Pro; FLUX Ultra raw for ages 30+ when `RAW=1`) and full-body shot
  (FLUX PuLID; Nano Banana edit for ages 30+ when `RAW=1`). Plain FLUX makes women over 30 look ~25.
- `qa.py` — vision check of every image (one face, gender, age 25+, full body, defects).
- `fix_ages.py ids...` — regenerates until each image reads 25+ and within 10 years of the target age.
- `export.py` — resized JPEGs, `friend-pool-data.json`, and the seed migration.
- `facecheck.py` — face embeddings (dlib via `face_recognition`, own venv): face vs body must match (< 0.6), and no
  friend may be < 0.4 from another friend or from any preset avatar in `public/avatars`. (This model over-matches some
  East Asian faces, so 0.4-0.5 pairs were checked by eye.) The first pass found 8 of 25 men collapsed into one
  default face; specific looks in `gen.py` OVERRIDES fixed it.
- `describe.py` — vision model records what each image shows (skin tone, hair, facial hair, glasses, features,
  build, outfit); `export.py` stores those, not the prompt text.
