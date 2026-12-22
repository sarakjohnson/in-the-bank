/* Translate validated program records for the shared phone UI. Keep backups separate. */
(function(root){
 'use strict';
 const el=id=>document.getElementById(id);
 function download(value,name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
  a.download='in-the-bank-'+name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 const node=typeof module!=='undefined'&&module.exports;
 const Engine=node?require('./engine.js'):root.BankEngine;
 const Programs=node?require('./programs.js'):root.BankPrograms;
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const clone=structuredClone;
 const sharedFields=['purchased','prep','manual','shopping'];
 const dayFields=['meals','variations','completed'];
 const settings=['breakfast','dinner','lunch','pantry','ratings'];

 // Indexes are presentation only. Only a fully read week can be written back.
 function planner(view,seed){
  const {data,run,outline,personal}=view;
  const linked=!!run&&data.wellness.version===2;
  if(!run){
   if(data.household.version===4)return null;
   return {state:clone(data.household),priv:{bank:{},journal:{}},linked:false,
    commands:state=>same(state,data.household)?[]:[['household',{action:'original',snapshot:state}]]};
  }
  if(!outline)return null;
  const full=new Map(run.weeks.map(w=>[w.id,w]));
  const rows=outline.map(w=>full.get(w.id)||w);
  const program=Programs.createPrograms({...seed,reviewed:run.recipes})
   .fromArchive(data.household_id,data.household,run.meta,rows);
  const engine=Engine.createProgramEngine(program);
  const defs=program.run.weeks.flatMap(w=>w.days.map(d=>d.definition));
  const state=clone(data.household);
  for(const k of dayFields)state[k]=clone(program.run[k]);
  for(const k of sharedFields)state[k]=Object.fromEntries(rows.flatMap((row,i)=>full.has(row.id)?[[i,clone(row[k])]]:[]));
  const priv={bank:clone(view.bank),journal:{}};
  for(const p of personal){
   Object.assign(priv.bank,p.bank);
   Object.assign(priv.journal,clone(p.journal));
  }
  const baseline=clone(priv);
  function commands(next,privateData){
   const household=clone(data.household),edits=[],changes=[];
   for(const k of settings)household[k]=next[k];
   if(!same(household,data.household))changes.push(['household',{action:'settings',household}]);
   rows.forEach((row,w)=>{
    const ids=engine.weekDays(w).map(engine.dayId);
    const pick=map=>Object.fromEntries(ids.filter(k=>Object.hasOwn(map,k)).map(k=>[k,map[k]]));
    const changed=dayFields.some(k=>ids.some(id=>!same(next[k][id],row[k][id])))||
     sharedFields.some(k=>!same(next[k][w],row[k]));
    const personalChanged=ids.some(id=>!same(privateData.bank[id],baseline.bank[id])||!same(privateData.journal[id],baseline.journal[id]));
    if((changed||personalChanged)&&!full.has(row.id))throw Error('Open that week online before editing it.');
    if(changed){
     const edit={...row};
     for(const k of dayFields)edit[k]=pick(next[k]);
     for(const k of sharedFields)edit[k]=next[k][w];
     edits.push(edit);
    }
    if(personalChanged){
     if(!linked)throw Error('Private progress is not linked to this plan.');
     const week={version:2,id:row.id,bank:pick(privateData.bank),journal:pick(privateData.journal)};
     changes.push(['wellness',{action:'private-save',runId:run.runId,week}]);
    }
   });
   if(edits.length)changes.unshift(['household',{action:'edit',runId:run.runId,weeks:edits}]);
   return changes;
  }
  return {state,priv,commands,engine,linked,defs,recipes:program.run.catalog.recipes,
   title:run.meta.title,runId:run.runId,reset:run.meta.templateId==='reset-26',
   loaded:w=>full.has(engine.weekId(w))};
 }
 function mount(store,client){
  const nav=el('nav'),settingsButton=el('settings');
  let app=el('app'),notice='',syncTimer,writing=false;
  document.body.classList.remove('signed-out');
  settingsButton.disabled=false;
  function messages(){
   const list=[...Object.values(store.conflicts),...Object.values(store.errors),notice].filter(Boolean);
   if(store.hasPending()&&!list.length)list.push('Changes pending on this device.');
   return [...new Set(list)];
  }
  function refresh(){
   if(store.closed)return;
   BankShell.setMessages(messages());
   if(app===el('modal')){
    app.replaceChildren();
    button(app,'Close',()=>app.close(),'ghost');
    backups();
   }else{
    app.replaceChildren();
    const card=element(app,'section','','card');
    element(card,'h2',store.view.run?'Connect to refresh your plan':'No active program');
    element(card,'p','Your previous programs and device edits are saved.','sub');
    backups();
   }
  }
  function element(parent,tag,text,style=''){
   const node=document.createElement(tag);node.textContent=text;node.className=style;
   parent.append(node);return node;
  }
  function act(fn){
   return async()=>{
    try{store.guard();notice='';await fn()}
    catch(e){notice=e.message}
    if(!store.closed){
     if(!app.open&&app===el('modal')){bridge.change?.();return}
     refresh();
    }
   };
  }
  function button(parent,text,fn,style='full ghost spaced'){
   const b=element(parent,'button',text,style);b.onclick=act(fn);return b;
  }
  function backups(){
   const {data}=store.view;
   const card=element(app,'section','','card');
   element(card,'h2','Backups');
   element(card,'p','Shared plans, shopping, prep and recipe history are separate from your private check-ins.','sub');
   if(data.household.version===4){
    button(card,'Export household backup',async()=>download(await store.backup(),'household'));
    const label=element(card,'label','Restore household backup','label spaced');
    label.htmlFor='restore-program';
    const input=element(card,'input','');
    input.type='file';input.id=label.htmlFor;input.accept='.json,application/json';
    input.onchange=act(async()=>{
     if(!input.files.length)return;
     const file=JSON.parse(await input.files[0].text());
     const queued=await store.restore(file,(info,before)=>{
      const yes=confirm('Restore this household from revision '+info.revision+'?\n'+info.runs+' programs · '+info.weeks+' weeks · '+info.days+' days\nActive program · '+(info.active||'None')+'\nThis replaces shared settings and active week edits. Existing history and private check-ins are protected. A copy of the current household will download first.');
      if(yes)download(before,'before-restore');
      return yes;
     });
     if(queued)notice=store.hasPending()?'Restore pending. Check sync before continuing.':'Household restored.';
    });
   }else button(card,'Export original household',()=>download(data.household,'household'));
   button(card,'Export private progress backup',async()=>download(await store.privateBackup(),'private'));
   button(card,'Sync now',()=>store.sync());
   if(store.hasPending()||store.errors.cache){
    const recovery=store.recovery();
    element(card,'p','Your device recovery file may contain private notes. Keep it somewhere safe.','sub');
    button(card,'Export device recovery copy',()=>download({...recovery,window:store.view},'device-recovery'));
    button(card,'Load server version',async()=>{
     if(confirm('Discard these pending edits and load the server version? Export a device recovery copy first.'))
      await store.resolve(true,recovery);
    });
   }
   button(card,'Sign out',async()=>{
    if(store.hasPending()&&!confirm('Leave pending edits on this device and sign out?'))return;
    const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;
    location.reload();
   });
  }
  function available(){
   return store.view.data.household.version!==4||!!store.view.outline;
  }
  const bridge={
   read:()=>planner(store.view,{recipes:RECIPES,dinners:DINNERS}),messages,
   backups(){
    app=el('modal');app.className='';app.setAttribute('aria-label','Backups');
    refresh();app.showModal();app.scrollTop=0;
   },
   save(model,state,priv){
    writing=true;
    try{
     store.guard();
     for(const [kind,command] of model.commands(state,priv))store.queue(kind,command);
    }finally{
     writing=false;
     clearTimeout(syncTimer);
     syncTimer=setTimeout(()=>store.sync(),350);
    }
   }
  };
  if(!available()){
   settingsButton.onclick=refresh;
   nav.replaceChildren();
   store.onChange=()=>{if(available())location.reload();else refresh()};
   refresh();return false;
  }
  root.BankCloud.program=bridge;
  store.onChange=()=>{
   if(writing||store.closed)return;
   if(!available()){location.reload();return}
   bridge.change?.();
  };
  return true;
 }
 const api={mount,planner};
 if(node)module.exports=api;else root.BankProgramApp=api;
})(globalThis);
