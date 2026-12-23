/* Versioned, account-scoped snapshots. No credentials or household data in public caches. */
(function(root){
 'use strict';
 const {equal}=typeof module!=='undefined'&&module.exports?require('./state.js'):root.BankState;
 const clone=value=>JSON.parse(JSON.stringify(value));
 const unique=()=>root.crypto?.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2);
 const kinds=['household','wellness'];
 const sameEdit=(a,b)=>a.revision===b.revision&&equal(a.data,b.data);
 const validRevision=n=>Number.isSafeInteger(n)&&n>=0;
 class Store {
  constructor({api,storage,userId,householdId,initial,validate,onStatus=()=>{},onRemote=()=>{}}){
   this.api=api;this.storage=storage;this.validate=validate;this.onStatus=onStatus;this.onRemote=onRemote;
   this.keys={household:`in-the-bank:${userId}:${householdId}:household`,wellness:`in-the-bank:${userId}:wellness`};
   this.metaKey=`in-the-bank:${userId}:${householdId}:pending`;
   this.parts={};this.errors={};this.conflicts={};this.running=false;this.timer=null;this.sequence=0;
   this.draftKeys={};this.multiple=false;this.reviewKeys=new Set();
   // Validate the entire response before touching any existing device data.
   for(const kind of kinds)if(!validate[kind](initial[kind])||!validRevision(initial[kind+'_revision']))throw Error('The server returned an invalid '+kind+' record. Existing local data has been kept.');
   let pending={},raw;
   try{
    raw=storage.getItem(this.metaKey);
    if(raw!==null)pending=this.parsePending(raw);
   }catch{
    if(!raw)throw Error('Device storage is unavailable. Existing data has been kept.');
    this.backup(raw);
    pending={};
   }
   if(typeof pending.recoveryKey==='string'&&pending.recoveryKey.startsWith(this.metaKey+':recovery:'))this.recoveryKey=pending.recoveryKey;
   if(this.recoveryKey)this.errors.recovery='An unreadable device copy was preserved in a recovery backup. Export it from Settings before clearing browser storage.';
   // Read every draft before writing anything. The old two-part mirror is
   // still used for offline bootstrap and for pending edits from older builds.
   for(const kind of kinds){
    const revision=initial[kind+'_revision'], drafts=this.drafts(kind,true);
    let local=pending[kind];
    // A draft can be superseded before the mirror is refreshed. Conversely,
    // quota may allow a mirror update but leave its old draft in place.
    // Preserve divergent edits in that case and for unkeyed legacy writes.
    const referenced=drafts.find(([key])=>key===local?.draftKey);
    const matching=local?.dirty&&drafts.find(([,part])=>sameEdit(part,local));
    const divergent=local?.dirty&&(!local.draftKey||referenced)&&!matching;
    if(drafts.length&&!divergent){
     const [key,part]=matching||drafts[0];
     this.draftKeys[kind]=key;
     local=part;
    }
    this.parts[kind]={data:clone(initial[kind]),revision,dirty:false};
    if(local?.dirty){
     this.parts[kind]={data:clone(local.data),revision:local.revision,dirty:true};
     if(local.revision!==revision)this.conflicts[kind]=true;
     if(drafts.length>1||(drafts.length&&divergent))this.markMultiple(kind,drafts);
    }
   }
   for(const kind of kinds){
    if(this.parts[kind].dirty&&!this.draftKeys[kind])this.saveDraft(kind);
   }
   this.persist(null,{expected:raw});this.emit();
  }
  backup(raw){
   const key=this.recoveryKey||this.metaKey+':recovery:'+unique();
   const previous=this.storage.getItem(key);
   try{this.storage.setItem(key,previous===null?raw:JSON.stringify([previous,raw]))}
   catch{throw Error('An unreadable device copy could not be backed up. The original has been kept; free device storage before retrying.')}
   this.recoveryKey=key;
   this.errors.recovery='An unreadable device copy was preserved in a recovery backup. Export it from Settings before clearing browser storage.';
  }
  validPart(kind,part){
   return !!part&&this.validate[kind](part.data)&&validRevision(part.revision)&&typeof part.dirty==='boolean';
  }
  parsePending(raw){
   const value=JSON.parse(raw);
   if(!value||kinds.some(k=>!this.validPart(k,value[k])))throw Error('Invalid pending copy');
   return value;
  }
  // Each edit has an independent immutable key. Only its replacement, a
  // matching acknowledgement or explicit conflict resolution can remove it.
  drafts(kind,recover=false){
   const prefix=this.metaKey+':draft:'+kind+':',s=this.storage;
   const keys=s instanceof Map?[...s.keys()]:Array.from({length:s.length},(_,i)=>s.key(i));
   const rows=[];
   for(const key of keys.filter(k=>k?.startsWith(prefix)).sort()){
    const raw=s.getItem(key);
    if(raw===null)continue;
    try{
     const part=JSON.parse(raw);
     if(!this.validPart(kind,part)||!part.dirty)throw Error('Invalid pending draft');
     rows.push([key,part]);
    }catch{
     if(!recover)throw Error('Invalid pending draft. The original has been kept.');
     this.backup(raw);this.removeDraft(key);
    }
   }
   return rows;
  }
  removeDraft(key){
   if(!key)return;
   if(this.storage instanceof Map)this.storage.delete(key);
   else this.storage.removeItem?.(key);
  }
  putDraft(kind,part){
   const key=this.metaKey+':draft:'+kind+':'+unique();
   this.storage.setItem(key,JSON.stringify(part));
   return key;
  }
  // An older tab can still write the shared mirror without creating a draft.
  // Capture its edit before a replacement, retry or late acknowledgement.
  legacy(kind){
   const raw=this.storage.getItem(this.metaKey);
   const part=raw!==null&&this.parsePending(raw)[kind];
   return part?.dirty&&!part.draftKey?part:null;
  }
  protectLegacy(kind,part,acknowledged){
   if(!part||sameEdit(part,this.parts[kind])||(acknowledged&&sameEdit(part,acknowledged)))return;
   const rows=this.drafts(kind);
   try{
    if(!rows.some(([,saved])=>sameEdit(part,saved)))rows.push([this.putDraft(kind,part),part]);
   }finally{
    // Quota failure must still stop the upload and leave the mirror untouched.
    this.markMultiple(kind,rows);
   }
  }
  saveDraft(kind){
   const previous=this.draftKeys[kind];
   try{
    this.draftKeys[kind]=this.putDraft(kind,this.parts[kind]);
    this.removeDraft(previous);
    const rows=this.drafts(kind);
    if(rows.length>1)this.markMultiple(kind,rows);
   }catch{this.errors.local='Could not save a pending edit. Keep this page open and export a backup.'}
  }
  markMultiple(kind,rows){
   for(const [key] of rows)this.reviewKeys.add(key);
   this.conflicts[kind]=true;this.multiple=true;
   this.errors.tabs='Multiple device copies have pending changes. Export the device recovery copy in Settings before loading the server version.';
  }
  recoveryCopy(){
   const original=this.recoveryKey?this.storage.getItem(this.recoveryKey):null;
   if(!this.multiple)return original;
   const copies={original};
   for(const kind of kinds){
    const current=this.parts[kind];
    copies[kind]=this.drafts(kind).map(([,part])=>part);
    for(const edit of [current,this.legacy(kind)]){
     if(edit?.dirty&&!copies[kind].some(part=>sameEdit(part,edit)))copies[kind].push(edit);
    }
   }
   return JSON.stringify(copies);
  }
  setCallbacks(onStatus,onRemote){this.onStatus=onStatus;this.onRemote=onRemote;this.emit()}
  writeRaw(kind){try{this.storage.setItem(this.keys[kind],JSON.stringify(this.parts[kind].data))}catch{this.errors.local='Could not save an offline copy. Keep this page open and export a backup.'}}
  // Update only the changed stream in the compatibility mirror. In
  // particular, a clean poll and a failed request have nothing to persist.
  persist(kind,{expected,acknowledged}={}){
   try{
    const raw=this.storage.getItem(this.metaKey);
    if(!kind&&raw!==expected)throw Error('Pending changes arrived during loading.');
    const next=kind&&raw!==null?this.parsePending(raw):{...this.parts};
    if(kind&&next[kind].dirty&&!next[kind].draftKey)this.protectLegacy(kind,next[kind],acknowledged);
    for(const k of kind?[kind]:kinds){
     const part=this.parts[k];
     if(kind&&!part.dirty&&next[k].dirty&&next[k].draftKey!==this.draftKeys[k]&&
        !(acknowledged&&sameEdit(next[k],acknowledged)))continue;
     next[k]=part.dirty?{...part,draftKey:this.draftKeys[k]}:part;
     this.writeRaw(k);
    }
    if(this.recoveryKey)next.recoveryKey=this.recoveryKey;
    this.storage.setItem(this.metaKey,JSON.stringify(next));
    return true;
   }catch{this.errors.local='Could not save pending changes on this device. Keep this page open and export a backup.';return false}
  }
  emit(){
   const pending=Object.values(this.parts).some(p=>p.dirty);
   const conflicts=Object.keys(this.conflicts).filter(k=>this.conflicts[k]);
   const messages=Object.values(this.errors);
   if(conflicts.length)messages.unshift('Changes conflict with another device in '+conflicts.join(' and ')+'. Export your device copy in Settings before loading the server version.');
   else if(pending&&!this.errors.local)messages.unshift('Changes saved on this device; waiting to sync.');
   this.onStatus(messages.join(' '));
  }
  queue(kind,data){
   if(!this.validate[kind](data))throw Error('Invalid '+kind+' data');
   const part=this.parts[kind];
   if(JSON.stringify(part.data)===JSON.stringify(data))return;
   part.data=clone(data);part.dirty=true;this.sequence++;this.saveDraft(kind);this.persist(kind);this.emit();
   clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush(),350);
  }
  async flush(){
   if(this.running)return;
   this.running=true;
   try{
    for(const kind of kinds){
     const part=this.parts[kind];
     if(!part.dirty||this.conflicts[kind])continue;
     const sent=JSON.stringify(part.data),revision=part.revision;
     const draft=this.draftKeys[kind];
     try{
      this.protectLegacy(kind,this.legacy(kind));
      if(this.conflicts[kind])continue;
      const rows=this.drafts(kind);
      if(rows.some(([key])=>key!==draft)){this.markMultiple(kind,rows);continue}
      if(draft&&this.storage.getItem(draft)===null){this.conflicts[kind]=true;continue}
      const data=JSON.parse(sent);
      let next=await this.api.write(kind,revision,data);
      if(next===null){
       // A write can commit before the connection drops. Only a fresh,
       // authorized read of that exact next revision can confirm delivery.
       const remote=await this.api.read(kind);
       if(!remote||!validRevision(remote.revision)||!this.validate[kind](remote.data))
        throw Error('Cannot verify the saved revision.');
       if(remote.revision!==revision+1||!equal(remote.data,data)){
        this.conflicts[kind]=true;continue;
       }
       next=remote.revision;
      }
      if(next!==revision+1)throw Error('Invalid server revision');
      part.revision=next;part.dirty=JSON.stringify(part.data)!==sent;delete this.errors[kind];
      if(part.dirty)this.saveDraft(kind);
      if(this.persist(kind,{acknowledged:{revision,data}})&&!part.dirty){
       this.removeDraft(this.draftKeys[kind]);delete this.draftKeys[kind];
      }
     }catch(error){this.errors[kind]='Could not sync '+kind+' changes. Reconnect or retry from Settings.';}
    }
   }finally{this.running=false;this.emit();if(Object.entries(this.parts).some(([k,p])=>p.dirty&&!this.conflicts[k]&&!this.errors[k])){clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush(),350)}}
  }
  async pull(){
   if(this.running)return;
   for(const kind of kinds){
    const part=this.parts[kind];if(part.dirty||this.conflicts[kind])continue;
    try{
     const remote=await this.api.read(kind);
     if(!remote||!this.validate[kind](remote.data)||!Number.isSafeInteger(remote.revision)||remote.revision<0)throw Error('Invalid server data');
     if(!part.dirty&&remote.revision>part.revision&&!this.drafts(kind).length&&!this.legacy(kind)){part.data=clone(remote.data);part.revision=remote.revision;this.persist(kind);this.onRemote(kind,clone(part.data));}
     delete this.errors[kind];
    }catch{this.errors[kind]='Cannot refresh '+kind+' data. Your device copy is kept.';}
   }
   this.emit();
  }
  async useServer(){
   if(this.running)throw Error('Wait for the current save to finish.');
   const keys=()=>kinds.flatMap(kind=>this.drafts(kind).map(([k])=>k));
   const sequence=this.sequence,records={},before=keys(),raw=this.storage.getItem(this.metaKey);
   const unreviewed=k=>{
    const edit=this.legacy(k);
    return edit&&!this.drafts(k).some(([,saved])=>sameEdit(saved,edit));
   };
   if(kinds.some(unreviewed)||before.some(key=>!this.reviewKeys.has(key)&&!Object.values(this.draftKeys).includes(key)))throw Error('Other tabs have pending edits. Reload to review them first.');
   this.running=true;
   try{
    for(const kind of kinds){
     const remote=await this.api.read(kind);
     if(!remote||!this.validate[kind](remote.data)||!Number.isSafeInteger(remote.revision)||remote.revision<0)throw Error('Invalid server data; your device copy has been kept.');
     records[kind]=remote;
    }
    if(sequence!==this.sequence||this.storage.getItem(this.metaKey)!==raw||JSON.stringify(keys())!==JSON.stringify(before))throw Error('New edits arrived while loading. Your device copy has been kept; try again.');
    for(const kind of kinds){
     const remote=records[kind];this.parts[kind]={data:clone(remote.data),revision:remote.revision,dirty:false};
     delete this.conflicts[kind];delete this.errors[kind];this.onRemote(kind,clone(remote.data));
    }
    if(this.persist(null,{expected:raw})){
     before.forEach(key=>this.removeDraft(key));
     this.draftKeys={};this.multiple=false;this.reviewKeys=new Set();delete this.errors.tabs;
    }
    this.emit();
   }finally{this.running=false}
  }
  hasPending(){return kinds.some(k=>this.parts[k].dirty||this.drafts(k).length>0||this.legacy(k))}
  dispose(){clearTimeout(this.timer)}
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={Store};else root.BankSync={Store};
})(globalThis);
