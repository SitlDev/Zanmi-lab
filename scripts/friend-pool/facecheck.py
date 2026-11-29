"""Face-similarity checks for the friend pool (dlib/face_recognition, 128-d; same person < 0.6).
1) each friend's face vs their full-body shot (must be the same person)
2) every friend vs every other friend (no lookalikes)
3) every friend vs every preset companion avatar (no friend should look like a companion)"""
import json, sys, itertools, numpy as np, face_recognition as fr
from pathlib import Path
REPO = Path("/root/projects/virtualheart/apps/web/public")
SAME, LOOKALIKE = 0.6, 0.5

def enc(path, upsample=1, largest=True):
    img = fr.load_image_file(path)
    boxes = fr.face_locations(img, number_of_times_to_upsample=upsample)
    if not boxes: return None, 0
    if largest: boxes = [max(boxes, key=lambda b: (b[2]-b[0]) * (b[1]-b[3]))]
    e = fr.face_encodings(img, known_face_locations=boxes, num_jitters=2)
    return (e[0] if e else None), len(boxes)

pool = json.load(open("/root/projects/virtualheart/apps/web/src/lib/friend-pool-data.json"))
face, body, out = {}, {}, {"no_face": [], "body_mismatch": [], "friend_lookalikes": [], "avatar_lookalikes": []}
for f in pool:
    face[f["id"]], _ = enc(REPO / f["face_path"].lstrip("/"))
    body[f["id"]], _ = enc(REPO / f["body_path"].lstrip("/"), upsample=2)
    if body[f["id"]] is None: body[f["id"]], _ = enc(REPO / f["body_path"].lstrip("/"), upsample=3)
    if face[f["id"]] is None: out["no_face"].append(f["id"] + " face")
    if body[f["id"]] is None: out["no_face"].append(f["id"] + " body")
    if face[f["id"]] is not None and body[f["id"]] is not None:
        d = float(np.linalg.norm(face[f["id"]] - body[f["id"]]))
        f["_fb"] = round(d, 3)
        if d >= SAME: out["body_mismatch"].append((f["id"], round(d, 3)))
for a, b in itertools.combinations([k for k, v in face.items() if v is not None], 2):
    d = float(np.linalg.norm(face[a] - face[b]))
    if d < LOOKALIKE: out["friend_lookalikes"].append((a, b, round(d, 3)))
avatars = {}
for p in sorted((REPO / "avatars").glob("*.png")):
    e, _ = enc(p)
    if e is not None: avatars[p.stem] = e
for k, v in face.items():
    if v is None: continue
    for an, ae in avatars.items():
        d = float(np.linalg.norm(v - ae))
        if d < LOOKALIKE: out["avatar_lookalikes"].append((k, an, round(d, 3)))
fbs = sorted(f.get("_fb", 9) for f in pool)
print(json.dumps({"avatars_encoded": len(avatars), "face_body_median": fbs[len(fbs)//2], "face_body_max": max(x for x in fbs if x < 9), **out}, indent=1))
json.dump(out, open("/root/friend-pool/facecheck.json", "w"), indent=1)
