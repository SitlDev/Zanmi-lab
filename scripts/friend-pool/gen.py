"""Generate the Zanmi friend reference pool: per person a face close-up (flux-pro v1.1) and a full-body shot
(flux-pulid with the face as identity reference). Runs through the GRU secrets broker (Apps bot's FAL_KEY)."""
import json, sys, time, concurrent.futures as cf, urllib.request
sys.path.insert(0, "/opt/aider-bridge")
import gru_tools_b2 as T
BOT = 11  # Apps
OUT = "/root/friend-pool/out"
import os
RAW = os.environ.get("RAW") == "1"
RAW_IDS = {"f_20s_5"}  # under-30s whose body shot read too young with PuLID

AGES = {"20s": [25, 26, 27, 28, 29], "30s": [31, 33, 35, 37, 39], "40s": [41, 43, 45, 47, 49], "50s": [51, 53, 55, 57, 59], "60s": [61, 63, 65, 67, 69]}
ETH = ["Black", "East Asian", "South Asian", "Latina", "white", "Middle Eastern", "Filipina", "mixed-race Black and white", "Native American", "Pacific Islander"]
ETH_M = ["Black", "East Asian", "South Asian", "Latino", "white", "Middle Eastern", "Filipino", "mixed-race Black and white", "Native American", "Pacific Islander"]
HAIR_F = {"young": ["long box braids", "sleek shoulder-length black bob", "long wavy chestnut hair", "short curly natural hair", "honey-blonde hair in a loose ponytail", "dark hair in a high bun", "pixie cut", "long straight auburn hair"],
          "mid": ["shoulder-length layered brown hair", "short natural curls", "chin-length black bob", "long dark hair with a side part", "auburn waves", "short sandy-blonde hair", "locs tied back"],
          "old": ["short silver hair", "grey bob", "salt-and-pepper curls", "white hair in a soft bun", "short grey pixie cut", "shoulder-length grey waves"]}
HAIR_M = {"young": ["short fade haircut", "messy dark curly hair", "buzz cut", "shoulder-length hair tied back", "neat side-parted brown hair", "short locs", "tousled sandy hair"],
          "mid": ["short cropped hair", "close-cropped hair with a trimmed beard", "wavy dark hair", "shaved head with a full beard", "receding hairline, short hair", "short curly hair"],
          "old": ["short white hair and a white beard", "bald with a grey goatee", "silver hair combed back", "thin grey hair, clean-shaven", "grey buzz cut and stubble"]}
TOP_F = ["olive green knit sweater", "white linen shirt", "denim jacket over a black tee", "mustard cardigan", "navy striped top", "burgundy turtleneck", "light blue button-up", "cream blouse", "rust-colored sweater", "black fitted tee"]
TOP_M = ["grey hoodie", "navy crewneck sweater", "olive bomber jacket over a white tee", "flannel shirt", "white button-down shirt", "black denim jacket", "charcoal henley", "light blue oxford shirt", "brown corduroy jacket", "green polo shirt"]
BOTTOM = ["jeans and white sneakers", "dark chinos and loafers", "black trousers and ankle boots", "khaki pants and canvas shoes", "light-wash jeans and boots"]
BUILD = ["slim", "average", "athletic", "curvy", "stocky", "tall and lean", "broad-shouldered", "petite"]

def people():
    out = []
    for gi, (grp, ages) in enumerate(AGES.items()):
        stage = "young" if grp in ("20s", "30s") else "mid" if grp in ("40s", "50s") else "old"
        for g in ("f", "m"):
            for i, age in enumerate(ages):
                k = gi * 2 + i * 2 + (g == "m")      # spreads ethnicities across groups
                eth = (ETH if g == "f" else ETH_M)[k % 10]
                hairs = (HAIR_F if g == "f" else HAIR_M)[stage]
                build = BUILD[(k + i) % len(BUILD)]
                if g == "m" and build in ("curvy", "petite"): build = "average"
                if g == "f" and build in ("stocky", "broad-shouldered"): build = "athletic"
                out.append({"id": f"{g}_{grp}_{i+1}", "gender": g, "age_group": grp, "age": age, "ethnicity": eth,
                            "hair": hairs[(gi + i) % len(hairs)], "build": build,
                            "top": (TOP_F if g == "f" else TOP_M)[(gi * 3 + i) % 10], "bottom": BOTTOM[(gi + i) % 5]})
    OVERRIDES = {
        "f_30s_5": {"hair": "short natural hair with a few grey strands", "top": "charcoal blazer over a cream top"},
        "f_20s_1": {"age": 29, "hair": "sleek dark hair in a low bun", "top": "tailored camel blazer over a white top", "bottom": "black trousers and loafers"},
        # Nov 20 lookalike fixes: distinct, specific looks so FLUX can't fall back to a default face
        "m_20s_1": {"ethnicity": "Irish", "hair": "curly ginger hair, pale freckled skin, light ginger stubble"},
        "m_20s_5": {"ethnicity": "Ethiopian", "hair": "short twists, clean-shaven, deep brown skin, slim face"},
        "m_40s_3": {"ethnicity": "Nigerian", "hair": "shaved head, full black beard with grey flecks, round tortoiseshell glasses, dark skin"},
        "m_40s_4": {"ethnicity": "Indian", "hair": "thick wavy black hair with grey temples, neat moustache, brown skin"},
        "m_50s_2": {"ethnicity": "Korean", "hair": "short spiky salt-and-pepper hair, rectangular black glasses, clean-shaven, square jaw"},
        "m_50s_3": {"ethnicity": "Samoan", "hair": "short black curly hair, greying goatee, tan skin", "build": "broad-shouldered"},
        "m_60s_1": {"ethnicity": "Native American", "hair": "grey hair pulled back, deep wrinkles, bronze weathered skin, facing the camera straight on"},
        "m_60s_3": {"ethnicity": "Lebanese", "hair": "bald crown with a white horseshoe of hair, thick white moustache, olive skin"},
        "m_60s_5": {"ethnicity": "Scandinavian", "hair": "white hair and a full white beard, very fair skin, light blue eyes, thin wire glasses"},
        "f_20s_5": {"ethnicity": "Indian", "hair": "long thick black hair in a side braid, small gold nose ring, brown skin, round face"},
        "f_50s_3": {"ethnicity": "Brazilian", "hair": "voluminous dark curly hair with grey streaks, red-framed glasses, warm tan skin"},
        "f_60s_3": {"ethnicity": "South Asian", "hair": "long grey braid over one shoulder, small gold nose stud, brown skin"},
    }
    for r in out: r.update(OVERRIDES.get(r["id"], {}))
    return out

def noun(p): return "woman" if p["gender"] == "f" else "man"

def maturity(p):
    a = p["age"]; w = p["gender"] == "f"
    if a < 30: return "clearly a grown adult in their late twenties, mature defined facial structure, slightly angular adult face, faint smile lines, confident professional look"
    if a < 35: return "adult in their early thirties, mature facial features, faint smile lines and natural skin texture"
    if a < 40: return "in their late thirties, clearly not young, visible smile lines and crow's feet, mature adult face, natural skin texture"
    if a < 50: return f"middle-aged {'woman' if w else 'man'} clearly in their forties, crow's feet, laugh lines, forehead lines, a few grey hairs, mature face, natural unretouched skin"
    if a < 60: return f"middle-aged {'woman' if w else 'man'} clearly in their fifties, greying hair, deep laugh lines, wrinkles around the eyes and on the forehead, mature unretouched skin"
    return f"senior {'woman' if w else 'man'} clearly in their sixties, grey or white hair, visible wrinkles and age spots, natural older skin"

def face_prompt(p):
    return (f"photorealistic head-and-shoulders portrait photo of a {p['age']}-year-old {p['ethnicity']} {noun(p)}, {p['hair']}, "
            f"{p['build']} build, {maturity(p)}, wearing a {p['top']}, looking directly at the camera, relaxed friendly expression, "
            f"soft natural window light, plain light grey studio background, sharp focus on the face, natural skin texture, 85mm lens, adult")

def body_prompt(p):
    return (f"photorealistic full-body photo, head to toe, of the same {p['age']}-year-old {p['ethnicity']} {noun(p)}, {p['hair']}, "
            f"{p['build']} build, {maturity(p)}, standing relaxed, wearing a {p['top']} with {p['bottom']}, plain light grey studio background, "
            f"soft natural light, whole body visible including feet, adult")

def run(model, args, wait_rounds=4):
    s = T.helper(BOT, ["FAL_KEY"], ["fal-submit", model, json.dumps(args)], timeout=60)
    if not s.get("ok"): raise RuntimeError(f"submit {model}: {s.get('error')}")
    for _ in range(wait_rounds):
        r = T.helper(BOT, ["FAL_KEY"], ["fal-poll", s["status_url"], s["response_url"], "90"], timeout=110)
        if not r.get("ok"): raise RuntimeError(f"poll {model}: {r.get('error')}")
        if r.get("done"):
            res = r["result"]; imgs = res.get("images") or ([res["image"]] if res.get("image") else [])
            if not imgs: raise RuntimeError(f"{model}: no image ({str(res)[:200]})")
            if (res.get("has_nsfw_concepts") or [False])[0]: raise RuntimeError(f"{model}: flagged")
            return imgs[0]["url"]
    raise RuntimeError(f"{model}: timed out")

def make(p):
    rec = dict(p)
    try:
        if RAW and p["age"] >= 30:
            rec["face_url"] = run("fal-ai/flux-pro/v1.1-ultra", {"prompt": face_prompt(p) + ", candid documentary photo, real everyday person, no makeup retouching", "aspect_ratio": "3:4", "raw": True, "output_format": "jpeg", "safety_tolerance": "2", "seed": 1000 + hash(p["id"]) % 9000})
        else:
            rec["face_url"] = run("fal-ai/flux-pro/v1.1", {"prompt": face_prompt(p), "image_size": "portrait_4_3", "output_format": "jpeg", "safety_tolerance": "2", "seed": 1000 + hash(p["id"]) % 9000})
        urllib.request.urlretrieve(rec["face_url"], f"{OUT}/{p['id']}_face.jpg")
        if RAW and (p["age"] >= 30 or p["id"] in RAW_IDS):
            rec["body_url"] = run("fal-ai/nano-banana/edit", {"prompt": "Full-body photo of this exact same person, same face, same age and same skin, standing relaxed, head to toe with feet visible, "
                                   f"wearing a {p['top']} with {p['bottom']}, plain light grey studio background, soft natural light, realistic candid photo, no retouching",
                                   "image_urls": [rec["face_url"]], "num_images": 1, "output_format": "jpeg"})
        else:
            rec["body_url"] = run("fal-ai/flux-pulid", {"prompt": body_prompt(p), "reference_image_url": rec["face_url"], "image_size": {"width": 768, "height": 1024},
                                                    "num_inference_steps": 24, "guidance_scale": 4, "id_weight": 0.9, "enable_safety_checker": True,
                                                    "negative_prompt": "child, teen, minor, nudity, cropped feet, cut off, extra people, deformed hands"})
        urllib.request.urlretrieve(rec["body_url"], f"{OUT}/{p['id']}_body.jpg")
        rec["ok"] = True
    except Exception as e:
        rec["ok"] = False; rec["error"] = str(e)[:300]
    print(json.dumps({"id": p["id"], "ok": rec["ok"], "error": rec.get("error")}), flush=True)
    return rec

if __name__ == "__main__":
    ids = set(sys.argv[1:])
    todo = [p for p in people() if not ids or p["id"] in ids]
    with cf.ThreadPoolExecutor(5) as ex: recs = list(ex.map(make, todo))
    try: allrecs = {r["id"]: r for r in json.load(open(f"{OUT}/manifest.json"))}
    except Exception: allrecs = {}
    for r in recs:
        if r["ok"] or r["id"] not in allrecs: allrecs[r["id"]] = r
    json.dump(sorted(allrecs.values(), key=lambda r: r["id"]), open(f"{OUT}/manifest.json", "w"), indent=1)
