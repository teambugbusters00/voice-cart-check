import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {evaluate} from './engine.mjs';
import {writeReal} from './groq-real-benchmark.mjs';

export const MODELS=['whisper-large-v3','whisper-large-v3-turbo'];
const endpoint='https://api.groq.com/openai/v1/audio/transcriptions';
export async function transcribe(clip,model,key,request=fetch){
 const form=new FormData();
 form.append('file',new Blob([Buffer.from(clip.audio,'base64')],{type:clip.mime??'audio/mpeg'}),'sample.'+(clip.ext??'mp3'));
 form.append('model',model);
 form.append('language',clip.lang);
 form.append('temperature','0');
 form.append('response_format','json');
 const start=performance.now();
 try{
  const res=await request(endpoint,{method:'POST',headers:{Authorization:'Bearer '+key},body:form,signal:AbortSignal.timeout(12000)});
  if(!res.ok)return {error:'HTTP '+res.status};
  const data=await res.json();
  if(typeof data.text!=='string'||data.text.length>2000)return {error:'Unexpected response'};
  return {transcript:data.text,ms:Math.round(performance.now()-start)};
 }catch{return {error:'Connection or timeout'};}
}

export async function compare(clips,key,request=fetch){
 if(!key)return {status:'key_required',source:'Synthetic playback; no personal data',rows:[]};
 const rows=[];
 for(let i=0;i<clips.length;i++){
  const clip=clips[i], order=i%2?[...MODELS].reverse():MODELS;
  for(const model of order){
   const response=await transcribe(clip,model,key,request);
   const parsed=response.error?null:evaluate(response.transcript);
   const actual=parsed?.constraints??null;
   const sameSet=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
   rows.push({model,id:clip.id,condition:clip.condition,language:clip.lang,expected:clip.expected,...response,
    actual, budget:actual===null?false:clip.expected.budget===null
     ? parsed.state==='clarify'&&JSON.stringify(parsed.budgetOptions)==='[1500,15000]'
     : actual.budget===clip.expected.budget,
    size:actual===null?false:actual.size===clip.expected.size,
    exclusions:actual===null?false:sameSet(actual.exclude,clip.expected.exclude)});
  }
  if(rows.slice(-2).every(r=>r.error==='HTTP 401'||r.error==='HTTP 403'))break;
 }
 const summary=MODELS.map(model=>{
  const subset=rows.filter(r=>r.model===model), success=subset.filter(r=>!r.error);
  const times=success.map(r=>r.ms).sort((a,b)=>a-b);
  const p=q=>times[Math.ceil(times.length*q)-1]??null;
  const counts=Object.fromEntries(['budget','size','exclusions'].map(k=>[k,{correct:success.filter(r=>r[k]).length,total:success.length}]));
  return {model,successful:success.length,attempted:subset.length,p50Ms:p(.5),p95Ms:p(.95),counts};
 });
 return {status:rows.length===clips.length*2&&rows.every(r=>!r.error)?'complete':'partial',
  source:'Four existing synthetic shopping prompts in quiet and 10 dB added noise; no human recording.',
  metrics:'Ambiguous budget counts as correct only if both target amounts were detected and the cart is held. Latency includes Groq request, transfer and parsing. No separately measured cost.',
  summary,rows};
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const clips=JSON.parse(await readFile(new URL('./groq-clips.json',import.meta.url),'utf8'));
 const key=process.env.GROQ_API_KEY;
 const realStarted=Date.now();
 await writeReal(key,MODELS,transcribe);
 // Each pack has eight calls per model. Separate the packs by a full RPM window.
 if(key)await new Promise(resolve=>setTimeout(resolve,Math.max(0,65000-(Date.now()-realStarted))));
 const report=await compare(clips,key);
 await writeFile('groq-report.json',JSON.stringify(report,null,2)+'\n');
 console.log('Groq benchmark report: '+report.status);
}
