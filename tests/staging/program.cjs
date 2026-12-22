'use strict';
const assert=require('node:assert/strict');
const {fixture,home}=require('../support/program-fixture.cjs');

// This runs in the loopback-only, disposable Auth and Data API suite.
module.exports=async function program(browser,url,register,phase){
 assert.equal(new URL(url).hostname,'127.0.0.1');
 const account=await register(browser,false,'itb-program-');
 const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(20000);
 try{
  phase('Open an upgraded test account with both upgrade holds still enabled');
  await page.goto(url);
  await page.locator('#auth-email').fill(account.email);
  await page.locator('#auth-password').fill(account.password);
  await page.locator('#auth-submit').click();
  await page.getByText('No active program',{exact:true}).waitFor();
  const household=await page.evaluate(()=>BankCloud.identity.householdId);
  const file=JSON.parse(JSON.stringify(fixture().file).replaceAll(home,household));
  const idle=()=>page.waitForFunction(()=>!BankCloud.store.running&&!BankCloud.store.hasPending());
  async function restore(backup){
   const initial=await page.getByText('No active program',{exact:true}).isVisible();
   if(!initial){
    await page.locator('#settings').click();
    await page.locator('[data-a=backups]').click();
   }
   page.once('dialog',dialog=>dialog.accept());
   await page.locator('#restore-program').setInputFiles({
    name:'program.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))
   });
   if(!initial){
    await page.locator('#app-status').filter({hasText:'Household restored.'}).waitFor();
    await page.getByRole('button',{name:'Close',exact:true}).click();
   }
   await page.locator('#program-day').filter({hasText:'Day 27 / 33'}).waitFor();
   await idle();
  }
  phase('Restore 33 days plus history through the signed-in program RPC');
  await restore(file);
  const before=await page.evaluate(()=>BankCloud.store.backup());
  assert.equal(before.runs.length,2);
  const active=b=>b.runs.find(r=>r.runId===b.household.activeRunId);
  assert.equal(active(before).weeks.flatMap(w=>w.days).length,33);
  phase('Save a shared completion and private progress, then restore only the shared data');
  await page.locator('#nav [data-v=shop]').click();
  await page.locator('#week-jump').selectOption('0');
  await page.getByText('Days 1–8',{exact:true}).waitFor();
  await page.locator('#nav [data-v=today]').click();
  await page.getByRole('button',{name:'Bank Day 27'}).click();await idle();
  await page.reload();await page.locator('#program-day').filter({hasText:'Day 28 / 33'}).waitFor();
  await page.locator('#nav [data-v=plan]').click();
  await page.locator('.day[data-i="26"]').click();
  await page.getByRole('button',{name:'Reopen Day 27'}).waitFor();
  await restore(before);
  await page.reload();await page.locator('#nav [data-v=progress]').click();await page.getByText('Remove from my bank',{exact:true}).first().waitFor();
  const after=await page.evaluate(()=>BankCloud.store.backup());
  assert.deepEqual(active(after).weeks,active(before).weeks);
  assert.deepEqual(after.runs.find(r=>r.archive),before.runs.find(r=>r.archive));
  assert.doesNotMatch(JSON.stringify(after),/"(bank|journal|user_id|wellness|experiments)":/);
  const privateFile=await page.evaluate(()=>BankCloud.store.privateBackup());
  assert.equal(privateFile.weeks.length,1);assert.equal(Object.values(privateFile.weeks[0].data.bank)[0],true);
  console.log('PASS signed-in Spec 005 program round trip');
 }finally{await page.context().close()}
};
