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

test('a clean tab polling after an offline tab closes preserves both drafts through restart and retry',async()=>{
 const a=fixture(), b=fixture({storage:a.storage});
 a.api.write=async()=>{throw Error('offline')};
 a.store.queue('household',{...household(),dinner:5});
 a.store.queue('wellness',{...privateDefaults(),journal:{'2026-11-29':{Notes:'synthetic'}}});
 await a.store.flush(); a.store.dispose();
 const before=new Map(a.storage);
 await b.store.flush(); await b.store.pull(); b.store.dispose();
 assert.deepEqual(new Map(a.storage),before);
 const c=fixture({storage:a.storage});
 try {
  assert.equal(c.store.parts.household.data.dinner,5);
  assert.equal(c.store.parts.wellness.data.journal['2026-11-29'].Notes,'synthetic');
  await c.store.flush();
  assert.equal(c.records.household.data.dinner,5);
  assert.equal(c.records.wellness.data.journal['2026-11-29'].Notes,'synthetic');
  assert.equal(c.store.hasPending(),false);
  assert.equal([...c.storage.keys()].filter(k=>k.includes(':draft:')).length,0);
 } finally {c.store.dispose()}
});

test('parallel tabs edit separate streams, including a late acknowledgement and a stale cache writer',async()=>{
 let finish;
 const a=fixture({api:{write:()=>new Promise(resolve=>{finish=resolve})}}),b=fixture({storage:a.storage});
 const stale=a.storage.get(a.store.metaKey);
 a.store.queue('household',{...household(),dinner:5});
 const saving=a.store.flush();
 b.store.queue('wellness',{...privateDefaults(),bank:{'2026-11-29':true}});
 finish(1);await saving;
 assert.equal(JSON.parse(a.storage.get(a.store.metaKey)).wellness.dirty,true);
 // Model an old cached build that still unconditionally writes its clean mirror.
 a.storage.set(a.store.metaKey,stale);
 a.store.dispose();b.store.dispose();
 const c=fixture({storage:a.storage,initial:{household:{...household(),dinner:5},household_revision:1,wellness:privateDefaults(),wellness_revision:0}});
 try {
  assert.equal(c.store.parts.household.dirty,false);
  assert.equal(c.store.parts.wellness.dirty,true);
  assert.equal(c.store.parts.wellness.data.bank['2026-11-29'],true);
  await c.store.flush();
  assert.deepEqual(c.writes.map(w=>w.kind),['wellness']);
 } finally {c.store.dispose()}
});

test('divergent drafts from two tabs remain exportable and require explicit resolution',async()=>{
 const a=fixture(),b=fixture({storage:a.storage});
 a.store.queue('household',{...household(),dinner:5});
 b.store.queue('household',{...household(),dinner:7});
 await a.store.flush();await b.store.flush();
 a.store.dispose();b.store.dispose();
 assert.equal(a.writes.length+b.writes.length,0);
 const c=fixture({storage:a.storage});
 try{
  assert.equal(c.store.conflicts.household,true);
  const backup=JSON.parse(c.store.recoveryCopy());
  assert.deepEqual(backup.household.map(p=>p.data.dinner).sort(),[5,7]);
  await c.store.flush();assert.equal(c.writes.length,0);
  await c.store.useServer();
  assert.equal(c.store.hasPending(),false);
  const restored=fixture({storage:c.storage});
  assert.equal(restored.store.hasPending(),false);
  restored.store.dispose();
 }finally{c.store.dispose()}
});

test('server resolution cannot discard a draft made in another tab during the refresh',async()=>{
 const a=fixture(),b=fixture({storage:a.storage});
 try{
  const read=a.api.read;
  a.api.read=async k=>{
   if(k==='wellness')b.store.queue('household',{...household(),dinner:6});
   return read(k);
  };
  await assert.rejects(a.store.useServer(),/New edits/);
  const c=fixture({storage:a.storage});
  assert.equal(c.store.parts.household.data.dinner,6);
  c.store.dispose();
 }finally{a.store.dispose();b.store.dispose()}
});

// Deployed clients update the shared :pending snapshot without a draft key.
// Simulate a tab already open when the other tab accepts a shell update.
function legacyEdit(f,kind,data){
 const pending=JSON.parse(f.storage.getItem(f.store.metaKey));
 pending[kind]={data,revision:0,dirty:true};
 f.storage.setItem(f.store.keys[kind],JSON.stringify(data));
 f.storage.setItem(f.store.metaKey,JSON.stringify(pending));
}
const oldGroceries={...household(),manual:{0:['Synthetic grocery']}};
const portions={...household(),dinner:5};
const note=day=>({...privateDefaults(),journal:{[key(day)]:{Notes:'Synthetic day '+day}}});

for(const [kind,older,newer] of [['household',oldGroceries,portions],['wellness',note(0),note(1)]]){
 for(const first of ['legacy','candidate']){
  test(kind+': protect both edits before retry and after restart when '+first+' writes first',async()=>{
   const f=fixture();
   try{
    if(first==='legacy')legacyEdit(f,kind,older);
    f.store.queue(kind,newer);
    if(first==='candidate')legacyEdit(f,kind,older);
    await f.store.flush();
    assert.equal(f.writes.length,0);
    assert.equal(f.store.conflicts[kind],true);
    // An idle older tab can still rewrite its own two-part snapshot.
    const drafts=JSON.parse(f.store.recoveryCopy())[kind];
    assert.equal(drafts.length,2);
    for(const change of [older,newer])assert.ok(drafts.some(p=>JSON.stringify(p.data)===JSON.stringify(change)));
    const mirror=JSON.parse(f.storage.get(f.store.metaKey));
    mirror[kind]={data:f.records[kind].data,revision:0,dirty:false};
    f.storage.set(f.store.metaKey,JSON.stringify(mirror));
    const g=fixture({storage:f.storage});
    try{
     await g.store.flush();assert.equal(g.writes.length,0);
     assert.deepEqual(JSON.parse(g.store.recoveryCopy())[kind],drafts);
     await g.store.useServer();assert.equal(g.store.hasPending(),false);
    }finally{g.store.dispose()}
   }finally{f.store.dispose()}
  });
 }
}
test('a legacy change written during confirmation is never discarded by loading the server',async()=>{
 const f=fixture();
 try{
  f.store.queue('household',portions);
  const read=f.api.read;
  f.api.read=async k=>{if(k==='wellness')legacyEdit(f,'wellness',note(0));return read(k)};
  await assert.rejects(f.store.useServer(),/New edits/);
  assert.deepEqual(JSON.parse(f.storage.get(f.store.metaKey)).wellness.data,note(0));
  await assert.rejects(f.store.useServer(),/Other tabs/);
 }finally{f.store.dispose()}
});
test('a late legacy write prevents a clean refresh from replacing pending data',async()=>{
 const f=fixture();
 try{
  legacyEdit(f,'household',oldGroceries);
  assert.ok(f.store.hasPending());
  f.records.household={revision:1,data:portions};
  await f.store.pull();
  assert.deepEqual(JSON.parse(f.storage.get(f.store.metaKey)).household.data,oldGroceries);
  assert.equal(f.remote.length,0);
  f.store.queue('wellness',note(0));await f.store.flush();
  assert.deepEqual(f.writes.map(w=>w.kind),['wellness']);
 }finally{f.store.dispose()}
});
test('failed storage cannot replace an older tab’s only copy, both changes are exportable',async()=>{
 const f=fixture();
 try{
  legacyEdit(f,'household',oldGroceries);
  const before=new Map(f.storage);
  f.storage.setItem=(k,v)=>{if(k.includes(':draft:'))throw Error('quota');f.storage.set(k,v)};
  f.store.queue('household',portions);
  await f.store.flush();
  assert.equal(f.writes.length,0);
  assert.deepEqual(new Map(f.storage),before);
  assert.match(f.store.errors.local,/Keep this page open/);
  const copies=JSON.parse(f.store.recoveryCopy()).household;
  assert.equal(copies.length,2);
  assert.ok(copies.some(p=>p.data.manual[0]));
  assert.ok(copies.some(p=>p.data.dinner===5));
 }finally{f.store.dispose()}
});
for(const [kind,payload] of [['household',oldGroceries],['wellness',note(0)]]){
 test(kind+': confirm a lost acknowledgement by reading the exact next revision',async()=>{
  const f=fixture();
  try{
   const write=f.api.write;
   f.api.write=async(...args)=>{await write(...args);throw Error('response lost')};
   f.store.queue(kind,payload);await f.store.flush();
   assert.equal(f.store.hasPending(),true);
   f.records[kind].data=Object.fromEntries(Object.entries(payload).reverse());
   f.api.write=write;await f.store.flush();
   assert.equal(f.store.hasPending(),false);
   assert.equal(f.store.parts[kind].revision,1);
   assert.equal(f.records[kind].revision,1);
   assert.equal(f.store.conflicts[kind],undefined);
   assert.equal(f.store.errors[kind],undefined);
  }finally{f.store.dispose()}
 });
}
test('reconciliation rejects different list order, skipped revisions and unavailable reads',async()=>{
 const local={...household(),manual:{0:['One','Two']}};
 for(const reason of ['reordered','later','invalid','denied']){
  const f=fixture();
  try{
   f.store.queue('household',local);
   f.records.household={revision:reason==='later'?2:1,data:clone(local)};
   if(reason==='reordered')f.records.household.data.manual[0].reverse();
   if(reason==='invalid')f.records.household.data.extra=true;
   if(reason==='denied')f.api.read=async()=>{throw Error('access denied')};
   await f.store.flush();
   assert.ok(f.store.hasPending(),reason);
   assert.deepEqual(f.store.drafts('household')[0][1].data,local);
   if(['reordered','later'].includes(reason))assert.equal(f.store.conflicts.household,true);
   else assert.ok(f.store.errors.household);
  }finally{f.store.dispose()}
 }
});
test('an edit made during receipt verification remains queued at the new revision',async()=>{
 const f=fixture();
 try{
  f.store.queue('household',oldGroceries);
  f.records.household={revision:1,data:oldGroceries};
  const read=f.api.read;
  f.api.read=k=>{f.store.queue('household',portions);return read(k)};
  await f.store.flush();
  assert.equal(f.store.hasPending(),true);
  assert.equal(f.store.parts.household.revision,1);
  assert.deepEqual(f.store.parts.household.data,portions);
  await f.store.flush();
  assert.equal(f.records.household.revision,2);
  assert.deepEqual(f.records.household.data,portions);
 }finally{f.store.dispose()}
});

test('an older tab writing during an upload survives the acknowledgement and a stale poll',async()=>{
 const f=fixture();
 try{
  const write=f.api.write;
  f.api.write=(...args)=>{legacyEdit(f,'household',oldGroceries);return write(...args)};
  f.store.queue('household',portions);await f.store.flush();
  assert.equal(f.records.household.data.dinner,5);
  assert.equal(f.store.conflicts.household,true);
  const raw=JSON.parse(f.storage.get(f.store.metaKey));
  raw.household={data:household(),dirty:false,revision:0};
  f.storage.set(f.store.metaKey,JSON.stringify(raw));
  const g=fixture({storage:f.storage,initial:{household:portions,household_revision:1,wellness:privateDefaults(),wellness_revision:0}});
  try{
   assert.deepEqual(g.store.parts.household.data,oldGroceries);
   assert.equal(g.store.conflicts.household,true);
   await g.store.flush();assert.equal(g.writes.length,0);
  }finally{g.store.dispose()}
 }finally{f.store.dispose()}
});
test('an identical unkeyed copy is retried just once without creating a conflict',async()=>{
 const f=fixture();
 try{
  legacyEdit(f,'household',portions);
  f.store.queue('household',portions);await f.store.flush();
  assert.equal(f.writes.length,1);
  assert.equal(f.store.hasPending(),false);
  assert.equal(f.store.multiple,false);
 }finally{f.store.dispose()}
});

test('a dirty legacy tab and a new draft survive a mixed-version restart',()=>{
 const a=fixture();
 const older=JSON.parse(a.storage.get(a.store.metaKey));
 a.store.queue('household',{...household(),dinner:5});
 a.store.dispose();
 older.household.dirty=true;older.household.data.dinner=4;
 a.storage.set(a.store.metaKey,JSON.stringify(older));
 const b=fixture({storage:a.storage});
 try{
  assert.equal(b.store.conflicts.household,true);
  assert.deepEqual(JSON.parse(b.store.recoveryCopy()).household.map(p=>p.data.dinner).sort(),[4,5]);
 }finally{b.store.dispose()}
});

test('an unreadable draft is backed up before its valid mirror is recovered',()=>{
 const a=fixture();
 a.store.queue('household',{...household(),dinner:6});a.store.dispose();
 const key=[...a.storage.keys()].find(k=>k.includes(':draft:household:'));
 a.storage.set(key,'truncated');
 const b=fixture({storage:a.storage});
 try{
  assert.match(b.store.recoveryCopy(),/truncated/);
  assert.equal(b.store.parts.household.data.dinner,6);
  assert.equal(b.store.parts.household.dirty,true);
 }finally{b.store.dispose()}
});

test('a failed draft write keeps the newer pending copy and the prior draft recoverable',async()=>{
 let status='';
 const a=fixture({onStatus:message=>{status=message}});
 const write=a.storage.setItem;
 a.store.queue('household',{...household(),dinner:4});
 a.storage.setItem=(key,value)=>{
  if(key.includes(':draft:'))throw Error('quota');
  write(key,value);
 };
 a.store.queue('household',{...household(),dinner:5});
 a.store.dispose();
 assert.match(status,/Could not save/);
 assert.equal(JSON.parse(a.storage.get(a.store.metaKey)).household.data.dinner,5);
 // Even with quota still exhausted a restart must preserve the only copy of 5.
 const b=fixture({storage:a.storage});
 try{
  assert.equal(b.store.parts.household.data.dinner,5);
  assert.equal(b.store.conflicts.household,true);
  assert.deepEqual(JSON.parse(b.store.recoveryCopy()).household.map(p=>p.data.dinner).sort(),[4,5]);
  await b.store.flush();
  assert.equal(b.writes.length,0);
 }finally{b.store.dispose()}
 a.storage.setItem=write;
 const c=fixture({storage:a.storage});
 try{
  assert.deepEqual(JSON.parse(c.store.recoveryCopy()).household.map(p=>p.data.dinner).sort(),[4,5]);
  assert.doesNotMatch(status,/Changes saved on this device/);
 }finally{c.store.dispose()}
});

test('a failed mirror update still restores the newer durable draft and retries it once',async()=>{
 const a=fixture();
 const write=a.storage.setItem;
 a.store.queue('household',{...household(),dinner:4});
 a.storage.setItem=(key,value)=>{
  if(key===a.store.metaKey)throw Error('quota');
  write(key,value);
 };
 a.store.queue('household',{...household(),dinner:5});
 a.store.dispose();
 a.storage.setItem=write;
 const b=fixture({storage:a.storage});
 try{
  assert.equal(b.store.parts.household.data.dinner,5);
  await b.store.flush();
  assert.deepEqual(b.writes.map(w=>w.data.dinner),[5]);
  assert.equal(b.store.hasPending(),false);
 }finally{b.store.dispose()}
});

test('when all writes fail, warn the user and keep the previous durable edit intact',async()=>{
 let status='';
 const a=fixture({onStatus:message=>{status=message},api:{write:async()=>{throw Error('offline')}}});
 try{
  a.store.queue('household',{...household(),dinner:4});
  const before=new Map(a.storage);
  a.storage.setItem=()=>{throw Error('quota')};
  a.store.queue('household',{...household(),dinner:5});
  await a.store.flush();
  assert.match(status,/Keep this page open and export a backup/);
  assert.doesNotMatch(status,/Changes saved on this device|Your device copy is kept/);
  assert.equal(a.store.parts.household.data.dinner,5);
  assert.deepEqual(new Map(a.storage),before);
 }finally{a.store.dispose()}
});

const {Session,transport}=require('../program-client.js');
const {fixture:programFixture,model,identity,home,userId}=require('./support/program-fixture.cjs');
function scenario(){
 const f=programFixture(),storage=new Map(),writes=[];
 storage.getItem=k=>storage.get(k)??null;
 storage.setItem=(k,v)=>storage.set(k,v);
 storage.removeItem=k=>storage.delete(k);
 const receipts=new Map();
 const api={bootstrap:async()=>clone(f.state.data),load:async()=>clone(f.state),backup:async()=>clone(f.file),
  async write(op){
   writes.push(clone(op));
   if(receipts.has(op.requestId))return receipts.get(op.requestId);
   const key=op.kind+'_revision';
   if(f.state.data[key]!==op.revision)throw Object.assign(Error('Stale revision'),{code:'40001'});
   if(op.command.action==='edit')f.state.run.weeks[1]=clone(op.command.weeks[0]);
   if(op.command.action==='private-save')f.state.personal=[clone(op.command.week)];
   const ack=++f.state.data[key];receipts.set(op.requestId,ack);return ack;
  }};
 const open=async(offline=false,options={})=>{
  const session=new Session({identity,model,storage,api,...options});
  await session.start(null,offline);return session;
 };
 return {f,writes,storage,api,open};
}
for(const version of [1,2,3])test('upgraded program preserves unsent v'+version+' and private drafts without replay or downgrade',async()=>{
 const {storage,open,writes}=scenario();
 const old=fixture({storage,userId,householdId:home});
 const value={...household(),version,dinner:7};
 if(version>=2)value.completed={};
 if(version>=3)value.shopping={};
 old.store.queue('household',value);
 old.store.queue('wellness',{...privateDefaults(),journal:{'2026-11-29':{Notes:'Previous private entry'}}});
 old.store.dispose();
 const before=new Map(storage);
 const session=await open();
 await session.sync();
 assert.match(session.conflicts.household,/legacy/);
 assert.match(session.conflicts.wellness,/legacy/);
 for(const [key,raw] of before)assert.equal(storage.get(key),raw);
 assert.match(JSON.stringify(session.recovery()),/Previous private entry/);
 assert.equal(writes.length,0);
 const copy=session.recovery();
 await assert.rejects(session.resolve(false,copy));
 storage.set(old.store.metaKey,storage.get(old.store.metaKey)+' ');
 await assert.rejects(session.resolve(true,copy),/New edits/);
 await session.resolve(true,session.recovery());
 assert.equal(session.hasPending(),false);
});
test('a program retries the same request after a lost response and saves personal work independently',async()=>{
 const {open,f,writes,api}=scenario(),s=await open();
 const first=s.queue('household',f.shared);
 s.queue('wellness',f.personal);
 const write=api.write;
 api.write=async op=>{const n=await write(op);if(op.requestId===first)throw Error('Failed to fetch');return n};
 await s.sync();
 assert.equal(s.pending.household.length,1);
 assert.equal(s.pending.wellness.length,0);
 assert.equal(f.state.personal[0].journal[f.shared.runId+'/day/extra0'].Notes,'Only me');
 assert.doesNotMatch(JSON.stringify(writes[0]),/Only me/);
 api.write=write;
 const reopened=await open(true);
 await reopened.sync();
 assert.deepEqual(writes[2],writes[0]);
 assert.equal(f.state.data.household_revision,4);
 assert.equal(reopened.hasPending(),false);
});
test('an archived program never receives an offline edit meant for its predecessor',async()=>{
 const {open,f,writes}=scenario(),s=await open();
 s.queue('household',f.shared);s.queue('wellness',f.personal);
 const b=await open(true);
 assert.deepEqual(b.view.run.weeks.at(-1).manual,['Edited']);
 f.state=programFixture('replacement').state;
 f.state.data.household_revision++;
 await b.sync();
 assert.match(b.conflicts.household,/second/);
 assert.match(b.conflicts.wellness,/second/);
 assert.equal(writes.length,0);
 assert.equal(b.view.run.runId,f.state.run.runId);
 assert.equal(b.recovery().records.length,2);
});
test('a second device wins the revision race without erasing local work',async()=>{
 const {open,f,writes}=scenario(),s=await open();
 s.queue('household',f.shared);
 f.state.data.household_revision++;
 f.state.run.weeks.at(-1).manual=['Partner'];
 await s.sync();
 assert.match(s.errors.household,/conflicts/);
 assert.equal(writes[0].revision,3);
 assert.equal(f.state.run.weeks.at(-1).manual[0],'Partner');
 assert.match(JSON.stringify(s.recovery()),/Edited/);
 await s.resolve(true,s.recovery());
 assert.equal(s.view.run.weeks.at(-1).manual[0],'Partner');
});
test('versioned household backup round-trips 33 days plus history with explicit confirmation only',async()=>{
 const {open,writes,api,f}=scenario(),s=await open();
 const file=JSON.parse(JSON.stringify(await s.backup()));
 assert.equal(file.runs[1].weeks.flatMap(w=>w.days).length,33);
 assert.equal(file.runs[0].archive.activeRunId,'legacy/'+home);
 assert.doesNotMatch(JSON.stringify(file),/"(wellness|bank|journal|experiments|user_id)":/);
 for(const change of [
  x=>x.journal={},x=>x.runs[1].weeks[3].bank={},x=>x.runs[1].weeks[3].manual=false,
  x=>x.runs[0].archive=null,x=>x.runs[1].weeks.pop(),x=>x.runs[1].weeks.push(x.runs[1].weeks[0]),
  x=>x.householdId='other',x=>x.runs[1].meta.private={},x=>x.runs[1].recipes.push({content:{},revision:2}),
  x=>x.runs[1].weeks[0].days[0].journal={},x=>x.runs[0].runId=x.runs[1].runId,x=>x.version=2]){
  const invalid=clone(file);change(invalid);
  await assert.rejects(s.restore(invalid,()=>true));
 }
 assert.equal(await s.restore(file,()=>false),false);assert.equal(writes.length,0);
 const applied=await s.restore(file,(summary,before)=>{
  assert.equal(summary.weeks,9);assert.equal(summary.days,59);
  assert.deepEqual(before,file);return true;
 });
 assert.equal(applied,true);assert.equal(writes.length,1);
 assert.deepEqual(writes[0].command,{action:'restore',backup:file});
 assert.deepEqual(f.state.personal,[]);
});
test('wrong account, revoked access, expired session and malformed cached windows fail closed',async()=>{
 const {open,storage,api,f}=scenario(),s=await open();
 const authorized=()=>false;
 await assert.rejects(open(true,{identity:{...identity,userId:'other'}}));
 await assert.rejects(open(true,{authorized}),/expired/);
 const key=s.cacheKey(f.state.data),old=storage.get(key);
 storage.set(key,old.replace('"manual":[]','"manual":false'));
 await assert.rejects(open(true));
 storage.set(key,old);
 s.queue('household',f.shared);
 api.bootstrap=async()=>{throw Object.assign(Error('Denied'),{code:'42501'})};
 await s.sync();
 assert.equal(s.closed,true);assert.equal(storage.has(s.identityKey),false);
 assert.equal(s.hasPending(),true);
 assert.throws(()=>s.queue('household',f.shared),/expired/);
});
test('program quota errors and invalid remote records keep the last valid window',async()=>{
 const {open,storage,f}=scenario(),s=await open();
 const before=new Map(storage);
 f.state.run.weeks[0].manual=false;
 f.state.data.household_revision++;
 await s.sync();
 assert.deepEqual(new Map(storage),before);
 assert.ok(s.errors.network);
 storage.setItem=()=>{throw Error('quota')};
 assert.throws(()=>s.queue('household',f.shared),/export/);
 assert.deepEqual(s.recovery().unsaved.command,f.shared);
 assert.deepEqual(new Map(storage),before);
});
test('same-revision offline drafts in two tabs are never automatically merged',async()=>{
 const {open,storage,f,writes}=scenario(),a=await open(),b=await open();
 a.queue('household',f.shared);
 assert.throws(()=>b.queue('household',f.shared),/New edits/);
 const prior=a.pending.household[0],copy={...prior,requestId:crypto.randomUUID()};
 storage.set(a.key(copy),JSON.stringify(copy));
 await a.sync();
 assert.equal(writes.length,0);assert.match(a.conflicts.household,/Competing/);
 assert.equal(a.recovery().records.length,2);
});

test('a private-only upgrade still reads and saves the original shared plan without inferring private links',async()=>{
 const {f,open}=scenario();
 f.state.run=null;f.state.position=null;f.state.data.household=household();
 const s=await open(),legacy=model.current(s.view);
 assert.equal(legacy.engine.totalDays,26);
 assert.equal(legacy.engine.meal(0,'dinner'),'d0');
 s.queue('household',legacy.complete(0));
 const cached=await open(true);
 assert.equal(model.current(cached.view).engine.planProgress().index,1);
 assert.equal(cached.pending.household[0].command.snapshot.version,2);
 assert.equal(cached.pending.wellness.length,0);
 const upgrade=programFixture('next');
 f.state=upgrade.state;f.state.data.household_revision++;
 await cached.sync();
 assert.match(cached.conflicts.household,/original/);
 assert.equal(cached.view.run.runId,upgrade.shared.runId);
});
test('a shared-only upgrade keeps private history separate and does not assign legacy dates',async()=>{
 const {f,open}=scenario();
 f.state.data.wellness={...privateDefaults(),bank:{'2026-11-29':true}};
 const s=await open();
 assert.equal(model.current(s.view).position,4);
 assert.throws(()=>s.queue('wellness',f.personal));
 s.queue('household',f.shared);await s.sync();
 assert.deepEqual(s.view.data.wellness,f.state.data.wellness);
 assert.equal(s.view.personal.length,0);assert.equal(s.hasPending(),false);
});
test('projection never normalizes malformed shared collections into a valid backup',()=>{
 const seed={recipes,dinners},models=require('../programs.js').createPrograms(seed);
 const {project}=require('../program-storage.js').createStorage(seed);
 for(const [key,value] of Object.entries({manual:false,prep:0,purchased:'',shopping:false})){
  const p=clone(models.adaptHousehold(home,household()));
  p.run[key][p.run.weeks[0].id]=value;
  assert.throws(()=>project(p),/Invalid program week/);
 }
});

test('database object key ordering does not change week identity, but replacing or reordering days does',async()=>{
 const {f,open}=scenario();
 const weeks=f.state.run.weeks;
 for(const w of weeks)w.days=w.days.map(d=>Object.fromEntries(Object.entries(d).reverse()));
 const s=await open();
 for(const change of [w=>w.days.reverse(),w=>w.days[0].dinner='cakes']){
  const bad=clone(f.shared);change(bad.weeks[0]);
  assert.throws(()=>s.queue('household',bad));
 }
 s.queue('household',f.shared);
 await s.sync();assert.equal(s.hasPending(),false);
});
test('a changed revision during backup starts a fresh read and malformed remote history cannot replace the cache',async()=>{
 const {file,state}=programFixture(),seen=[];
 let read=0;
 const client={rpc:async()=>({data:{...state.data,household_revision:3+read++}}),from(name){
  let run;
  const query={select(){return this},order(){return this},eq(k,v){if(k==='run_id')run=v;return this},
   single(){return {data:{revision:4}}},
   range(first){
    seen.push([name,run,first]);
    const rows=name==='itb_program_runs'?file.runs.map(r=>({run_id:r.runId,meta:r.meta,revision:r.revision,
     week_count:r.weekCount,archived_household:r.archive})):name==='itb_program_weeks'?
     file.runs.find(r=>r.runId===run).weeks.map((data,position)=>({position,data})):[];
    return {data:rows.slice(first,first+2)};
   }};
  return query;
 }};
 const api=transport(client,identity,model);
 assert.deepEqual(await api.backup(),{...file,revision:4});
 assert.equal(read,2);
 assert.ok(seen.some(([name,,first])=>name==='itb_program_weeks'&&first===4));
 file.runs[0].weeks[0].private={};
 await assert.rejects(api.backup(),/Invalid archived week/);
});

const {planner}=require('../program-app.js');
function indexedProgram(){
 const {file,state,personal}=programFixture();
 const run=file.runs[1];
 state.outline=run.weeks.map(({id,days,meals,variations,completed})=>clone({id,days,meals,variations,completed}));
 state.original={};state.bank={};
 return {state,run,personal};
}
test('program overview uses real boundaries while unloaded weeks cannot be overwritten',()=>{
 const {state,run}=indexedProgram();
 model.validateWindow(state,identity);
 const p=planner(state,{recipes,dinners});
 assert.deepEqual(p.engine.planProgress(),{index:26,complete:false,completed:26});
 assert.equal(p.engine.whichWeek(26),4);
 assert.equal(p.engine.servings(25,'dinner'),3);
 assert.equal(p.engine.meal(26,'lunch'),'leftover');
 assert.equal(p.loaded(0),false);
 assert.deepEqual(p.commands(p.state,p.priv),[]);
 const moved=p.engine.moveDinner(0,26).run;
 assert.throws(()=>p.commands({...p.state,meals:moved.meals,variations:moved.variations},p.priv),/Open that week/);
 state.run.weeks.unshift(run.weeks[0]);
 const ready=planner(state,{recipes,dinners});
 const edits=ready.commands({...ready.state,meals:moved.meals,variations:moved.variations},ready.priv);
 assert.equal(edits.length,1);
 assert.deepEqual(edits[0][1].weeks.map(w=>w.id),[run.weeks[0].id,run.weeks[4].id]);
 model.checkCommand({kind:'household',command:edits[0][1]},state);
 assert.deepEqual(edits[0][1].weeks[1].manual,['Synthetic item']);
});
test('navigation cache rejects mismatched menu, private bank and incomplete details before use',()=>{
 for(const change of [
  s=>s.outline.pop(),s=>s.outline[0].extra=true,s=>s.outline[0].days[0].dinner='unknown',
  s=>s.outline[0].id=s.outline[1].id,s=>s.outline[4].days.reverse(),
  s=>s.run.weeks.shift(),s=>s.bank.other=true,s=>s.original.unknown=true,
  s=>s.bank[s.run.runId+'/day/extra0']=true
 ]){
  const {state}=indexedProgram();change(state);assert.throws(()=>model.validateWindow(state,identity));
 }
});
test('Day 27 shared completion and private check-in use independent commands and never rewrite history',()=>{
 const {state,personal}=indexedProgram();
 const {week}=personal;
 state.personal.push(week);state.bank=clone(week.bank);
 model.validateWindow(state,identity);
 const p=planner(state,{recipes,dinners});
 const id=p.engine.dayId(26);
 p.state.completed=p.engine.togglePlanDay(26).run.completed;
 p.priv.journal[id].Energy='4';
 const changes=p.commands(p.state,p.priv);
 assert.deepEqual(changes.map(([kind,c])=>[kind,c.action]),[['household','edit'],['wellness','private-save']]);
 assert.equal(changes[0][1].weeks.length,1);
 assert.doesNotMatch(JSON.stringify(changes[0]),/Only me|Energy|journal|bank"/);
 assert.deepEqual(changes[1][1].week.journal[id],{Notes:'Only me',Energy:'4'});
 for(const [kind,command] of changes)model.checkCommand({kind,command},state);
});
test('settings, prep and shopping keep run IDs and validated payloads across offline restart',async()=>{
 const {state}=indexedProgram(),{open,f}=scenario();
 f.state=state;
 const session=await open();
 const p=planner(session.view,{recipes,dinners});
 p.state.dinner=3;
 p.state.prep[4].veg=true;
 p.state.shopping[4]=p.engine.setShoppingStatus(4,'done').run.shopping[p.engine.weekId(4)];
 const changes=p.commands(p.state,p.priv);
 for(const [kind,command] of changes)session.queue(kind,command);
 const reopened=await open(true),next=planner(reopened.view,{recipes,dinners});
 assert.equal(next.state.dinner,3);assert.equal(next.state.prep[4].veg,true);
 assert.equal(next.engine.shoppingStatus(4).changed,true);
 assert.deepEqual(reopened.requested(),[p.engine.weekId(4)]);
 for(const change of [s=>s.dinner=0,s=>s.bank={},s=>s.activeRunId='run/'+home+'/other']){
  const invalid=clone(changes.find(([,c])=>c.action==='settings')[1]);change(invalid.household);
  assert.throws(()=>reopened.queue('household',invalid));
 }
});

test('an idle tab fetches a pending distant week even when neither server revision advanced',async()=>{
 const {api,open,f,writes}=scenario();
 const {state,run}=indexedProgram();
 f.state=state;
 api.load=async(_,ids=[])=>{
  const fresh=clone(state);
  if(ids.includes(run.weeks[0].id))fresh.run.weeks.unshift(clone(run.weeks[0]));
  return fresh;
 };
 api.write=async op=>{writes.push(op);throw Error('NetworkError')};
 const editor=await open(),idle=await open();
 const first=run.weeks[0];
 await editor.include(first.id);
 const op=editor.queue('household',{action:'edit',runId:run.runId,weeks:[{...first,manual:['Distant edit']}]});
 await idle.sync();
 assert.deepEqual(idle.conflicts,{});
 assert.equal(writes[0].requestId,op);
 assert.deepEqual(idle.view.run.weeks[0].manual,['Distant edit']);
 const cached=await open(true);
 assert.deepEqual(cached.view.run.weeks[0].manual,['Distant edit']);
 assert.equal(cached.pending.household[0].requestId,op);
});
test('a pending change from another tab during a distant move invalidates the picker read',async()=>{
 const {api,open,f}=scenario(),{state,run}=indexedProgram();
 f.state=state;
 const a=await open(),b=await open();
 api.load=async()=>{
  b.queue('household',f.shared);
  const next=clone(state);next.run.weeks.unshift(clone(run.weeks[0]));return next;
 };
 await assert.rejects(a.include(run.weeks[0].id),/plan changed/);
 assert.equal(a.view.run.weeks.length,2);
 assert.equal(a.recovery().records.length,1);
});

test('the current-week reader and all five views use global day IDs with noncontiguous detail rows',()=>{
 const {state,run}=indexedProgram();
 state.run.weeks.unshift(run.weeks[0]);
 model.validateWindow(state,identity);
 const current=model.current(state),p=planner(state,{recipes,dinners});
 assert.equal(current.engine.totalDays,33);
 assert.deepEqual(current.engine.planProgress(),p.engine.planProgress());
 assert.equal(current.week.id,run.weeks[4].id);
 assert.deepEqual(current.days,[26,27,28,29,30,31,32]);
 assert.equal(current.complete(26).weeks[0].completed[p.engine.dayId(26)],true);
 assert.equal(current.complete(0).weeks[0].completed[p.engine.dayId(0)],false);
 assert.throws(()=>current.complete(10),/Load the week/);
});
