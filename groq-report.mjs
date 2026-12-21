import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const raw=JSON.parse(await readFile(new URL('./groq-report.json',import.meta.url),'utf8'));
const run=raw.status==='key_required'?{status:'pending',source:raw.source,rows:[]}:raw;
const report=JSON.stringify(run,null,2)+'\n';
const hasResults=run.summary?.some(model=>model.successful>0);
const reportCaption=run.status==='complete'?'Benchmark complete.':hasResults?'Partial benchmark results.':'Benchmark results are not available yet.';
const realDocument=await readFile(new URL('./groq-real-report.json',import.meta.url),'utf8').catch(()=>JSON.stringify({status:'pending'}));
const real=JSON.parse(realDocument);
const realTable=real.n>0?'<table><tr><th>Model</th><th>Word error rate</th><th>Median latency</th></tr>'+real.results.map(s=>'<tr><td>'+s.model+'</td><td>'+(s.wer===null?'—':(100*s.wer).toFixed(1)+'%')+'</td><td>'+(s.p50Ms??'—')+' ms</td></tr>').join('')+'</table><p>'+real.n+' paired test clips scored.</p>':'<p>Real-speech results are not available yet.</p>';
const page=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Voice Cart Check · Groq benchmark</title><style>body{font:16px system-ui;color:#202027;background:#f8f7f4;max-width:55rem;margin:3rem auto;padding:0 1rem}table{border-collapse:collapse;width:100%}td,th{text-align:left;border-bottom:1px solid #ccc;padding:.55rem}a{color:#1e5b57}.scroll{overflow:auto}</style><h1>Voice Cart Check: Groq comparison</h1><p>Whisper Large v3 and Turbo process the same fixed synthetic shopping clips. No microphone uploads are accepted.</p><div class="scroll">${hasResults?'<table><tr><th>Model</th><th>Successful clips</th><th>Budget</th><th>Size</th><th>Exclusions</th><th>Median latency</th></tr>'+run.summary.map(s=>'<tr><td>'+s.model+'</td><td>'+s.successful+'/'+s.attempted+'</td>'+['budget','size','exclusions'].map(k=>'<td>'+s.counts[k].correct+'/'+s.counts[k].total+'</td>').join('')+'<td>'+(s.p50Ms??'—')+' ms</td></tr>').join('')+'</table>':''}</div><p>${reportCaption} Synthetic inputs, not a human-speech evaluation.</p><h2>Real Hinglish speech</h2><p>MUCS 2021 test clips are technical tutorials, not shopping requests. Lower word error rate is better. <a href="https://www.openslr.org/104">Dataset and license</a>.</p>${realTable}<p><a href="/real.json">Real-speech aggregate report</a></p><p><a href="/report.json">Raw synthetic benchmark results</a> · <a href="https://voice-cart-check.onrender.com/">Open token-free cart demo</a></p></html>`;
createServer((req,res)=>{
 const p=req.url;
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET'){res.writeHead(405).end();return;}
 if(p==='/healthz'){res.writeHead(200,{'Content-Type':'text/plain'}).end('ok');return;}
 if(p==='/real.json'){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'}).end(realDocument);return;}
 if(p==='/report.json'){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'}).end(report);return;}
 if(p==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(page);return;}
 res.writeHead(404).end();
}).listen(Number(process.env.PORT||8000),'0.0.0.0');
