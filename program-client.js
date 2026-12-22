/* Program reads and portable household backups. No implicit upgrades. */
(function(root){
 'use strict';
 const node=typeof module!=='undefined'&&module.exports;
 const Storage=node?require('./program-storage.js'):root.BankProgramStorage;
 const Programs=node?require('./programs.js'):root.BankPrograms;
 const Engine=node?require('./engine.js'):root.BankEngine;
 const fields=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
 const revision=n=>Number.isSafeInteger(n)&&n>=0;
 const positive=n=>revision(n)&&n>0;
 const check=(ok,message='Invalid program records. Keep your device copy and check for an app update.')=>{if(!ok)throw Error(message)};
 const clone=structuredClone;
 // JSONB can reorder object keys. Array order still carries meaning.
 function equal(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const names=Object.keys(a);
  return names.length===Object.keys(b).length&&names.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
 }
 const pinFields=['recipe_id','revision','content'];
 const runFields=['runId','revision','meta','archive','weekCount','recipes','weeks'];
 const backupFields=['format','version','householdId','revision','household','runs'];
 const scopeId=data=>data.household.version===4?data.household.activeRunId:'original/'+data.household_id;
 const scope=(home,rid)=>({household_id:home,run_id:rid});
 const wireSize=value=>new TextEncoder().encode(JSON.stringify(value).replace(/"(?:[^"\\]|\\.)*"|[,:]/g,m=>m.length===1?m+' ':m)).length;

 // Resolve in menu order. The full rows can be sparse and change when a
 // second tab edits a distant week. Their array indexes are never day IDs.
 function activePlan({data,run,outline},seed){
  const full=new Map(run.weeks.map(w=>[w.id,w]));
  const rows=outline.map(w=>full.get(w.id)||w);
  const program=Programs.createPrograms({...seed,reviewed:run.recipes})
   .fromArchive(data.household_id,data.household,run.meta,rows);
  return {program,engine:Engine.createProgramEngine(program),full,rows};
 }

 function createClient(seed){
  const codec=Storage.createStorage(seed);
  function header(data,home){
   check(data?.household_id===home&&['member','owner'].includes(data.role)&&revision(data.household_revision)&&revision(data.wellness_revision));
   check(codec.valid('household',data.household,{householdId:home})&&codec.valid('private',data.wellness));
   check(data.household.version===4||data.wellness.version===2,'This account uses the original plan. Reopen the app.');
  }
  function validateRun(r,home,active){
   const ctx={householdId:home,runId:r?.runId};
   check(fields(r,runFields)&&positive(r.revision)&&positive(r.weekCount)&&codec.valid('meta',r.meta,ctx));
   check(r.weekCount>=r.meta.templateWeeks&&Array.isArray(r.weeks)&&Array.isArray(r.recipes));
   check(r.runId===active?r.archive===null:r.archive?.version===4&&r.archive.activeRunId===r.runId&&codec.valid('household',r.archive,ctx));
   for(const p of r.recipes)check(fields(p,pinFields)&&wireSize(p.content)<=65536&&p.content.stepVersion<=100000);
  }
  // Validate all nested fields, references and identities before returning a
  // restore preview. A program template or personal export is never a backup.
  function preview(file,home){
   check(fields(file,backupFields)&&file.format==='in-the-bank.household'&&file.version===1&&
    file.householdId===home&&revision(file.revision)&&file.household?.version===4&&
    codec.valid('household',file.household,{householdId:home})&&Array.isArray(file.runs),
    'Choose a complete household backup for this household.');
   const seen=new Set(),active=file.household.activeRunId;
   let days=0,weeks=0;
   for(const run of file.runs){
    validateRun(run,home,active);
    check(!seen.has(run.runId)&&run.weeks.length===run.weekCount);
    seen.add(run.runId);
    const ids=scope(home,run.runId);
    codec.restoreArchive({...ids,meta:run.meta,revision:run.revision,week_count:run.weekCount,
     archived_household:run.archive??file.household},
     run.weeks.map((data,position)=>({...ids,data,position,revision:1})),
     run.recipes.map(p=>({...ids,...p})));
    weeks+=run.weekCount;
    for(const w of run.weeks)days+=w.days.length;
   }
   check(active===null||seen.has(active));
   return {runs:seen.size,weeks,days,active,revision:file.revision};
  }
  function validateWindow(state,identity){
   const {userId,householdId:home}=identity;
   const indexed=Object.hasOwn(state,'outline');
   check(fields(state,['userId','data','run','position','personal',...(indexed?['outline','bank','original']:[])])&&state.userId===userId);
   const {data,run,position,personal}=state;
   check(fields(data,['household_id','role','household','wellness','household_revision','wellness_revision']));
   header(data,home);
   const rid=data.household.activeRunId;
   if(!rid){check(!indexed&&run===null&&position===null&&Array.isArray(personal)&&personal.length===0);return}
   const ctx={householdId:home,runId:rid};
   validateRun(run,home,rid);
   check(run.runId===rid&&revision(position)&&position<run.weekCount);
   const start=Math.max(0,position-1);
   const model=Programs.createPrograms({...seed,reviewed:run.recipes});
   const details=new Map(run.weeks.map(w=>[w.id,w]));
   check(details.size===run.weeks.length&&run.weeks.every(w=>codec.valid('week',w,ctx)));
   // A 005 device may still have just the original three-week window.
   const menu=indexed?state.outline:run.weeks;
   check(Array.isArray(menu)&&menu.length===(indexed?run.weekCount:Math.min(run.weekCount,position+2)-start));
   const definitions=menu.map((w,i)=>{
    if(indexed){
     check(fields(w,['id','days','meals','variations','completed'])&&
      codec.valid('week',{...w,version:1,purchased:{},manual:[],prep:{},shopping:null},ctx));
     const full=details.get(w.id);
     if(i>=start&&i<=position+1)check(full);
     if(full)check(Object.keys(w).every(k=>equal(w[k],full[k])));
    }
    if(i===0&&(indexed||start===0))check(w.meals[rid+'/day/'+w.days[0].id]?.lunch!=='leftover');
    return {id:w.id.slice(rid.length+6),days:w.days};
   });
   model.validateWeeks(definitions);
   if(indexed){
    const ids=new Set(menu.map(w=>w.id));
    check(run.weeks.every(w=>ids.has(w.id)));
    const keys=new Set(menu.flatMap(w=>w.days.map(d=>rid+'/day/'+d.id)));
    const validBank=(map,allowed)=>map&&typeof map==='object'&&!Array.isArray(map)&&
     Object.entries(map).every(([k,v])=>allowed.has(k)&&typeof v==='boolean');
    check(validBank(state.bank,keys)&&validBank(state.original,new Set(Array.from({length:Engine.DAYS},(_,i)=>'legacy/'+home+'/day/d'+(i+1)))));
    if(data.wellness.version!==2)check(!Object.keys(state.bank).length&&!Object.keys(state.original).length);
    for(const w of run.weeks){
     const saved=personal.find(p=>p.id===w.id)?.bank||{};
     for(const d of w.days){
      const k=rid+'/day/'+d.id;
      check(saved[k]===state.bank[k]);
     }
    }
   }
   const seen=new Set();
   check(Array.isArray(personal)&&(data.wellness.version===2||!personal.length));
   for(const value of personal){
    const week=run.weeks.find(w=>w.id===value.id);
    check(!seen.has(value.id)&&codec.valid('personal',value,{...ctx,week}));
    seen.add(value.id);
   }
  }
  function checkCommand(op,state){
   const {run,data}=state,home=data.household_id;
   const ctx={householdId:home,runId:run?.runId};
   const c=op.command;
   if(c.action==='original'){
    check(op.kind==='household'&&data.household.version!==4&&fields(c,['action','snapshot'])&&
     c.snapshot?.version>=data.household.version&&c.snapshot.version<=3&&codec.valid('household',c.snapshot));
    return;
   }
   if(c.action==='restore'){
    check(fields(c,['action','backup'])&&op.kind==='household'&&data.household.version===4);
    const info=preview(c.backup,home);
    check(data.household.activeRunId===null||info.active===data.household.activeRunId,'The active program has changed. Keep the backup for review.');
    check(wireSize(c)<=8388608,'This backup exceeds the atomic restore limit. No data was changed.');
    return;
   }
   if(c.action==='settings'){
    check(op.kind==='household'&&run&&fields(c,['action','household'])&&
     c.household?.activeRunId===run.runId&&codec.valid('household',c.household,ctx));
    return;
   }
   check(run&&c.runId===run.runId);
   if(op.kind==='household'){
    check(c.action==='edit'&&fields(c,['action','runId','weeks'])&&Array.isArray(c.weeks)&&c.weeks.length>0);
    const seen=new Set();
    for(const w of c.weeks){
     const original=run.weeks.find(x=>x.id===w.id);
     check(original&&!seen.has(w.id)&&codec.valid('week',w,ctx)&&equal(original.days,w.days));
     if(state.outline?w.id===state.outline[0].id:w.id===run.weeks[0].id&&state.position<=1)check(w.meals[c.runId+'/day/'+w.days[0].id]?.lunch!=='leftover');
     seen.add(w.id);
    }
   }else{
    check(data.wellness.version===2&&c.action==='private-save'&&fields(c,['action','runId','week'])&&
     codec.valid('personal',c.week,{...ctx,week:run.weeks.find(x=>x.id===c.week.id)}));
   }
  }
  // Build a temporary calculation window. Include both neighbors so the
  // first and last lunch reservations use their real adjacent dinners.
  function current(state){
   const {data,run,position}=state;
   // Private state may have moved first. Keep the shared record on its
   // original contract and never infer private day links from date alone.
   if(data.household.version!==4){
    const program=Programs.createPrograms(seed).adaptHousehold(data.household_id,data.household);
    const engine=Engine.createProgramEngine(program);
    const index=engine.whichWeek(engine.planProgress().index);
    const week=codec.project(program).shared.weeks[index];
    return {week,days:engine.weekDays(index),engine,recipes:program.run.catalog.recipes,position:index,
     complete:i=>({action:'original',snapshot:Engine.togglePlanDay(data.household,i)})};
   }
   if(!run)return null;
   if(state.outline){
    const {program,engine,full}=activePlan(state,seed);
    const index=engine.whichWeek(engine.planProgress().index);
    const week=full.get(engine.weekId(index));
    function complete(i){
     const target=full.get(engine.weekId(engine.whichWeek(i)));
     check(target,'Load the week before editing it.');
     const completed=engine.togglePlanDay(i).run.completed;
     const updated={...target,completed:{...target.completed,[engine.dayId(i)]:completed[engine.dayId(i)]}};
     return {action:'edit',runId:run.runId,weeks:[updated]};
    }
    return {week,days:engine.weekDays(index),engine,recipes:program.run.catalog.recipes,complete,position:index};
   }
   const model=Programs.createPrograms({...seed,reviewed:run.recipes});
   const view=model.fromArchive(data.household_id,data.household,{...run.meta,templateWeeks:run.weeks.length},run.weeks,true);
   const engine=Engine.createProgramEngine(view);
   const index=position?1:0,week=run.weeks[index];
   function complete(i){
    const updated=clone(week),completed=engine.togglePlanDay(i).run.completed;
    updated.completed=Object.fromEntries(week.days.map(d=>run.runId+'/day/'+d.id)
     .filter(k=>Object.hasOwn(completed,k)).map(k=>[k,completed[k]]));
    return {action:'edit',runId:run.runId,weeks:[updated]};
   }
   return {week,days:engine.weekDays(index),engine,recipes:view.run.catalog.recipes,complete,position};
  }
  return {header,validateWindow,checkCommand,current,preview};
 }

 function transport(client,identity,model){
  const {userId,householdId:home}=identity;
  async function result(query){
   const {data,error,status}=await query;
   if(error)throw Object.assign(Error(error.message),{code:error.code,status:status||error.status});
   return data;
  }
  function table(name,columns,rid){
   const q=client.from('itb_program_'+name).select(columns).eq('household_id',home);
   if(rid)q.eq('run_id',rid);
   return q;
  }
  async function pages(make){
   const rows=[];
   for(;;){
    const page=await result(make().range(rows.length,rows.length+49));
    check(Array.isArray(page));
    if(!page.length)return rows;
    rows.push(...page);
   }
  }
  const runs=()=>table('runs','run_id,meta,revision,week_count,archived_household');
  const weeks=rid=>table('weeks','position,data',rid).order('position');
  const pins=rid=>pages(()=>table('recipes','recipe_id,revision,content',rid).order('recipe_id'));
  function assemble(row,rows,recipes,offset=0){
   const {run_id:runId,revision,meta,week_count:weekCount,archived_household:archive}=row;
   return {runId,revision,meta,weekCount,archive,recipes,weeks:rows.map((r,i)=>{if(offset!==null)check(r.position===offset+i);return r.data})};
  }
  async function verify(data,includePrivate){
   const read=(kind,id,key)=>result(client.from('itb_'+kind+'_state').select('revision').eq(key,id).single());
   const shared=await read('household',home,'household_id');
   const personal=includePrivate&&await read('wellness',userId,'user_id');
   if(shared?.revision!==data.household_revision||(includePrivate&&personal?.revision!==data.wellness_revision))
    throw Object.assign(Error('Plan changed during loading. Refresh and retry.'),{changed:true});
  }
  async function bootstrap(){
   const state=node?require('./state.js'):root.BankState;
   const data=await result(client.rpc('itb_bootstrap',{initial_household:state.householdDefaults()}));
   if(data?.household_id!==home)throw Object.assign(Error('Household access changed.'),{code:'42501'});
   model.header(data,home);
   return data;
  }
  // Only meal definitions, overrides and progress span the active run. Full
  // shopping/prep rows and journals stay in the requested week window.
  async function overview(rid,linked){
   const menu=await pages(()=>table('weeks','position,week_id,days:data->days,meals:data->meals,variations:data->variations,completed:data->completed',rid).order('position'));
   const outline=menu.map(({position,week_id:id,...row},i)=>{check(position===i);return {id,...row}});
   const bank={},original={};
   if(linked){
    const legacy='legacy/'+home;
    const rows=await pages(()=>client.from('itb_private_weeks').select('run_id,week_id,bank:data->bank')
     .eq('user_id',userId).in('run_id',[...new Set([rid,legacy])]).order('run_id').order('week_id'));
    const byId=new Map(outline.map(w=>[w.id,w]));
    for(const row of rows){
     check(fields(row,['run_id','week_id','bank'])&&row.bank&&typeof row.bank==='object'&&!Array.isArray(row.bank));
     if(row.run_id===rid){
      const week=byId.get(row.week_id);
      check(week&&Object.keys(row.bank).every(k=>week.days.some(d=>rid+'/day/'+d.id===k)));
      Object.assign(bank,row.bank);
     }else{
      check(row.run_id===legacy&&row.week_id.startsWith(legacy+'/week/'));
      if(['w1','w2','w3','w4'].some(w=>row.week_id===legacy+'/week/'+w)){
       for(const [k,v] of Object.entries(row.bank)){
        check(k.startsWith(legacy+'/day/'));original[k]=v;
       }
      }
     }
    }
   }
   return {outline,bank,original};
  }
  async function load(initial,wanted=[]){
   for(let attempt=0;attempt<3;attempt++){
    const data=attempt===0&&initial?initial:await bootstrap();
    model.header(data,home);
    const rid=data.household.activeRunId;
    const state={userId,data,run:null,position:null,personal:[]};
    if(rid){
     const row=await result(runs().eq('run_id',rid).single());
     const open=await result(table('weeks','position',rid).eq('is_open',true).order('position').limit(1));
     const pos=open.length?open[0].position:row.week_count-1;
     check(revision(pos)&&pos<row.week_count);
     const start=Math.max(0,pos-1);
     const linked=data.wellness.version===2;
     Object.assign(state,await overview(rid,linked));
     check(state.outline.length===row.week_count);
     const requested=new Set(wanted);
     const positions=state.outline.flatMap((w,i)=>(i>=start&&i<=pos+1)||requested.has(w.id)?[i]:[]);
     const records=[];
     // Bound URL size even after a long offline session with scattered edits.
     for(let i=0;i<positions.length;i+=12){
      const batch=positions.slice(i,i+12);
      const full=await pages(()=>weeks(rid).in('position',batch));
      check(full.length===batch.length&&full.every((w,n)=>w.position===batch[n]&&w.data.id===state.outline[w.position].id));
      records.push(...full);
      if(linked){
       const rows=await pages(()=>client.from('itb_private_weeks').select('week_id,data').eq('user_id',userId)
        .eq('run_id',rid).in('week_id',full.map(w=>w.data.id)).order('week_id'));
       state.personal.push(...rows.map(r=>{check(r.week_id===r.data.id);return r.data}));
      }
     }
     state.position=pos;
     state.run=assemble(row,records,await pins(rid),null);
    }
    try{await verify(data,true);model.validateWindow(state,identity);return state}catch(e){if(!e.changed||attempt===2)throw e}
   }
  }
  async function backup(){
   for(let attempt=0;attempt<3;attempt++){
    const data=await bootstrap(),all=await pages(()=>runs().order('run_id'));
    const file={format:'in-the-bank.household',version:1,householdId:home,revision:data.household_revision,
     household:data.household,runs:[]};
    for(const row of all){
     const rows=await pages(()=>weeks(row.run_id));
     file.runs.push(assemble(row,rows,await pins(row.run_id),0));
    }
    model.preview(file,home);
    try{await verify(data,false);return file}catch(e){if(!e.changed||attempt===2)throw e}
   }
  }
  async function privateBackup(){
   const data=await bootstrap();
   if(data.wellness.version!==2)return clone(data.wellness);
   const rows=await pages(()=>client.from('itb_private_weeks').select('run_id,week_id,revision,data')
    .eq('user_id',userId).order('run_id').order('week_id'));
   for(const r of rows){
    // Former households may no longer be readable. Never request their plans.
    const {run_id:rid,week_id:id,data:w}=r;
    check(fields(r,['run_id','week_id','revision','data'])&&positive(r.revision)&&
     /^(legacy\/[\w-]+|run\/[\w-]+\/[\w-]+)$/.test(rid)&&id.startsWith(rid+'/week/')&&
     fields(w,['id','version','bank','journal'])&&w.id===id&&w.version===2);
    const map=v=>v&&typeof v==='object'&&!Array.isArray(v);
    check(map(w.bank)&&map(w.journal)&&Object.values(w.bank).every(x=>typeof x==='boolean')&&
     Object.values(w.journal).every(x=>map(x)&&Object.values(x).every(v=>typeof v==='string'))&&
     [...Object.keys(w.bank),...Object.keys(w.journal)].every(k=>k.startsWith(rid+'/day/')));
   }
   await verify(data,true);
   return {format:'in-the-bank.private',version:1,userId,revision:data.wellness_revision,header:data.wellness,weeks:rows};
  }
  async function write(op){
   if(op.command.action==='original'){
    const row=await result(client.from('itb_household_state').update({data:op.command.snapshot,revision:op.revision+1})
     .eq('household_id',home).eq('revision',op.revision).select('revision').maybeSingle());
    if(!row)throw Object.assign(Error('Stale revision'),{code:'40001'});
    return row.revision;
   }
   return result(client.rpc('itb_program_write',{household:home,expected_revision:op.revision,request_id:op.requestId,command:op.command}));
  }
  return {load,backup,privateBackup,write,bootstrap};
 }


 const denied=e=>['42501','PGRST116','PGRST301','PGRST303'].includes(e?.code)||[401,403].includes(e?.status);
 const network=e=>!e?.status&&!e?.code&&/failed to fetch|load failed|networkerror|fetcherror|network request failed/i.test(e?.message||'');
 const streams=['household','wellness'];
 function keys(storage){
  return storage instanceof Map?[...storage.keys()]:Array.from({length:storage.length},(_,i)=>storage.key(i)).filter(Boolean);
 }
 // Each request has an immutable key. Conflicts are resolved from the exact
 // list reviewed by the user, never by clearing a whole namespace.
 class Session{
  constructor({identity,model,api,storage,onLock=()=>{},onChange=()=>{},authorized=()=>true}){
   Object.assign(this,{identity,model,api,storage,onLock,onChange,authorized});
   const {userId,householdId}=identity;
   this.base='in-the-bank:'+userId+':'+householdId+':';
   this.prefix=this.base+'program:1:';
   this.identityKey='in-the-bank:'+userId+':identity';
   this.errors={};this.conflicts={};this.running=false;this.closed=false;
  }
  guard(){
   if(this.closed||!this.authorized()){
    this.lock();throw Error('Session expired. Sign in again.');
   }
  }
  lock(){
   if(this.closed)return;
   this.closed=true;
   try{this.storage.removeItem(this.identityKey)}catch{}
   this.onLock();
  }
  dispose(){this.closed=true}
  cacheKey(data){
   return this.prefix+'window:'+JSON.stringify([scopeId(data),data.household_revision,data.wellness_revision]);
  }
  install(state,save=true){
   this.guard();this.model.validateWindow(state,this.identity);
   const {data}=state;
   if(this.state){
    for(const k of streams)check(data[k+'_revision']>=this.state.data[k+'_revision'],'A stale response was ignored. Retry sync.');
   }
   if(save){
    const key=this.cacheKey(data);
    try{
     const prev=JSON.parse(this.storage.getItem(this.prefix+'head'));
     const prior=this.storage.getItem(key);
     if(prior!==null)this.model.validateWindow(JSON.parse(prior),this.identity);
     if(!prev||streams.every(k=>prev[k]<=data[k+'_revision'])){
      this.storage.setItem(key,JSON.stringify(state));
      this.storage.setItem(this.prefix+'head',JSON.stringify({key,household:data.household_revision,wellness:data.wellness_revision}));
      const {householdId,role}=this.identity;
      this.storage.setItem(this.identityKey,JSON.stringify({householdId,role,program:true}));
      if(prev?.key?.startsWith(this.prefix+'window:')&&prev.key!==key){
       const old=JSON.parse(this.storage.getItem(prev.key));
       this.model.validateWindow(old,this.identity);
       this.storage.removeItem(prev.key);
      }
      delete this.errors.cache;
     }
    }catch{this.errors.cache='Could not refresh offline storage. Keep the app open and export a recovery copy.'}
   }
   this.state=clone(state);
   this.review();
  }
  // Include queued weeks before validating replay, even when a partner has
  // advanced the pointer or the user closed the tab on a different week.
  requested(){
   const ids=new Set(this.visible||[]);
   for(const {key,raw} of this.records()){
    if(!key.startsWith(this.prefix+'op:'))continue;
    try{
     const {command:c}=JSON.parse(raw);
     if(c.action==='edit')for(const w of c.weeks)ids.add(w.id);
     if(c.action==='private-save')ids.add(c.week.id);
    }catch{} // review() preserves malformed operations for recovery
   }
   return [...ids];
  }
  async include(id){
   this.guard();
   const before=this.state;
   if(before.run.weeks.some(w=>w.id===id))return;
   check(before.outline.some(w=>w.id===id));
   try{
    const requested=[...this.requested(),id];
    const reviewed=JSON.stringify(this.reviewed);
    const next=await this.api.load(before.data,requested);
    this.guard();
    check(before===this.state&&equal(next.data,before.data)&&next.run?.weeks.some(w=>w.id===id)&&
     reviewed===JSON.stringify(this.records()),
     'The plan changed. Sync and select the week again.');
    this.install(next);
   }catch(e){
    if(denied(e))this.lock();
    if(network(e))throw Error('Connect to open a week that is not saved on this device.');
    throw e;
   }
  }
  async start(initial,offline=false){
   try{
    this.guard();
    if(offline){
     const pointer=JSON.parse(this.storage.getItem(this.prefix+'head'));
     check(pointer?.key?.startsWith(this.prefix+'window:'),'Connect to load this program.');
     const local=JSON.parse(this.storage.getItem(pointer.key));
     check(pointer.key===this.cacheKey(local.data)&&pointer.household===local.data.household_revision&&pointer.wellness===local.data.wellness_revision);
     this.install(local,false);
     this.errors.network='Offline. Your edits will retry when connected.';
    }else this.install(await this.api.load(initial,this.requested()));
   }catch(e){if(denied(e))this.lock();throw e}
  }
  records(){
   const old=this.base+'pending';
   const entries=[];
   for(const key of keys(this.storage).sort()){
    if(key!==old&&!key.startsWith(old+':draft:')&&!key.startsWith(old+':recovery:')&&!key.startsWith(this.prefix+'op:'))continue;
    const raw=this.storage.getItem(key);
    if(raw===null)continue;
    if(key===old){
     try{
      const p=JSON.parse(raw);
      if(streams.every(k=>p[k].dirty===false))continue;
     }catch{}
    }
    entries.push({key,raw});
   }
   return entries;
  }
  recovery(){return {account:this.identity.userId,household:this.identity.householdId,records:this.records(),unsaved:this.unsaved}}
  key(op){return this.prefix+'op:'+op.kind+':'+op.runId+':'+op.revision+':'+op.requestId}
  review(){
   const rows=this.records(),pending={household:[],wellness:[]};
   const data=this.state.data,rid=scopeId(data);
   this.conflicts={};this.view=clone(this.state);
   for(const {key,raw} of rows){
    if(!key.startsWith(this.prefix+'op:')){
     let value;
     try{value=JSON.parse(raw)}catch{}
     for(const k of streams){
      if(key.includes(':draft:')&&!key.includes(':draft:'+k+':'))continue;
      if(key===this.base+'pending'&&value?.[k]?.dirty===false)continue;
      this.conflicts[k]='Earlier device edits for legacy/'+this.identity.householdId+' need review.';
     }
     continue;
    }
    const kind=key.startsWith(this.prefix+'op:wellness:')?'wellness':'household';
    let op;
    try{
     op=JSON.parse(raw);
     check(fields(op,['kind','requestId','userId','householdId','runId','revision','command'])&&op.kind===kind&&
      op.userId===this.identity.userId&&op.householdId===this.identity.householdId&&revision(op.revision)&&
      typeof op.requestId==='string'&&/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(op.requestId)&&this.key(op)===key);
     check(op.runId===rid);
     this.model.checkCommand(op,this.state);
     pending[kind].push(op);
    }catch{this.conflicts[kind]='An invalid or archived edit for '+String(op?.runId||'an earlier program')+' was preserved.'}
   }
   for(const kind of streams){
    const ops=pending[kind].sort((a,b)=>a.revision-b.revision);
    if(!ops.length||this.conflicts[kind])continue;
    const rev=data[kind+'_revision'];
    // A previous response may have been lost. Retry only the exact UUID and
    // payload. The server returns its receipt or rejects the stale revision.
    if(ops[0].revision<rev-1||ops[0].revision>rev||ops.some((o,i)=>o.revision!==ops[0].revision+i)){
     this.conflicts[kind]='Competing edits for '+rid+' need review.';continue;
    }
    for(const op of ops){
     if(op.revision<rev)continue;
     if(op.command.action==='original'){
      this.view.data.household=clone(op.command.snapshot);
     }else if(op.command.action==='settings'){
      this.view.data.household=clone(op.command.household);
     }else if(op.command.action==='edit'){
      for(const w of op.command.weeks)this.view.run.weeks[this.view.run.weeks.findIndex(x=>x.id===w.id)]=clone(w);
     }else if(op.command.action==='private-save'){
      this.view.personal=this.view.personal.filter(w=>w.id!==op.command.week.id).concat(clone(op.command.week));
     }
    }
   }
   this.pending=pending;this.reviewed=rows;
  }
  queue(kind,command){
   this.guard();
   check(!this.unsaved,'Export the unsaved device copy before making more changes.');
   check(streams.includes(kind)&&!this.resolving,'Wait for recovery to finish.');
   const previous=this.reviewed;
   this.review();
   check(JSON.stringify(previous)===JSON.stringify(this.reviewed),'New edits arrived. Review this program again.');
   const list=this.pending[kind];
   check(!this.conflicts[kind]&&!list.some(op=>op.command.action==='restore'),'Resolve the pending changes first.');
   const data=this.state.data;
   const op={kind,requestId:root.crypto.randomUUID(),userId:this.identity.userId,householdId:this.identity.householdId,
    runId:scopeId(data),revision:list.length?list.at(-1).revision+1:data[kind+'_revision'],command:clone(command)};
   this.model.checkCommand(op,this.state);
   try{this.storage.setItem(this.key(op),JSON.stringify(op))}
   catch{
    this.unsaved=op;this.errors.quota='Could not save this edit. Keep the page open and export a recovery copy.';
    this.onChange();throw Error(this.errors.quota);
   }
   delete this.errors[kind];this.review();this.onChange();
   return op.requestId;
  }
  hasPending(){return !!this.unsaved||this.records().length>0}
  async sync(){
   if(this.running||this.closed)return;
   this.running=true;
   try{
    this.guard();
    const data=await this.api.bootstrap();
    this.guard();
    // A second tab may have queued an edit outside this tab's window
    // without changing either server revision. Read its week before review.
    const wanted=this.requested();
    const missing=this.state.outline&&wanted.some(id=>this.state.outline.some(w=>w.id===id)&&
     !this.state.run.weeks.some(w=>w.id===id));
    if(missing||(this.state.run&&!this.state.outline)||streams.some(k=>data[k+'_revision']!==this.state.data[k+'_revision'])||
     data.household.activeRunId!==this.state.data.household.activeRunId)this.install(await this.api.load(data,wanted));
    this.review();delete this.errors.network;
    for(const kind of streams){
     if(this.conflicts[kind])continue;
     for(const op of this.pending[kind]){
      this.guard();
      if(this.storage.getItem(this.key(op))!==JSON.stringify(op))break;
      try{
       const next=await this.api.write(op);
       this.guard();check(next===op.revision+1);
       // Persist the acknowledged server state before deleting its draft.
       const refreshed=await this.api.load(undefined,this.requested());
       check(refreshed.data[kind+'_revision']>=next);
       this.install(refreshed);
       if(this.errors.cache)break;
       this.storage.removeItem(this.key(op));delete this.errors[kind];this.review();
       if(this.conflicts[kind]||refreshed.data[kind+'_revision']!==next)break;
      }catch(e){
       if(denied(e))throw e;
       this.errors[kind]=network(e)?'Offline. Changes are pending.':'Could not save '+kind+' for '+op.runId+'. Review your device copy before retrying.';
       if(e.code==='40001'||/Not the active run/i.test(e.message))this.errors[kind]='Another edit or archive conflicts with '+op.runId+'. Export the device copy before resolving.';
       break;
      }
     }
    }
   }catch(e){
    if(denied(e)){this.lock();return}
    this.errors.network=network(e)?'Offline. Changes are pending.':'Could not verify this program. Check for an app update. Your device copy is kept.';
   }finally{this.running=false;if(!this.closed)this.onChange()}
  }
  async resolve(confirmed,reviewed){
   check(confirmed===true&&reviewed&& !this.running,'Review your pending changes before replacing them.');
   this.running=true;this.resolving=true;
   try{
    this.guard();
    const fresh=await this.api.load(undefined,this.requested());
    this.guard();this.model.validateWindow(fresh,this.identity);
    check(JSON.stringify(reviewed)===JSON.stringify(this.recovery()),'New edits arrived. Review again.');
    this.install(fresh);
    check(!this.errors.cache,'Save a recovery copy and free device storage before resolving.');
    for(const {key,raw} of reviewed.records){
     if(this.storage.getItem(key)===raw)this.storage.removeItem(key);
    }
    delete this.unsaved;this.errors={};this.review();
   }catch(e){if(denied(e))this.lock();throw e}
   finally{this.running=false;this.resolving=false;if(!this.closed)this.onChange()}
  }
  async backup(){
   this.guard();check(!this.hasPending(),'Sync or resolve pending edits before backing up.');
   try{
    const file=await this.api.backup();
    this.guard();this.model.preview(file,this.identity.householdId);
    check(file.revision===this.state.data.household_revision&&!this.hasPending(),'The household changed. Sync and retry.');
    return file;
   }catch(e){if(denied(e))this.lock();throw e}
  }
  async privateBackup(){
   this.guard();check(!this.hasPending(),'Sync or resolve pending edits before backing up.');
   try{const file=await this.api.privateBackup();this.guard();return file}
   catch(e){if(denied(e))this.lock();throw e}
  }
  async restore(file,confirm){
   const copy=clone(file),info=this.model.preview(copy,this.identity.householdId);
   this.model.checkCommand({command:{action:'restore',backup:copy},kind:'household'},this.state);
   const before=await this.backup();
   check(before.runs.length===0||info.active===before.household.activeRunId,'The active program has changed.');
   for(const original of before.runs){
    const target=copy.runs.find(r=>r.runId===original.runId);
    check(target&&target.weekCount===original.weekCount&&target.recipes.length===original.recipes.length&&
     original.recipes.every(p=>target.recipes.some(t=>t.recipe_id===p.recipe_id&&t.revision===p.revision)),
     'The backup is missing history, weeks or reviewed recipe references.');
   }
   if(await confirm(info,clone(before))!==true)return false;
   check(before.revision===this.state.data.household_revision&&!this.hasPending(),'Changes arrived during review. Preview the backup again.');
   this.queue('household',{action:'restore',backup:copy});
   await this.sync();
   return true;
  }
 }
 const api={createClient,transport,Session,network,denied,activePlan};
 if(node)module.exports=api;else root.BankProgramClient=api;
})(globalThis);
