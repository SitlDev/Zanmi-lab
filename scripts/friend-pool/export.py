"""Export the checked pool into the repo: resized JPEGs, friend-pool-data.json, and a seed migration."""
import json
from pathlib import Path
from PIL import Image
REPO = Path("/root/projects/virtualheart")
IMG = REPO / "apps/web/public/friend-refs"; IMG.mkdir(parents=True, exist_ok=True)
man = json.load(open("/root/friend-pool/out/manifest.json"))
rows = []
for r in man:
    for k in ("face", "body"):
        im = Image.open(f"/root/friend-pool/out/{r['id']}_{k}.jpg").convert("RGB")
        im.thumbnail((768, 1024)); im.save(IMG / f"{r['id']}_{k}.jpg", "JPEG", quality=86, optimize=True)
    seen = r["seen"]
    rows.append({k: r[k] for k in ("id", "gender", "age_group", "age")} |
                {k: str(seen.get(k) or "none") for k in ("skin_tone", "hair", "facial_hair", "glasses", "features", "build", "top", "bottom")} |
                {"face_path": f"/friend-refs/{r['id']}_face.jpg", "body_path": f"/friend-refs/{r['id']}_body.jpg"})
rows.sort(key=lambda r: r["id"])
(REPO / "apps/web/src/lib/friend-pool-data.json").write_text(json.dumps(rows, indent=1) + "\n")
def look(r):
    hair = r["hair"] if "hair" in r["hair"].lower() else r["hair"] + " hair"
    parts = [f"{r['skin_tone']} skin", hair, r["facial_hair"] if r["facial_hair"] != "none" else "", r["glasses"] if r["glasses"] != "none" else "", r["features"], f"{r['build']} build"]
    return ", ".join(p for p in parts if p)
q = lambda s: "'" + str(s).replace("'", "''") + "'"
vals = ",\n".join(f"  ({q(r['id'])}, {q(r['gender'])}, {q(r['age_group'])}, {r['age']}, {q(r['skin_tone'])}, "
                  f"{q(look(r))}, {q(r['face_path'])}, {q(r['body_path'])})" for r in rows)
sql = f"""-- Friend reference pool refresh (Nov 20, 2026, second pass): 12 friends regenerated so no two friends look alike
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
{vals}
ON CONFLICT (id) DO UPDATE SET gender = EXCLUDED.gender, age_group = EXCLUDED.age_group, age = EXCLUDED.age,
    ethnicity = EXCLUDED.ethnicity, look = EXCLUDED.look, face_path = EXCLUDED.face_path, body_path = EXCLUDED.body_path;
"""
(REPO / "supabase/migrations/20261120_c_friend_pool_refresh.sql").write_text(sql)
print(len(rows), "friends exported")
