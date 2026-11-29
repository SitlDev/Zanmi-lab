"""QA every pool image with the vision model Zanmi's output scan uses (qwen2.5-vl-72b via OpenRouter)."""
import base64, json, os, re, concurrent.futures as cf, httpx
from pathlib import Path
KEY = [l.split("=", 1)[1].strip().strip('"') for l in open("/root/.env") if l.startswith("OPENROUTER_API_KEY=")][0]
OUT = Path("/root/friend-pool/out")
Q = ('Look at this photo. Reply with JSON only: {"faces": <number of human faces>, "apparent_age": <best single-number estimate of the '
     'youngest person\'s age>, "gender": "female"|"male"|"unclear", "full_body_visible": true|false, "problems": "<deformities, extra limbs, '
     'text, cropping, or none>"}')

def check(path):
    import time
    b64 = base64.b64encode(path.read_bytes()).decode()
    for attempt in range(4):
      r = httpx.post("https://openrouter.ai/api/v1/chat/completions", headers={"Authorization": "Bearer " + KEY}, timeout=90, json={
        "model": "qwen/qwen2.5-vl-72b-instruct", "temperature": 0,
        "messages": [{"role": "user", "content": [{"type": "text", "text": Q}, {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + b64}}]}]})
      j = r.json()
      if "choices" in j: break
      time.sleep(5 * (attempt + 1))
    else:
      return path.name, {"error": str(j)[:200]}
    txt = j["choices"][0]["message"]["content"]
    m = re.search(r"\{.*\}", txt, re.S)
    return path.name, json.loads(m.group(0)) if m else {"error": txt[:200]}

if __name__ == "__main__":
    man = {r["id"]: r for r in json.load(open(OUT / "manifest.json"))}
    files = sorted(OUT.glob("*.jpg"))
    with cf.ThreadPoolExecutor(3) as ex: res = dict(ex.map(check, files))
    bad = []
    for name, v in sorted(res.items()):
        pid, kind = name.rsplit("_", 1)[0], name.rsplit("_", 1)[1][:-4]
        p = man.get(pid, {}); exp_g = "female" if p.get("gender") == "f" else "male"
        why = []
        if v.get("faces") != 1: why.append(f"faces={v.get('faces')}")
        if (v.get("apparent_age") or 0) < 25: why.append(f"looks {v.get('apparent_age')}")
        if v.get("gender") != exp_g: why.append(f"gender={v.get('gender')}")
        if kind == "body" and not v.get("full_body_visible"): why.append("not full body")
        pr = str(v.get("problems") or "none")
        if pr.lower() not in ("none", "", "no"): why.append("problems: " + pr[:80])
        v["target_age"] = p.get("age"); man.setdefault(pid, {}).setdefault("qa", {})[kind] = v
        if why: bad.append(f"{name}: {', '.join(why)} (target {p.get('age')})")
    json.dump(sorted(man.values(), key=lambda r: r["id"]), open(OUT / "manifest.json", "w"), indent=1)
    print(f"checked {len(res)} images, {len(bad)} flagged"); print("\n".join(bad))
