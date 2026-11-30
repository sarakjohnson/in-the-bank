/* Versioned, account-scoped snapshots. No credentials or household data in public caches. */
(function(root){
 'use strict';
 const clone=value=>JSON.parse(JSON.stringify(value));
 class Store {
  constructor({api,storage,userId,householdId,initial,validate,onStatus=()=>{},onRemote=()=>{}}){
   this.api=api;this.storage=storage;this.validate=validate;this.onStatus=onStatus;this.onRemote=onRemote;
   this.keys={household:`in-the-bank:${userId}:${householdId}:household`,wellness:`in-the-bank:${userId}:wellness`};
   this.metaKey=`in-the-bank:${userId}:${householdId}:pending`;
   this.parts={};this.errors={};this.conflicts={};this.running=false;this.timer=null;this.sequence=0;
   const validRevision=n=>Number.isSafeInteger(n)&&n>=0;
   // Validate the entire response before touching any existing device data.
   for(const kind of ['household','wellness'])if(!validate[kind](initial[kind])||!validRevision(initial[kind+'_revision']))throw Error('The server returned an invalid '+kind+' record. Existing local data has been kept.');
   let pending={},raw;
   try{
    raw=storage.getItem(this.metaKey);
    if(raw!==null){pending=JSON.parse(raw);if(!pending||['household','wellness'].some(k=>!pending[k]||!validate[k](pending[k].data)||!validRevision(pending[k].revision)||typeof pending[k].dirty!=='boolean'))throw Error('Invalid pending copy');}
   }catch{
    if(raw){
     this.recoveryKey=this.metaKey+':recovery:'+Date.now()+':'+Math.random().toString(36).slice(2);
     try{storage.setItem(this.recoveryKey,raw)}catch{throw Error('An unreadable device copy could not be backed up. The original has been kept; free device storage before retrying.');}
     this.errors.recovery='An unreadable device copy was preserved in a recovery backup. Export it from Settings before clearing browser storage.';
    }else throw Error('Device storage is unavailable. Existing data has been kept.');
    pending={};
   }
   if(typeof pending.recoveryKey==='string'&&pending.recoveryKey.startsWith(this.metaKey+':recovery:'))this.recoveryKey=pending.recoveryKey;
   if(this.recoveryKey)this.errors.recovery='An unreadable device copy was preserved in a recovery backup. Export it from Settings before clearing browser storage.';
   for(const kind of ['household','wellness']){
    const source=initial[kind],revision=initial[kind+'_revision'];
    const local=pending[kind];
    this.parts[kind]={data:clone(source),revision,dirty:false};
    if(local?.dirty){
     this.parts[kind]={data:clone(local.data),revision:local.revision,dirty:true};
     if(local.revision!==revision)this.conflicts[kind]=true;
    }
    this.writeRaw(kind);
   }
   this.persist();this.emit();
  }
  setCallbacks(onStatus,onRemote){this.onStatus=onStatus;this.onRemote=onRemote;this.emit()}
  writeRaw(kind){try{this.storage.setItem(this.keys[kind],JSON.stringify(this.parts[kind].data))}catch{this.errors.local='Could not save an offline copy. Keep this page open and export a backup.'}}
  persist(){try{this.storage.setItem(this.metaKey,JSON.stringify({...this.parts,recoveryKey:this.recoveryKey}))}catch{this.errors.local='Could not save pending changes on this device. Keep this page open and export a backup.'}}
  emit(){
   const pending=Object.values(this.parts).some(p=>p.dirty);
   const conflicts=Object.keys(this.conflicts).filter(k=>this.conflicts[k]);
   const messages=Object.values(this.errors);
   if(conflicts.length)messages.unshift('Changes conflict with another device in '+conflicts.join(' and ')+'. Export your device copy in Settings before loading the server version.');
   else if(pending)messages.unshift('Changes saved on this device; waiting to sync.');
   this.onStatus(messages.join(' '));
  }
  queue(kind,data){
   if(!this.validate[kind](data))throw Error('Invalid '+kind+' data');
   const part=this.parts[kind];
   if(JSON.stringify(part.data)===JSON.stringify(data))return;
   part.data=clone(data);part.dirty=true;this.sequence++;this.writeRaw(kind);this.persist();this.emit();
   clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush(),350);
  }
  async flush(){
   if(this.running)return;
   this.running=true;
   try{
    for(const kind of ['household','wellness']){
     const part=this.parts[kind];
     if(!part.dirty||this.conflicts[kind])continue;
     const sent=JSON.stringify(part.data),revision=part.revision;
     try{
      const next=await this.api.write(kind,revision,JSON.parse(sent));
      if(next===null){this.conflicts[kind]=true;continue}
      if(next!==revision+1)throw Error('Invalid server revision');
      part.revision=next;part.dirty=JSON.stringify(part.data)!==sent;delete this.errors[kind];
     }catch(error){this.errors[kind]='Could not sync '+kind+' changes. Your device copy is kept; reconnect or retry from Settings.';}
     this.persist();
    }
   }finally{this.running=false;this.persist();this.emit();if(Object.entries(this.parts).some(([k,p])=>p.dirty&&!this.conflicts[k]&&!this.errors[k])){clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush(),350)}}
  }
  async pull(){
   if(this.running)return;
   for(const kind of ['household','wellness']){
    const part=this.parts[kind];if(part.dirty||this.conflicts[kind])continue;
    try{
     const remote=await this.api.read(kind);
     if(!remote||!this.validate[kind](remote.data)||!Number.isSafeInteger(remote.revision)||remote.revision<0)throw Error('Invalid server data');
     if(!part.dirty&&remote.revision>part.revision){part.data=clone(remote.data);part.revision=remote.revision;this.writeRaw(kind);this.persist();this.onRemote(kind,clone(part.data));}
     delete this.errors[kind];
    }catch{this.errors[kind]='Cannot refresh '+kind+' data. Your device copy is kept.';}
   }
   this.emit();
  }
  async useServer(){
   if(this.running)throw Error('Wait for the current save to finish.');
   const sequence=this.sequence,records={};this.running=true;
   try{
    for(const kind of ['household','wellness']){
     const remote=await this.api.read(kind);
     if(!remote||!this.validate[kind](remote.data)||!Number.isSafeInteger(remote.revision)||remote.revision<0)throw Error('Invalid server data; your device copy has been kept.');
     records[kind]=remote;
    }
    if(sequence!==this.sequence)throw Error('New edits arrived while loading. Your device copy has been kept; try again.');
    for(const kind of ['household','wellness']){
     const remote=records[kind];this.parts[kind]={data:clone(remote.data),revision:remote.revision,dirty:false};
     delete this.conflicts[kind];delete this.errors[kind];this.writeRaw(kind);this.onRemote(kind,clone(remote.data));
    }
    this.persist();this.emit();
   }finally{this.running=false}
  }
  hasPending(){return Object.values(this.parts).some(p=>p.dirty)}
  dispose(){clearTimeout(this.timer)}
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={Store};else root.BankSync={Store};
})(globalThis);
