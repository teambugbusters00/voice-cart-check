"""Add time-stretched, more heavily masked variants; not new speakers or real recordings."""
import json, pathlib, subprocess
root = pathlib.Path("benchmark-audio")
out = pathlib.Path("benchmark-stress")
out.mkdir(exist_ok=True)
base = json.loads((root / "manifest.json").read_text())
rows = []
for row in [r for r in base if r["condition"] == "quiet"]:
    for condition, tempo, noisy in [("faster", 1.22, False), ("faster-noise", 1.22, True)]:
        path = out / f'{row["id"]}-{condition}.wav'
        source = root / f'{row["id"]}-{"noise" if noisy else "quiet"}.wav'
        subprocess.run(["ffmpeg","-y","-v","error","-i",str(source),"-af",f"atempo={tempo}","-ar","16000","-ac","1",str(path)],check=True)
        rows.append({**row,"condition":condition,"path":str(path)})
(out / "manifest.json").write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n")
