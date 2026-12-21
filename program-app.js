/* Compatibility view for upgraded data. Full plan navigation belongs to 006. */
(function(root){
 'use strict';
 const el=id=>document.getElementById(id);
 function download(value,name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
  a.download='in-the-bank-'+name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 function mount(store,client){
  const app=el('app'),nav=el('nav'),settings=el('settings');
  let screen='week',notice='';
  document.body.classList.remove('signed-out');
  settings.disabled=false;
  nav.replaceChildren();
  function element(parent,tag,text,style=''){
   const node=document.createElement(tag);node.textContent=text;node.className=style;
   parent.append(node);return node;
  }
  function act(fn){
   return async()=>{
    try{store.guard();notice='';await fn()}
    catch(e){notice=e.message}
    if(!store.closed)render();
   };
  }
  function button(parent,text,fn,style='full ghost spaced'){
   const b=element(parent,'button',text,style);b.onclick=act(fn);return b;
  }
  function go(next){screen=next;render();app.focus()}
  button(nav,'This week',()=>go('week'),'');
  button(nav,'Backups',()=>go('backup'),'');
  settings.onclick=act(()=>go('backup'));
  document.querySelector('.brand').onclick=act(()=>go('week'));
  function week(){
   const state=store.view,{data,run}=state;
   if(!run){
    const card=element(app,'section','','card');
    element(card,'h2',data.household.version===4?'No active program':'Original household plan');
    element(card,'p',data.household.version===4?'Your previous programs are saved.':'Private records use the new format. Your original plan is preserved.','sub');
    button(card,'Open backups',()=>go('backup'));
    return;
   }
   const {engine,days,week,recipes}=store.model.current(state);
   const next=days.find(i=>!week.completed[engine.dayId(i)]);
   const intro=element(app,'section','','card dinner-feature');
   element(intro,'div','Week '+(state.position+1)+' of '+run.weekCount,'eyebrow');
   element(intro,'h2',run.meta.title,'feature-title');
   const runId=run.runId;
   const saved=state.personal.find(w=>w.id===week.id)||{id:week.id,version:2,bank:{},journal:{}};
   for(const i of days){
    const id=engine.dayId(i),card=element(app,'section','','card');
    element(card,'h3',engine.theme(i)||'Day '+(days.indexOf(i)+1));
    for(const type of ['breakfast','lunch','dinner']){
     const key=engine.meal(i,type);
     element(card,'p',type[0].toUpperCase()+type.slice(1)+' · '+(key==='leftover'?'Leftovers':recipes[key].name),'sub');
    }
    if(i===next||week.completed[id]){
     button(card,week.completed[id]?'Reopen day':'Complete day',async()=>{
      const updated=structuredClone(week);
      updated.completed=engine.togglePlanDay(i).run.completed;
      updated.completed=Object.fromEntries(week.days.map(d=>runId+'/day/'+d.id)
       .filter(k=>Object.hasOwn(updated.completed,k)).map(k=>[k,updated.completed[k]]));
      store.queue('household',{action:'edit',runId,weeks:[updated]});
      await store.sync();
     },i===next?'full spaced':'full ghost spaced');
    }
    if(data.wellness.version===2){
     button(card,saved.bank[id]?'Remove from my bank':'Bank this day privately',async()=>{
      const personal=structuredClone(saved);personal.bank[id]=!personal.bank[id];
      store.queue('wellness',{action:'private-save',runId,week:personal});
      await store.sync();
     });
    }
   }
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
  function render(){
   if(store.closed)return;
   const messages=[...Object.values(store.conflicts),...Object.values(store.errors),notice].filter(Boolean);
   if(store.hasPending()&&!messages.length)messages.push('Changes pending on this device.');
   BankShell.setMessages([...new Set(messages)]);
   const focus=document.activeElement;
   const prior=[...app.querySelectorAll('button')].indexOf(focus);
   app.replaceChildren();
   if(screen==='week')week();else backups();
   if(prior>=0)app.querySelectorAll('button')[prior]?.focus({preventScroll:true});
  }
  store.onChange=render;
  render();
 }
 root.BankProgramApp={mount};
})(globalThis);
