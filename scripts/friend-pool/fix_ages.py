import sys, json, subprocess
sys.path.insert(0, "/root/friend-pool")
import qa
from pathlib import Path
ids = sys.argv[1:]
man = {r["id"]: r for r in json.load(open("/root/friend-pool/out/manifest.json"))}
for attempt in range(3):
    if not ids: break
    subprocess.run(["/opt/aider-bridge/venv/bin/python", "/root/friend-pool/gen.py", *ids], capture_output=True)
    man = {r["id"]: r for r in json.load(open("/root/friend-pool/out/manifest.json"))}
    still = []
    for i in ids:
        tgt = man[i]["age"]; ages = []
        for k in ("face", "body"):
            _, v = qa.check(Path(f"/root/friend-pool/out/{i}_{k}.jpg")); ages.append(v.get("apparent_age") or 0)
            man[i].setdefault("qa", {})[k] = v
        ok = all(a >= 25 and tgt - a < 10 for a in ages)
        print(f"try {attempt+1} {i} target {tgt} read {ages} {'OK' if ok else 'again'}", flush=True)
        if not ok: still.append(i)
    json.dump(sorted(man.values(), key=lambda r: r["id"]), open("/root/friend-pool/out/manifest.json", "w"), indent=1)
    ids = still
print("unresolved:", ids)
