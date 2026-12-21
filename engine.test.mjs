import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from './engine.mjs';
test('mixed-language request keeps INR amount, size and excluded white',()=>{
 const r=evaluate('₹1,500 के अंदर running shoes, size 8, white नहीं');
 assert.equal(r.state,'ready');assert.equal(r.constraints.budget,1500);assert.equal(r.constraints.size,8);
 assert.deepEqual(r.constraints.exclude,['white']);assert.ok(r.options.every(x=>x.color!=='white'&&x.price<=1500&&x.size===8));
});
test('Devanagari digits and negation work',()=>{
 const r=evaluate('रनिंग जूते, १५०० रुपये तक, साइज़ ८, सफ़ेद मत');
 assert.equal(r.state,'ready');assert.deepEqual(r.constraints.exclude,['white']);
});
test('spoken amount is normalized, not guessed',()=>{
 assert.equal(evaluate('running shoes under fifteen hundred, size eight, not white').constraints.budget,1500);
 assert.equal(evaluate('running shoes under fifteen, size eight').state,'clarify');
});
test('budget correction and conflicting sizes are held',()=>{
 assert.equal(evaluate('running shoes under ₹1500 not ₹15000, size 8').state,'clarify');
 assert.equal(evaluate('running shoes under ₹1500, size 8 or size 9').state,'clarify');
});
test('there is no match rather than silently breaking a constraint',()=>{
 const r=evaluate('running shoes under ₹700, size 8, no white');
 assert.equal(r.state,'no_match');assert.deepEqual(r.options,[]);
});
test('unsupported currency and purchase requests are held',()=>{
 assert.equal(evaluate('running shoes under $1000 size 8').state,'clarify');
 assert.equal(evaluate('buy running shoes now under ₹1500 size 8').state,'clarify');
});
test('routine request can return a constrained non-shoe shortlist',()=>{
 const r=evaluate('headphones under ₹1200, avoid black');
 assert.equal(r.state,'ready');assert.equal(r.options.length,1);assert.equal(r.options[0].id,'H03');
});

test('an explicitly preferred missing color is not silently ignored',()=>{
 assert.equal(evaluate('red running shoes under ₹1500 size 8').state,'no_match');
});
test('English negation attaches to the following color, not both',()=>{
 const r=evaluate('white not black running shoes under ₹1500 size 8');
 assert.equal(r.state,'ready');assert.equal(r.constraints.preferred,'white');assert.deepEqual(r.constraints.exclude,['black']);
});

test('clarification only accepts a budget actually heard and cannot bypass other checks',()=>{
 const text='running shoes under ₹1500 or under ₹15000, size 8, no white';
 const blocked=evaluate(text);
 assert.deepEqual(blocked.budgetOptions,[1500,15000]);assert.equal(blocked.state,'clarify');
 assert.equal(evaluate(text,{confirmedBudget:1200}).state,'clarify');
 const confirmed=evaluate(text,{confirmedBudget:1500});
 assert.equal(confirmed.state,'ready');assert.ok(confirmed.options.every(x=>x.price<=1500&&x.color!=='white'));
 assert.equal(evaluate('running shoes under ₹1500 or under ₹15000',{confirmedBudget:1500}).state,'clarify');
});

const {speechBudgetDecision,spokenBudget}=await import('./engine.mjs');
test('spoken amount must be a single exact amount, not yes or a shopping command',()=>{
 assert.equal(spokenBudget('पंद्रह सौ रुपये'),1500);
 assert.equal(spokenBudget('₹15,000'),15000);
 for(const x of ['yes','1500 or 15000','buy for 1500','1500.50']) assert.equal(spokenBudget(x),null);
});
test('one plausible transcribed amount is not enough to show a voice cart',()=>{
 const request='running shoes under ₹1500 size 8';
 assert.deepEqual(speechBudgetDecision(request).budgetOptions,[1500]);
 assert.equal(speechBudgetDecision(request,[],15000).state,'clarify');
 assert.equal(speechBudgetDecision(request,[],1500).state,'ready');
});
test('disagreement between speech alternatives blocks even an attempted confirmation',()=>{
 const request='running shoes under ₹1500 size 8';
 const review=speechBudgetDecision(request,['running shoes under ₹15000 size 8'],1500);
 assert.equal(review.state,'clarify');
 assert.equal(review.options.length,0);
 assert.equal(review.budgetOptions.length,0);
});
