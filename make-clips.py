"""Create two recorded conditions per prompt with local eSpeak NG (synthetic, not human audio)."""
import argparse, array, json, math, pathlib, random, subprocess, tempfile, wave
parser=argparse.ArgumentParser()
parser.add_argument("--espeak",default="espeak-ng")
parser.add_argument("--espeak-data-parent")
parser.add_argument("--out",default="benchmark-audio")
a=parser.parse_args()
root=pathlib.Path(a.out)
root.mkdir(parents=True,exist_ok=True)
rows=[]
for i,row in enumerate(json.loads(pathlib.Path("benchmark-cases.json").read_text())):
    base=root/(row["id"]+"-quiet.wav")
    noisy=root/(row["id"]+"-noise.wav")
    with tempfile.TemporaryDirectory() as tmp:
        tmp=pathlib.Path(tmp)/"raw.wav"
        command=[a.espeak]
        if a.espeak_data_parent: command+=["--path="+a.espeak_data_parent]
        command+=["-v","hi" if row["lang"]=="hi" else "en-gb","-s","145","-w",str(tmp),row["text"]]
        subprocess.run(command,check=True)
        subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(tmp),"-ac","1","-ar","16000","-c:a","pcm_s16le",str(base)],check=True)
    with wave.open(str(base),"rb") as f:
        params=f.getparams()
        samples=array.array("h",f.readframes(f.getnframes()))
    rms=math.sqrt(sum(x*x for x in samples)/len(samples))
    rng=random.Random(731+i)
    # 10 dB target global signal-to-noise ratio; deterministic Gaussian noise.
    noise_sd=rms/(10**(10/20))
    mix=array.array("h",(max(-32768,min(32767,round(x+rng.gauss(0,noise_sd)))) for x in samples))
    with wave.open(str(noisy),"wb") as f:
        f.setparams(params)
        f.writeframes(mix.tobytes())
    for condition,path in (("quiet",base),("noise",noisy)):
        rows.append({**row,"condition":condition,"path":str(path)})
(root/"manifest.json").write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print(len(rows),"synthetic clips")
