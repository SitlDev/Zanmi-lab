"""Describe what each pool image actually shows (vision model), so stored descriptions match the references."""
import base64, json, re, time, concurrent.futures as cf, httpx
from pathlib import Path
KEY = [l.split("=", 1)[1].strip().strip('"') for l in open("/root/.env") if l.startswith("OPENROUTER_API_KEY=")][0]
OUT = Path("/root/friend-pool/out")
FACE_Q = ('Describe only what is visible about this person, for an artist who must redraw them. Reply with JSON only: '
          '{"skin_tone": "<e.g. fair, light olive, medium brown, deep brown>", "hair": "<color, length and style, short phrase>", '
          '"facial_hair": "<none or short phrase>", "glasses": "<none or short phrase>", "features": "<1-3 distinctive visible features, short phrase>", '
          '"build": "<slim|average|athletic|curvy|stocky|broad-shouldered|heavyset>"}')
BODY_Q = ('Reply with JSON only describing the clothing visible in this full-body photo: {"top": "<color and garment>", "bottom": "<color and garment, plus shoes>"}')

def ask(path, q):
    b64 = base64.b64encode(path.read_bytes()).decode()
    for attempt in range(4):
        r = httpx.post("https://openrouter.ai/api/v1/chat/completions", headers={"Authorization": "Bearer " + KEY}, timeout=90, json={
            "model": "qwen/qwen2.5-vl-72b-instruct", "temperature": 0,
            "messages": [{"role": "user", "content": [{"type": "text", "text": q}, {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + b64}}]}]})
        j = r.json()
        if "choices" in j:
            m = re.search(r"\{.*\}", j["choices"][0]["message"]["content"], re.S)
            if m: return json.loads(m.group(0))
        time.sleep(4 * (attempt + 1))
    raise RuntimeError(f"no description for {path.name}")

def run(r):
    d = ask(OUT / f"{r['id']}_face.jpg", FACE_Q); d.update(ask(OUT / f"{r['id']}_body.jpg", BODY_Q))
    return r["id"], d

if __name__ == "__main__":
    man = json.load(open(OUT / "manifest.json"))
    with cf.ThreadPoolExecutor(3) as ex: res = dict(ex.map(run, man))
    for r in man: r["seen"] = res[r["id"]]
    json.dump(man, open(OUT / "manifest.json", "w"), indent=1)
    for r in man[:3]: print(r["id"], r["seen"])
