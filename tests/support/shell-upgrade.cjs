'use strict';
const assert=require('node:assert/strict');
const {baseline}=require('./deployed-shell.cjs');
const ready=p=>p.locator('#nav button').first().waitFor();
const first='Synthetic note before update',second='Synthetic note after update';
const item='Synthetic old-tab grocery';
const state=p=>p.evaluate(()=>{
 const {household:h,wellness:w}=BankCloud.store.parts;
 return [h.data.manual[0]?.[0],w.data.journal['2026-11-29']?.Notes,h.dirty,w.dirty];
});
async function note(p,day,text){
 await p.locator('#nav [data-v="progress"]').click();
 await p.locator('#journalDate').selectOption(String(day));
 await p.locator('.custom-note summary').click();
 await p.locator('#notes').fill(text);
}
async function editOld(p){
 await p.bringToFront();
 await p.locator('#nav [data-v="shop"]').click();
 await p.locator('#manualForm input').fill(item);
 await p.locator('#manualForm button').click();
 await note(p,0,first);
 await p.waitForFunction(()=>BankCloud.store.errors.household&&BankCloud.store.errors.wellness&&!BankCloud.store.running);
 assert.deepEqual(await state(p),[item,first,true,true]);
}
async function verifySynced(p){
 assert.deepEqual(await state(p),[item,first,false,false]);
 assert.equal(await p.evaluate(()=>JSON.stringify(BankCloud.store.parts.household.data).includes('Synthetic note')),false);
}
// On a failure report only status flags and request counts. Never log the
// session, request URLs, response bodies, storage keys or either draft.
async function reconnect(p,offline,automatic){
 const writes={};
 const observe=response=>{
  const match=new URL(response.url()).pathname.match(/\/rest\/v1\/itb_(household|wellness)_state$/);
  if(match&&response.request().method()==='PATCH'){
   const key=match[1]+'-'+response.status();
   writes[key]=(writes[key]||0)+1;
  }
 };
 p.on('response',observe);
 try{
  await p.waitForFunction(()=>!BankCloud.store.running);
  await offline(false);
  if(!automatic)await p.evaluate(()=>BankCloud.retry());
  await p.waitForFunction(()=>!BankCloud.store.running&&!BankCloud.store.hasPending());
 }catch(error){
  const flags=await p.evaluate(async()=>{
   const s=globalThis.BankCloud?.store;
   if(!s)return {locked:true};
   const stream=k=>({pending:s.parts[k].dirty,revision:s.parts[k].revision,
    conflict:!!s.conflicts[k],error:!!s.errors[k],drafts:s.drafts(k).length});
   const server={};
   for(const k of ['household','wellness']){
    if(!s.conflicts[k])continue;
    const remote=await s.api.read(k).catch(()=>null);
    if(remote)server[k]={revision:remote.revision,same:BankState.equal(remote.data,s.parts[k].data)};
   }
   return {server,online:navigator.onLine,running:s.running,multiple:s.multiple,
    storageError:!!s.errors.local,household:stream('household'),wellness:stream('wellness')};
  }).catch(()=>({pageUnavailable:true}));
  console.error('Upgrade reconnect state',JSON.stringify({flags,writes}));
  throw error;
 }finally{p.off('response',observe)}
}
async function upgrade(p,{publishCandidate,offline,mixed=false,automatic=false,phase}){
 const context=p.context(),errors=[];
 p.on('pageerror',e=>errors.push(e.name));
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const isCandidate=page=>page.evaluate(()=>!!globalThis.BankProgramClient);
 assert.equal(await isCandidate(p),false);
 const cache=await p.evaluate(async()=>await caches.keys());
 assert.equal(cache.length,1);
 assert.ok(cache[0].endsWith('v0.2.0-beta.5-dinner-ghost-2-spacing'));
 const old=mixed?await context.newPage():p;
 if(mixed){
  await old.goto(p.url());await ready(old);
  assert.equal(await isCandidate(old),false);
  await p.bringToFront();
 }
 phase('Install the candidate over '+baseline.slice(0,7)+' through the waiting worker');
 publishCandidate();
 await p.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
 const prompt=p.locator('[data-a="swupdate"]');
 await prompt.waitFor();
 if(!mixed){
  phase('Save unsynced groceries and a private note in the deployed app');
  await offline(true);
  await editOld(p);
 }
 await Promise.all([p.waitForEvent('load'),prompt.click()]);
 await ready(p);
 assert.equal(await isCandidate(p),true);
 const cachesAfter=await p.evaluate(async()=>await caches.keys());
 assert.equal(cachesAfter.length,1);assert.notEqual(cachesAfter[0],cache[0]);
 if(!mixed){
  phase('Reopen offline on the new shell and sync both edits');
  assert.deepEqual(await state(p),[item,first,true,true]);
  await reconnect(p,offline,automatic);
  await p.reload();await ready(p);await verifySynced(p);
 }else{
  phase('Edit from an older open tab first, then the updated tab');
  assert.equal(await isCandidate(old),false);
  await offline(true);
  await editOld(old);await old.close();await p.bringToFront();
  await p.locator('#settings').click();await p.locator('#s-dinner').fill('5');
  await p.locator('[data-a="savesettings"]').click();
  await note(p,1,second);
  await p.reload();await ready(p);
  await offline(false);await p.evaluate(()=>BankCloud.retry());
  await p.locator('#app-status').filter({hasText:'Multiple device copies'}).waitFor();
  const copies=await p.evaluate(()=>JSON.parse(BankCloud.recoveryCopy()));
  assert.equal(copies.household.length,2);
  assert.equal(copies.wellness.length,2);
  assert.ok(copies.household.some(h=>h.data.manual[0]?.includes(item)));
  assert.ok(copies.household.some(h=>h.data.dinner===5));
  assert.ok(copies.wellness.some(w=>w.data.journal['2026-11-29']?.Notes===first));
  assert.ok(copies.wellness.some(w=>w.data.journal['2026-11-30']?.Notes===second));
  assert.ok(!JSON.stringify(copies.household).includes('Synthetic note'));
  await p.locator('#settings').click();
  await p.locator('[data-a="cloudrecovery"]').waitFor();
  assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('fixture:server:'))),[]);
  p.once('dialog',d=>d.accept());
  await p.locator('[data-a="cloudserver"]').click();
  await p.waitForFunction(()=>!BankCloud.store.hasPending());
  await p.reload();await ready(p);
  assert.equal(await p.evaluate(()=>BankCloud.store.multiple),false);
 }
 assert.deepEqual(errors,[]);
}
module.exports={upgrade,verifySynced};
