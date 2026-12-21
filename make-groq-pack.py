"""Build a small fixed synthetic comparison pack from the existing benchmark clips."""
import base64, json, pathlib, subprocess
manifest = json.loads(pathlib.Path("benchmark-audio/manifest.json").read_text())
chosen = {"clip-01", "clip-08", "clip-11", "clip-19"}
results = []
for row in manifest:
    if row["id"] not in chosen:
        continue
    audio = subprocess.check_output(["ffmpeg","-v","error","-i",row["path"],"-ac","1","-ar","16000","-b:a","16k","-f","mp3","-"])
    results.append({k:v for k,v in row.items() if k != "path"} | {"audio":base64.b64encode(audio).decode()})
if len(results) != 8:
    raise ValueError("Expected four prompts, each in two conditions")
pathlib.Path("groq-clips.json").write_text(json.dumps(results, ensure_ascii=False, separators=(",", ":"))+"\n")
