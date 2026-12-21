// Standalone constraints engine. No network, accounts, search or payment.
const items = [
 {id:'S01',kind:'running shoes',name:'Tracklight 2',price:1399,size:8,color:'black'},
 {id:'S02',kind:'running shoes',name:'Fleet Dash',price:1299,size:8,color:'white'},
 {id:'S03',kind:'running shoes',name:'Roadbeat',price:1799,size:8,color:'blue'},
 {id:'S04',kind:'running shoes',name:'Tracklight 2',price:1399,size:9,color:'black'},
 {id:'S05',kind:'walking shoes',name:'Daystep',price:1099,size:8,color:'grey'},
 {id:'S06',kind:'walking shoes',name:'Citywalk',price:1499,size:7,color:'black'},
 {id:'S07',kind:'walking shoes',name:'Daystep',price:1099,size:9,color:'white'},
 {id:'S08',kind:'running shoes',name:'Sprint Mono',price:999,size:8,color:'grey'},
 {id:'H01',kind:'headphones',name:'Studio Lite Wired',price:799,size:null,color:'black'},
 {id:'H02',kind:'headphones',name:'Loop Bluetooth',price:1799,size:null,color:'white'},
 {id:'H03',kind:'headphones',name:'Metro Wired',price:1199,size:null,color:'blue'}
];
const COLORS = {
 white:'white|सफेद|सफ़ेद|safed',
 black:'black|काला|काले|kala|kaala',
 blue:'blue|नीला|नीले|neela',
 grey:'grey|gray|धूसर|ग्रे',
 red:'red|लाल|laal',green:'green|हरा|हरे|hara',yellow:'yellow|पीला|पीले|peela',brown:'brown|भूरा|भूरे|bhura'
};
const digitMap = new Map(Array.from('०१२३४५६७८९').map((x,i)=>[x,String(i)]));
const spoken = /fifteen hundred|one thousand five hundred|पंद्रह सौ|पन्द्रह सौ|pandrah sau|dedh hazar|डेढ़ हज़ार|डेढ़ हजार|one thousand|एक हजार|एक हज़ार|two thousand|दो हजार|दो हज़ार|fifteen thousand|पंद्रह हज़ार|पंद्रह हजार|आठ|नौ|सात|eight|nine|seven/gi;
const numbers = new Map(Object.entries({
 'fifteen hundred':'1500','one thousand five hundred':'1500','पंद्रह सौ':'1500','पन्द्रह सौ':'1500','pandrah sau':'1500','dedh hazar':'1500','डेढ़ हज़ार':'1500','डेढ़ हजार':'1500',
 'one thousand':'1000','एक हजार':'1000','एक हज़ार':'1000','two thousand':'2000','दो हजार':'2000','दो हज़ार':'2000','fifteen thousand':'15000','पंद्रह हज़ार':'15000','पंद्रह हजार':'15000',
 'आठ':'8','नौ':'9','सात':'7','eight':'8','nine':'9','seven':'7'
}));
const num = '[0-9]+(?:,[0-9]{2,3})*';
const neg = "(?:no|not|exclude|avoid|without|don't want|नहीं|नही|मत|nahi|nahin|mat)";
const end = '(?=$|[^\\p{L}\\p{M}\\p{N}])';
const start = '(?:^|[^\\p{L}\\p{M}\\p{N}])';
const colors = new Map(Object.entries(COLORS).map(([key,v])=>[key,'(?:'+v+')']));
const normalize = (input) => Array.from(input.toLowerCase().normalize('NFKC').replace(/[’‘]/g,"'")).map(x=>digitMap.get(x)??x).join('')
  .replace(spoken,(m,offset,text)=>{
    const before=text.slice(Math.max(0,offset-1),offset),after=text.slice(offset+m.length,offset+m.length+1);
    return (/\p{L}/u.test(before)||/\p{L}/u.test(after)) ? m : numbers.get(m.toLowerCase())??m;
  });

export function evaluate(input,{confirmedBudget=null}={}){
  const text=normalize(String(input??'').slice(0,400));
  const questions=[];
  const t=[];
  let kind=null;
  if(/running\s+(?:shoes|sneakers)|रनिंग\s+(?:शू[ज़ज]|जूते)/u.test(text))t.push('running shoes');
  if(/walking\s+(?:shoes|sneakers)|वॉकिंग\s+(?:शू[ज़ज]|जूते)/u.test(text))t.push('walking shoes');
  if(/headphones|हेडफोन|हेडफ़ोन/u.test(text))t.push('headphones');
  if(t.length===1)kind=t[0];
  else questions.push(t.length ? 'Choose one product category.' : 'Say running shoes, walking shoes, or headphones.');
  if(/\b(?:buy|order|purchase|pay)\b.{0,20}\b(?:now|for me)\b|खरीद\s*दो|पेमेंट\s*करो/u.test(text)) questions.push('Payment and purchase commands are not supported. This demo only compares products.');
  if(/\$|€|£|\b(?:usd|eur|gbp|dollars?|euros?)\b/u.test(text))questions.push('This demo needs an INR budget.');
  const prefix='(?:₹\\s*|(?:under|below|budget(?:\\s+of)?|up to|max(?:imum)?|less than|within|at most)\\s+(?:₹\\s*|rs\\.?\\s*|inr\\s*)?|(?:rs\\.?|inr)\\s*)';
  const amounts=new Set();
  for(const re of [new RegExp(prefix+'('+num+')'+end,'giu'),new RegExp(start+'('+num+')\\s*(?:रुपये|रुपए|rupees?)?\\s*(?:के अंदर|से कम|tak|ke andar|se kam|तक)'+end,'giu')]){
    for(const m of text.matchAll(re)) amounts.add(Number(m[1].replaceAll(',','')));
  }
  const budgetOptions=[...amounts].filter(n=>Number.isInteger(n)&&n>=100&&n<=50000).sort((a,b)=>a-b);
  let budget=amounts.size>1&&budgetOptions.includes(confirmedBudget)?confirmedBudget:amounts.size===1?[...amounts][0]:null;
  if(!Number.isFinite(budget)||budget<100||budget>50000){budget=null;questions.push(amounts.size>1?'I heard two budgets. Which is the maximum?':'Say one maximum INR budget, for example “under ₹1,500”.');}
  const sizes=new Set(Array.from(text.matchAll(/(?:\bsize|साइज़|साइज)\s*([0-9]{1,2})(?![0-9])/giu),m=>Number(m[1])));
  const size=sizes.size===1?[...sizes][0]:null;
  if(kind&&kind!=='headphones'&&(!size||size<4||size>13))questions.push(sizes.size>1?'Which shoe size should I use?':'Say your shoe size, for example “size 8”.');
  if(kind==='headphones'&&sizes.size)questions.push('Headphones do not use a shoe size. Remove the size and try again.');
  const excluded=[],preferred=[];
  for(const [key,c] of colors){
    const after = new RegExp(start+c+'\\s+(?:नहीं|नही|मत|nahi|nahin|mat)'+end,'iu');
    const before = new RegExp(start+neg+'\\s+'+c+end,'iu');
    const mention = new RegExp(start+c+end,'iu');
    if(after.test(text)||before.test(text))excluded.push(key);
    else if(mention.test(text))preferred.push(key);
  }
  if(preferred.length>1)questions.push('Choose one preferred color, or say which color to exclude.');
  const constraints={kind,budget,size,exclude:excluded,preferred:preferred[0]??null};
  const choices = budget===null && amounts.size>1 ? budgetOptions : [];
  if(questions.length)return {state:'clarify',constraints,questions,options:[],budgetOptions:choices};
  const options=items.filter(x=>x.kind===kind&&x.price<=budget&&(size===null||x.size===size)&&!excluded.includes(x.color)&&(!constraints.preferred||x.color===constraints.preferred)).sort((a,b)=>a.price-b.price);
  return {state:options.length?'ready':'no_match',constraints,questions:[],options};
}

// Confirmation accepts an amount, not an affirmation or a second shopping command.
export function spokenBudget(input) {
 const text=normalize(String(input??'').slice(0,80)).trim().replace(/[.!?।]+$/u,'').trim();
 const match=text.match(/^(?:(?:₹|rs\.?|inr)\s*)?([0-9]+(?:,[0-9]{2,3})*)(?:\s*(?:rupees?|रुप[एये]+))?$/iu);
 if(!match)return null;
 const amount=Number(match[1].replaceAll(',',''));
 return Number.isInteger(amount)&&amount>=100&&amount<=50000?amount:null;
}

export function speechBudgetDecision(primary, alternatives=[], confirmedBudget=null) {
 const main=evaluate(primary,{confirmedBudget});
 const options=main.constraints.budget!==null?[main.constraints.budget]:(main.budgetOptions??[]);
 const otherAmounts=alternatives.flatMap(alt=>{
  const parsed=evaluate(alt);
  return parsed.constraints.budget!==null?[parsed.constraints.budget]:(parsed.budgetOptions??[]);
 });
 const primaryBefore=evaluate(primary);
 const primaryOptions=primaryBefore.constraints.budget!==null?[primaryBefore.constraints.budget]:(primaryBefore.budgetOptions??[]);
 const disagreement=otherAmounts.some(amount=>!primaryOptions.includes(amount));
 const needsConfirmation=options.length>0&&confirmedBudget!==main.constraints.budget;
 if(disagreement||needsConfirmation){
  return {...main,state:'clarify',options:[],questions:[disagreement
   ? 'Speech alternatives disagree on the budget. Correct the transcript and check again.'
   : 'Confirm the exact maximum budget before seeing any matches.',...main.questions],
   budgetOptions:disagreement?[]:options};
 }
 return main;
}
