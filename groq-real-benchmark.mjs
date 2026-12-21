import {writeFile} from 'node:fs/promises';
const endpoint = 'https://datasets-server.huggingface.co/rows';
const dataset = 'dianavdavidson/MUCS-Hinglish';
const source = 'https://www.openslr.org/104';
const target = 8;
const offsets = [0,350,700,1050,1400,1750,2100,2450,2800,3050];
const words = (text) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\u200c\u200d]+/gu,' ').trim().split(/\s+/).filter(Boolean);

export function editDistance(a,b){
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){
   const next=[i];
   for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]!==b[j-1]));
   prev=next;
 }
 return prev[b.length];
}

async function subset(){
 const batches=await Promise.allSettled(offsets.map(async offset=>{
   const params=new URLSearchParams({dataset,config:'default',split:'test',offset:String(offset),length:'12'});
   const r=await fetch(endpoint+'?'+params,{signal:AbortSignal.timeout(12000)});
   if(!r.ok)throw new Error('Dataset viewer HTTP '+r.status);
   return (await r.json()).rows??[];
 }));
 const selected=[],speakers=new Set();
 for(const batch of batches){
   if(batch.status!=='fulfilled')continue;
   for(const {row,row_idx} of batch.value){
     const ref=row?.transcript;
     const audio=Array.isArray(row?.audio)?row.audio[0]:row?.audio;
     if(typeof row?.speaker_id!=='string'||speakers.has(row.speaker_id)||typeof ref!=='string'||words(ref).length<5||
       !/[a-z]{2,}/i.test(ref)||!/\p{Script=Devanagari}/u.test(ref)||typeof audio?.src!=='string'||
       words(ref).length>24||(Number.isFinite(audio.duration)&&(audio.duration<1||audio.duration>18)))continue;
     let u;try{u=new URL(audio.src);}catch{continue;}
     if(u.protocol!=='https:'||!(u.hostname==='huggingface.co'||u.hostname.endsWith('.huggingface.co')||u.hostname.endsWith('.hf.co')))continue;
     selected.push({row:row_idx,speaker:row.speaker_id,ref,url:u.href});speakers.add(row.speaker_id);break;
   }
 }
 if(selected.length<6)throw new Error('Fewer than six distinct eligible test speakers');
 const clips=[];
 for(const item of selected.slice(0,target)){
   const res=await fetch(item.url,{signal:AbortSignal.timeout(10000)});
   if(!res.ok)throw new Error('Dataset audio HTTP '+res.status);
   const type=res.headers.get('content-type')?.split(';')[0]??'';
   const bytes=Buffer.from(await res.arrayBuffer());
   if(!bytes.length||bytes.length>2_000_000)throw new Error('Unexpected fixed-clip size');
   // Viewer assets can be MP3, WAV, or FLAC; validate bytes rather than relying on names.
   const wave=bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WAVE';
   const flac=bytes.subarray(0,4).toString()==='fLaC';
   const mp3=bytes.subarray(0,3).toString()==='ID3'||(bytes[0]===255&&(bytes[1]&224)===224);
   if(!wave&&!flac&&!mp3)throw new Error('Unsupported dataset audio format');
   const ext=wave?'wav':flac?'flac':'mp3';
   clips.push({row:item.row,ref:item.ref,lang:'hi',audio:bytes.toString('base64'),ext,mime:type.startsWith('audio/')?type:'audio/'+(wave?'wav':flac?'flac':'mpeg')});
 }
 return clips;
}

export async function runReal(key,models,transcribe,load=subset){
 const metadata={source,mirror:'https://huggingface.co/datasets/'+dataset,split:'test',license:'CC BY-SA 4.0',
  description:'Human-recorded Hindi–English technical tutorials. Exact token WER after Unicode normalization, lowercasing and punctuation removal. Hindi language hint applied to both models. Not a shopping-task benchmark.'};
 if(!key)return {...metadata,status:'pending'};
 try{
   const clips=await load();
   const result=models.map(model=>({model,edits:0,referenceWords:0,times:[],failed:0}));
   const paired=[];
   for(let i=0;i<clips.length;i++){
     const clip=clips[i], refs=words(clip.ref), responses=[];
     for(const j of i%2?[1,0]:[0,1])responses[j]=await transcribe(clip,models[j],key);
     for(let j=0;j<2;j++)if(responses[j]?.error)result[j].failed++;
     if(responses.some(r=>r?.error)||responses.length!==2)continue;
     paired.push(clip.row);
     for(let j=0;j<2;j++){
       const x=result[j];
       x.edits+=editDistance(refs,words(responses[j].transcript));
       x.referenceWords+=refs.length;x.times.push(responses[j].ms);
     }
   }
   return {...metadata,status:paired.length===clips.length?'complete':'partial',n:paired.length,attempted:clips.length,rowIndexes:paired,
     results:result.map(({times,...x})=>{
       times.sort((a,b)=>a-b);
       return {...x,wer:x.referenceWords?x.edits/x.referenceWords:null,p50Ms:times[Math.ceil(times.length*.5)-1]??null};
     })};
 }catch(err){return {...metadata,status:'unavailable',reason:/^(Dataset (viewer|audio) HTTP \d{3}|Fewer than six|Unsupported dataset audio|Unexpected fixed-clip)/.test(err.message)?err.message:'Dataset could not be fetched or processed'};}
}

export async function writeReal(key,models,transcribe){
 const report=await runReal(key,models,transcribe);
 await writeFile('groq-real-report.json',JSON.stringify(report,null,2)+'\n');
 console.log('MUCS aggregate only: '+JSON.stringify({status:report.status,n:report.n,attempted:report.attempted,reason:report.reason,results:report.results}));
}
