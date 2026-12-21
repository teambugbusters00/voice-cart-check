import {evaluate} from './engine.mjs';
const by=id=>document.getElementById(id);
const transcript=by('transcript'), speech=by('speech-status'), output=by('status');
const cash=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
function node(tag,text){const el=document.createElement(tag);el.textContent=text;return el;}
function clear(status='Request changed. Check it again.'){
 output.textContent=status;
 by('fields').replaceChildren();by('fields').hidden=true;
 by('questions').replaceChildren();by('questions').hidden=true;
 by('choices').replaceChildren();
 by('cart').replaceChildren();by('cart').hidden=true;
}
function paint(result,source){
 clear();
 const c=result.constraints;
 const terms=[['Product',c.kind],['Max budget',c.budget!=null?cash.format(c.budget):null],['Size',c.size],['Exclude',c.exclude.join(', ')],['Prefer',c.preferred]];
 for(const [label,value] of terms)by('fields').append(node('dt',label),node('dd',value||'—'));
 by('fields').hidden=false;
 if(result.state==='clarify'){
   output.textContent='Held for clarification. No cart was created.';
   by('questions').replaceChildren(...result.questions.map(item=>node('li',item)));
   by('questions').hidden=false;
   for(const value of result.budgetOptions??[]){
     const button=node('button','Use '+cash.format(value)+' maximum');
     button.type='button';
     button.addEventListener('click',()=>{
       if(transcript.value!==source)return;
       paint(evaluate(source,{confirmedBudget:value}),source);
     });
     by('choices').append(button);
   }
   return;
 }
 if(result.state==='no_match'){output.textContent='No catalog item meets every constraint. Nothing was added.';return;}
 output.textContent=result.options.length+' matching demo items. Verify budget, size and exclusions, then choose one.';
 for(const item of result.options){
   const button=node('button','');button.type='button';button.className='choice';
   button.append(node('span',item.name+' · '+item.color+(item.size?' · size '+item.size:'')),node('strong',cash.format(item.price)));
   button.addEventListener('click',()=>{
     by('cart').replaceChildren(node('strong','Mock cart · '+item.name),node('div',cash.format(item.price)+' total. No order or payment was made.'));
     by('cart').hidden=false;
   });
   by('choices').append(button);
 }
}
by('query').addEventListener('submit',event=>{event.preventDefault();paint(evaluate(transcript.value),transcript.value);});
transcript.addEventListener('input',()=>clear());
by('samples').addEventListener('click',event=>{
 const button=event.target.closest('button[data-example]');
 if(!button)return;
 transcript.value=button.dataset.example;clear('Example loaded. Press Check request.');transcript.focus();
});
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
if(!Recognition){
 by('mic').disabled=true; by('speech-lang').disabled=true;
 speech.textContent='Microphone transcription is not supported in this browser. Type or paste instead.';
}
let recognition=null;
by('mic').addEventListener('click',()=>{
 if(!Recognition)return;
 if(recognition){recognition.stop();return;}
 try {
   const instance=new Recognition();recognition=instance;
   instance.lang=by('speech-lang').value;instance.interimResults=false;instance.maxAlternatives=1;
   instance.onresult=event=>{
     transcript.value=event.results[0][0].transcript.slice(0,400);
     clear('Speech transcribed. Check the text before running.');
     speech.textContent='Transcript ready. You can correct it.';
   };
   instance.onerror=()=>{speech.textContent='Microphone or speech service unavailable. You can type instead.';};
   instance.onend=()=>{recognition=null;by('mic').textContent='Use microphone';};
   instance.start();by('mic').textContent='Stop microphone';speech.textContent='Listening…';
 }catch{recognition=null;by('mic').textContent='Use microphone';speech.textContent='Microphone could not start. Type instead.';}
});
