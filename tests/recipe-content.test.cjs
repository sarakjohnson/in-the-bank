const {test}=require('node:test');
const assert=require('node:assert/strict');
const {recipes,dinners,household}=require('./helpers.cjs');
const {createEngine}=require('../engine.js');
const {apply,load}=require('../recipe-content.js');
const updates=require('../recipes/week-1-content.json');
const rows=Object.entries(updates).map(([recipe_id,content])=>({recipe_id,content,revision:1}));
const clone=value=>structuredClone(value);
function memory(){const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),data};}
function client(result){return {from(table){assert.equal(table,'itb_recipe_content');return {select(fields){assert.equal(fields,'recipe_id,content,revision');return {eq(column,id){assert.equal(column,'household_id');assert.equal(id,'home-a');return Promise.resolve(result)}}}}}};}
test('all reviewed revisions cover every cooking ingredient and preserve every grocery allocation',()=>{
 const changed=clone(recipes),before=createEngine(recipes,dinners),after=createEngine(changed,dinners);
 assert.equal(apply(changed,dinners,rows),15);
 for(const id of Object.keys(recipes)){
  for(const field of ['ingredients','components','servings','source','author','variations'])assert.deepEqual(changed[id][field],recipes[id][field],id+' '+field);
  for(const n of [1,2,4,6])assert.deepEqual(after.expand(id,n),before.expand(id,n),id+' groceries');
 }
 for(const lunch of [0,1,2])for(const breakfast of [1,2])for(let week=0;week<4;week++){
  const state={...household(),lunch,breakfast};
  assert.deepEqual(after.aggregate(state,week),before.aggregate(state,week));
  assert.equal(after.shoppingSignature(state,week),before.shoppingSignature(state,week));
 }
 assert.ok(after.stepReferences('d0',4).includes('pantry:3'));
 assert.equal(changed.d0.pantryIngredients[3][0]*4/changed.d0.servings,1);
 assert.match(changed.cakes.steps[3],/two patties per selected serving/);
 assert.match(changed.moroccan.steps[0],/dry brown rice/);
});
test('bad revisions reject atomically, including changes to purchased quantities and missing references',()=>{
 for(const mutate of [
  r=>r.push(clone(r[0])),r=>r[1].content.ingredients=[],r=>r[1].content.pantryIngredients[0][0]=-1,
  r=>r[1].content.stepIngredients[0]=['pantry:99'],r=>r[1].content.stepIngredients[0]=[999],
  r=>r[1].content.stepIngredients=r[1].content.stepIngredients.map(()=>[]),r=>r[1].recipe_id='__proto__',
  r=>r[1].content.steps[0]='bad\nstep',r=>r[1].revision=0,r=>r[1].content.privateNotes='no'
 ]){const catalog=clone(recipes),bad=clone(rows);mutate(bad);assert.throws(()=>apply(catalog,dinners,bad));assert.deepEqual(catalog,recipes);}
});
test('recipe cache is account/household scoped and network fallback retains validated revisions',async()=>{
 const storage=memory(),catalog=clone(recipes),args={storage,userId:'user-a',householdId:'home-a',catalog,dinners};
 assert.equal((await load({...args,client:client({data:rows})})).message,'');
 const key='in-the-bank:user-a:home-a:recipes:v1';assert.ok(storage.getItem(key));
 const offline=client({error:{message:'TypeError: Failed to fetch'}}),restored=clone(recipes);
 assert.match((await load({...args,catalog:restored,client:offline})).message,/saved recipe revisions/);
 assert.deepEqual(restored.d0.steps,catalog.d0.steps);
 const other=clone(recipes);assert.match((await load({...args,userId:'user-b',catalog:other,client:offline})).message,/original recipes/);assert.deepEqual(other,recipes);
});
test('authorization and malformed remote content never fall back to cached permissions or overwrite recipes',async()=>{
 const storage=memory(),catalog=clone(recipes),args={storage,userId:'user-a',householdId:'home-a',catalog,dinners};
 await load({...args,client:client({data:rows})});
 const previous=storage.getItem('in-the-bank:user-a:home-a:recipes:v1');
 await assert.rejects(load({...args,client:client({error:{message:'Permission denied',code:'42501',status:403}})}),/Permission denied/);
 await assert.rejects(load({...args,client:client({data:[{recipe_id:'d0',revision:1,content:{}}]})}),/Invalid/);
 assert.equal(storage.getItem('in-the-bank:user-a:home-a:recipes:v1'),previous);
});
test('unreadable device recipes are retained in a recovery copy before a validated refresh',async()=>{
 const storage=memory(),key='in-the-bank:user-a:home-a:recipes:v1';storage.setItem(key,'broken JSON');
 await load({storage,userId:'user-a',householdId:'home-a',catalog:clone(recipes),dinners,client:client({data:rows})});
 assert.ok([...storage.data].some(([k,v])=>k.startsWith(key+':recovery:')&&v==='broken JSON'));
});
