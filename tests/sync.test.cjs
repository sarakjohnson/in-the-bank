'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Store}=require('../sync.js');
const {household,recipes,dinners}=require('./helpers.cjs');
const {createEngine}=require('../engine.js');
const {privateDefaults,validPrivate}=require('../state.js');
const {togglePlanDay,planProgress,key}=require('../engine.js');
const clone=x=>structuredClone(x);
function fixture(options={}){
 const records={household:{data:household(),revision:0},wellness:{data:privateDefaults(),revision:0}};
 const storage=options.storage||new Map();
 storage.getItem??=key=>storage.get(key)??null;
 storage.setItem??=(key,value)=>storage.set(key,value);
 const writes=[],remote=[];
 const api={async read(k){return clone(records[k])},async write(k,revision,data){writes.push({kind:k,revision,data:clone(data)});if(records[k].revision!==revision)return null;records[k]={data:clone(data),revision:revision+1};return revision+1},...options.api};
 const initial={household:records.household.data,household_revision:0,wellness:records.wellness.data,wellness_revision:0};
 const store=new Store({storage,userId:'user-a',householdId:'home-a',initial,validate:{household:createEngine(recipes,dinners).validImport,wellness:validPrivate},onRemote:(...r)=>remote.push(r),...options,api});
 return {store,records,writes,storage,remote,api};
}
test('shared and private changes use separate snapshots and account-scoped device keys',async()=>{
 const f=fixture();try{
  f.store.queue('household',{...household(),dinner:4});f.store.queue('wellness',{...privateDefaults(),journal:{'2026-11-29':{Notes:'Synthetic private note'}}});
  await f.store.flush();assert.equal(f.writes.length,2);assert.ok(!JSON.stringify(f.writes[0]).includes('private note'));assert.equal(f.writes[1].kind,'wellness');assert.equal(f.store.hasPending(),false);
  const other=fixture({storage:f.storage,userId:'user-b'});assert.notEqual(other.store.keys.wellness,f.store.keys.wellness);assert.deepEqual(other.store.parts.wellness.data,privateDefaults());other.store.dispose();
 }finally{f.store.dispose()}
});
test('offline writes persist, restore and retry; a shared failure does not block private sync',async()=>{
 const f=fixture();try{
  f.api.write=async(k,r,data)=>{if(k==='household')throw Error('offline');f.records[k]={data,revision:r+1};return r+1};
  f.store.queue('household',{...household(),dinner:5});f.store.queue('wellness',{...privateDefaults(),bank:{'2026-11-29':true}});await f.store.flush();
  assert.equal(f.store.parts.household.dirty,true);assert.equal(f.store.parts.wellness.dirty,false);
  const restored=fixture({storage:f.storage});try{assert.equal(restored.store.parts.household.data.dinner,5);await restored.store.flush();assert.equal(restored.records.household.data.dinner,5);assert.equal(restored.store.hasPending(),false)}finally{restored.store.dispose()}
 }finally{f.store.dispose()}
});
test('a compare-and-swap conflict preserves edits until an explicit server reload',async()=>{
 const f=fixture();try{
  f.store.queue('household',{...household(),dinner:5});f.records.household={data:{...household(),dinner:3},revision:1};await f.store.flush();
  assert.equal(f.store.conflicts.household,true);assert.equal(f.store.parts.household.data.dinner,5);assert.equal(f.records.household.data.dinner,3);
  await f.store.pull();assert.equal(f.store.parts.household.data.dinner,5);
  await f.store.useServer();assert.equal(f.store.parts.household.data.dinner,3);assert.equal(f.store.hasPending(),false);
 }finally{f.store.dispose()}
});
test('edits during a request stay queued with the acknowledged revision',async()=>{
 let finish;const f=fixture({api:{write:async()=>new Promise(resolve=>{finish=resolve})}});try{
  f.store.queue('household',{...household(),dinner:3});const saving=f.store.flush();f.store.queue('household',{...household(),dinner:6});finish(1);await saving;
  assert.equal(f.store.parts.household.revision,1);assert.equal(f.store.parts.household.dirty,true);assert.equal(f.store.parts.household.data.dinner,6);
  f.api.write=async(k,r,data)=>{assert.equal(r,1);assert.equal(data.dinner,6);return 2};await f.store.flush();assert.equal(f.store.hasPending(),false);
 }finally{f.store.dispose()}
});
test('remote refresh updates clean data and refuses malformed revisions or private records',async()=>{
 const f=fixture();try{
  f.records.household={data:{...household(),dinner:7},revision:1};await f.store.pull();assert.equal(f.remote[0][0],'household');assert.equal(f.store.parts.household.data.dinner,7);
  f.records.household={data:{...household(),dinner:8},revision:2};f.records.wellness={data:{journal:'invalid'},revision:-1};
  await assert.rejects(f.store.useServer(),/Invalid server data/);assert.equal(f.store.parts.household.data.dinner,7);
 }finally{f.store.dispose()}
});
test('corrupt pending copies are backed up before replacement; failed backup preserves the original',()=>{
 const key='in-the-bank:user-a:home-a:pending',raw='{"synthetic":"truncated';
 const storage=new Map([[key,raw]]),f=fixture({storage});try{assert.equal(storage.get(f.store.recoveryKey),raw);assert.ok(f.store.errors.recovery);const restored=fixture({storage});assert.equal(restored.store.recoveryKey,f.store.recoveryKey);restored.store.dispose()}finally{f.store.dispose()}
 const blocked={getItem:()=>raw,setItem(){throw Error('quota')}};
 assert.throws(()=>fixture({storage:blocked}),/original has been kept/);assert.equal(blocked.getItem(key),raw);
});
test('stale pending edits conflict on restore; invalid server data never touches local records',()=>{
 const f=fixture();try{
  f.store.queue('household',{...household(),dinner:9});
  const g=fixture({storage:f.storage,initial:{household:household(),household_revision:1,wellness:privateDefaults(),wellness_revision:0}});try{assert.equal(g.store.conflicts.household,true);assert.equal(g.store.parts.household.data.dinner,9)}finally{g.store.dispose()}
  const before=f.storage.get(f.store.metaKey);
  assert.throws(()=>fixture({storage:f.storage,initial:{household:{journal:{}},household_revision:0}}),/invalid household/);assert.equal(f.storage.get(f.store.metaKey),before);
 }finally{f.store.dispose()}
});
test('household completion reaches another member without copying either member’s private progress',async()=>{
 const a=fixture(),b=fixture({userId:'user-b'});
 try{
  b.api.read=async kind=>kind==='household'?clone(a.records.household):clone(b.records.wellness);
  a.store.queue('household',togglePlanDay(a.store.parts.household.data,0));
  a.store.queue('wellness',{...privateDefaults(),bank:{[key(0)]:true},journal:{[key(0)]:{Notes:'Synthetic A only'}}});
  await a.store.flush();await b.store.pull();
  assert.equal(planProgress(b.store.parts.household.data.completed).index,1);
  assert.deepEqual(b.store.parts.wellness.data,privateDefaults());
  assert.ok(!JSON.stringify(a.records.household).includes('Synthetic A only'));
  // The next action can be made by the other household member.
  b.api.write=a.api.write;
  b.store.queue('household',togglePlanDay(b.store.parts.household.data,1));
  await b.store.flush();await a.store.pull();
  assert.equal(planProgress(a.store.parts.household.data.completed).index,2);
  assert.equal(a.store.parts.wellness.data.journal[key(0)].Notes,'Synthetic A only');
 }finally{a.store.dispose();b.store.dispose()}
});
test('offline completion and undo retain shared edits through conflicts and restore',async()=>{
 const f=fixture();try{
  f.api.write=async()=>{throw Error('offline')};
  f.store.queue('household',togglePlanDay(f.store.parts.household.data,0));
  await f.store.flush();
  assert.equal(planProgress(f.store.parts.household.data.completed).index,1);
  const g=fixture({storage:f.storage});try{
   assert.equal(planProgress(g.store.parts.household.data.completed).index,1);
   g.records.household={data:{...household(),dinner:5},revision:1};
   await g.store.flush();
   assert.equal(g.store.conflicts.household,true);
   assert.equal(g.store.parts.household.data.completed[key(0)],true);
   assert.equal(g.records.household.data.completed,undefined);
  }finally{g.store.dispose()}
 }finally{f.store.dispose()}
});
test('shopping status reaches another member through shared sync while check-ins stay private',async()=>{
 const a=fixture(),b=fixture({userId:'user-b'}),engine=createEngine(recipes,dinners);
 try{
  b.api.read=async kind=>kind==='household'?clone(a.records.household):clone(b.records.wellness);
  a.store.queue('household',engine.setShoppingStatus(a.store.parts.household.data,0,'ordered'));
  a.store.queue('wellness',{...privateDefaults(),journal:{[key(0)]:{Energy:'4',Notes:'Synthetic private context'}}});
  await a.store.flush();await b.store.pull();
  assert.equal(engine.shoppingStatus(b.store.parts.household.data,0).status,'ordered');
  assert.deepEqual(b.store.parts.wellness.data,privateDefaults());
  b.api.write=a.api.write;
  b.store.queue('household',engine.setShoppingStatus(b.store.parts.household.data,0,'done'));
  await b.store.flush();await a.store.pull();
  assert.equal(engine.shoppingStatus(a.store.parts.household.data,0).status,'done');
  assert.equal(a.store.parts.wellness.data.journal[key(0)].Energy,'4');
 }finally{a.store.dispose();b.store.dispose()}
});
test('dinner moves sync atomically and survive offline restore and revision conflicts without private writes',async()=>{
 const a=fixture(),b=fixture({userId:'user-b'}),engine=createEngine(recipes,dinners);
 try{
  a.store.queue('household',engine.moveDinner(a.store.parts.household.data,1,9));
  const pending=clone(a.store.parts.household.data);
  a.api.write=async()=>{throw Error('offline')};await a.store.flush();
  const restored=fixture({storage:a.storage});try{
   assert.deepEqual(restored.store.parts.household.data,pending);
   await restored.store.flush();
   assert.equal(restored.writes.length,1);
   assert.equal(restored.writes[0].kind,'household');
   b.api.read=async kind=>kind==='household'?clone(restored.records.household):clone(b.records.wellness);
   await b.store.pull();
   assert.equal(engine.meal(b.store.parts.household.data,1,'dinner'),'d2');
   assert.equal(engine.meal(b.store.parts.household.data,2,'lunch'),'backup');
   assert.equal(engine.meal(b.store.parts.household.data,9,'dinner'),'cakes');
   assert.equal(engine.meal(b.store.parts.household.data,10,'lunch'),'leftover');
   assert.deepEqual(b.store.parts.wellness.data,privateDefaults());
   b.store.queue('household',engine.moveDinner(b.store.parts.household.data,9,25));
   const local=clone(b.store.parts.household.data);
   b.api.write=restored.api.write;
   restored.records.household.revision++;
   await b.store.flush();
   assert.equal(b.store.conflicts.household,true);
   assert.deepEqual(b.store.parts.household.data,local);
   assert.deepEqual(restored.records.household.data,pending);
  }finally{restored.store.dispose()}
 }finally{a.store.dispose();b.store.dispose()}
});
