import { readFile, writeFile } from 'node:fs/promises';
import {evaluate} from './engine.mjs';
const input=process.argv[2]||'benchmark-raw.json';
const output=process.argv[3]||'benchmark-results.json';
const maxTokens=Number(process.argv[4]??40);
const rows=JSON.parse(await readFile(input,'utf8')).map(row=>{
 const observed=evaluate(row.transcript), equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 return {...row,observed:{state:observed.state,...observed.constraints},checks:{
 budget:row.expected.budget===null?null:observed.constraints.budget===row.expected.budget,
 size:row.expected.size===null?null:observed.constraints.size===row.expected.size,
 exclusion:row.expected.exclude.length?equal([...observed.constraints.exclude].sort(),[...row.expected.exclude].sort()):null,
 state:observed.state===row.expected.state
 }};
});
const summary=[];
const quantile=(values,q)=>{const x=[...values].sort((a,b)=>a-b);return x[Math.max(0,Math.ceil(x.length*q)-1)];};
for(const model of new Set(rows.map(x=>x.model)))for(const condition of ['quiet','noise']){
 const group=rows.filter(x=>x.model===model&&x.condition===condition);
 const scores=Object.fromEntries(['budget','size','exclusion','state'].map(k=>[k,{
  correct:group.filter(x=>x.checks[k]===true).length,total:group.filter(x=>x.checks[k]!==null).length
 }]));
 summary.push({model,condition,clips:group.length,scores,p50Ms:quantile(group.map(x=>x.latencyMs),.5),p95Ms:quantile(group.map(x=>x.latencyMs),.95)});
}
await writeFile(output,JSON.stringify({method:'Synthetic eSpeak NG, 20 prompts × quiet/10 dB added noise. Identical clips, local CPU INT8, supplied language, beam 1 and '+(maxTokens?'a common '+maxTokens+'-token decoder cap':'no explicit decoder cap')+'. End-to-end scores include the cart parser. Timing excludes audio generation and model load. Not a human or Android benchmark.',summary,rows},null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
