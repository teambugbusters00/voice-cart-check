import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compare,MODELS} from './groq-benchmark.mjs';
const pack=JSON.parse(await readFile(new URL('./groq-clips.json',import.meta.url),'utf8'));
test('no key means no requests',async()=>{
 assert.equal((await compare(pack,null,()=>assert.fail())).status,'key_required');
});
test('both models see the same fixed bytes with backend-only auth',async()=>{
 const sent=[];
 const r=await compare(pack.slice(0,2),'test',async(url,req)=>{
  assert.equal(url,'https://api.groq.com/openai/v1/audio/transcriptions');
  assert.equal(req.headers.Authorization,'Bearer test');
  sent.push([req.body.get('model'),Buffer.from(await req.body.get('file').arrayBuffer()).toString('base64')]);
  return {ok:true,json:async()=>({text:'running shoes under 1500 size 8 no white'})};
 });
 assert.equal(r.status,'complete');
 for(let i=0;i<2;i++){
  assert.deepEqual(sent.slice(2*i,2*i+2).map(x=>x[0]).sort(),[...MODELS].sort());
  assert.ok(sent.slice(2*i,2*i+2).every(x=>x[1]===pack[i].audio));
 }
 assert.ok(!JSON.stringify(r).includes('Bearer test'));
});
test('invalid credentials stop after the first pair and never log the response body',async()=>{
 let calls=0;
 const r=await compare(pack,'test',async()=>{calls++;return {ok:false,status:401,json:async()=>assert.fail()};});
 assert.equal(calls,2);
 assert.equal(r.status,'partial');
});
