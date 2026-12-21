"""Run the identical recorded clips through two local Whisper checkpoints."""
import argparse,json,pathlib,time,wave
import numpy as np

def pcm(path):
    with wave.open(path,'rb') as stream:
        if (stream.getnchannels(),stream.getsampwidth(),stream.getframerate())!=(1,2,16000): raise ValueError('Expected mono 16 kHz PCM WAV')
        return np.frombuffer(stream.readframes(stream.getnframes()),dtype='<i2').astype(np.float32)/32768.0
from faster_whisper import WhisperModel
p=argparse.ArgumentParser()
p.add_argument("--audio",default="benchmark-audio")
p.add_argument("--tiny",default="tiny")
p.add_argument("--base",default="base")
p.add_argument("--out",default="benchmark-raw.json")
a=p.parse_args()
manifest=json.loads((pathlib.Path(a.audio)/"manifest.json").read_text())
rows=[]
for name,weights in (("Whisper tiny",a.tiny),("Whisper base",a.base)):
    model=WhisperModel(weights,device="cpu",compute_type="int8",cpu_threads=2,num_workers=1)
    warm,_=model.transcribe(pcm(manifest[0]['path']),language=manifest[0]['lang'],beam_size=1,vad_filter=False,condition_on_previous_text=False,temperature=0,max_new_tokens=40)
    list(warm)
    for item in manifest:
        started=time.perf_counter()
        segments,_=model.transcribe(pcm(item["path"]),language=item["lang"],beam_size=1,vad_filter=False,condition_on_previous_text=False,temperature=0,max_new_tokens=40)
        segments=list(segments)
        transcript=" ".join(s.text.strip() for s in segments).strip()
        rows.append({**item,"model":name,"transcript":transcript,"meanLogProb":(sum(s.avg_logprob for s in segments)/len(segments)) if segments else None,"latencyMs":round((time.perf_counter()-started)*1000)})
        if len(rows)%10==0: print('clips scored:',len(rows),flush=True)
    print(name,len(manifest),"clips",flush=True)
pathlib.Path(a.out).write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
