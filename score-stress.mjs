import {readFile} from 'node:fs/promises';
import {evaluate} from './engine.mjs';
const rows=JSON.parse(await readFile(process.argv[2]??'stress-raw.json','utf8'));
const models=[...new Set(rows.map(x=>x.model))];
const cutoffs=[-Infinity,-1.5,-1.25,-1,-.75,-.5];
const rate=(items,k)=>({correct:items.filter(x=>x.actual[k]===x.expected[k]).length,total:items.length});
const quantile=(xs,q)=>[...xs].sort((a,b)=>a-b)[Math.ceil(q*xs.length)-1]??null;
for(const r of rows)r.actual=evaluate(r.transcript).constraints;
function counts(items,cutoff){
 const accepted=items.filter(r=>r.actual.budget!==null&&r.meanLogProb!==null&&r.meanLogProb>=cutoff);
 return {total:items.length,accepted:accepted.length,wrongBudget:accepted.filter(r=>r.expected.budget!==r.actual.budget).length};
}
const result=models.map(model=>{
 const group=rows.filter(r=>r.model===model);
 const calibration=group.filter(r=>Number(r.id.split('-').at(-1))%2===1);
 const holdout=group.filter(r=>Number(r.id.split('-').at(-1))%2===0);
 // Pick the highest-coverage threshold with no admitted wrong budgets on calibration.
 const choice=cutoffs.map(c=>({c,...counts(calibration,c)})).filter(x=>!x.wrongBudget).sort((a,b)=>b.accepted-a.accepted)[0];
 const conditions=[...new Set(group.map(x=>x.condition))].map(condition=>{
  const subset=group.filter(x=>x.condition===condition);
  const exclusions=subset.filter(r=>r.expected.exclude.length);
  return {condition,budget:rate(subset.filter(r=>r.expected.budget!==null),'budget'),size:rate(subset.filter(r=>r.expected.size!==null),'size'),exclusions:{correct:exclusions.filter(r=>JSON.stringify(r.actual.exclude)===JSON.stringify(r.expected.exclude)).length,total:exclusions.length},p50Ms:quantile(subset.map(r=>r.latencyMs),.5),p95Ms:quantile(subset.map(r=>r.latencyMs),.95)};
 });
 return {model,conditions,ungatedHoldout:counts(holdout,-Infinity),calibrationPolicy:choice?Number.isFinite(choice.c)?choice.c:'no cutoff':'abstain on all',calibration:choice??{...counts(calibration,Infinity),c:null},heldoutWithCutoff:counts(holdout,choice?.c??Infinity)};
});
console.log(JSON.stringify(result,null,2));
