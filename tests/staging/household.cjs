'use strict';
// Only the test runner can provision fixtures. All app actions use normal sessions.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const nav = (page, tab) => page.locator('#nav [data-v="' + tab + '"]').click();
const settings = page => page.getByRole('button', {name:'Settings', exact:true}).click();
const close = page => page.locator('#modal [data-a="close"]').click();
const ready = page => page.locator('#nav button').first().waitFor();

async function signIn(browser, url, account) {
  const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true});
  page.setDefaultTimeout(45000);
  await page.goto(url);
  await page.locator('#auth-email').fill(account.email);
  await page.locator('#auth-password').fill(account.password);
  await page.locator('#auth-submit').click();
  await ready(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  assert.equal(await page.evaluate(() => BankCloud.identity.userId), account.id);
  return page;
}

async function sync(page) {
  await page.waitForFunction(() => !BankCloud.store.running);
  await page.evaluate(() => BankCloud.retry());
  await page.waitForFunction(() => !BankCloud.store.running && !BankCloud.store.hasPending());
  assert.equal(await page.evaluate(() => Object.keys(BankCloud.store.errors).length), 0);
}

async function join(page, code) {
  await settings(page);
  await page.locator('#household-code').fill(code);
  page.once('dialog', dialog => dialog.accept());
  await page.locator('[data-a="cloudjoin"]').click();
}

async function download(page, action) {
  const [file] = await Promise.all([
    page.waitForEvent('download'), page.locator('[data-a="' + action + '"]').click()
  ]);
  try { return JSON.parse(await fs.readFile(await file.path(), 'utf8')); }
  finally { await file.delete(); }
}

async function setPortions(page, portions) {
  await settings(page);
  await page.locator('#s-dinner').fill(String(portions));
  await page.locator('[data-a="savesettings"]').click();
}

// Use the signed-in browser's ordinary API permissions. Queries must succeed
// for the caller's own rows, so an outage cannot count as an isolation pass.
async function checkAccess(page, household, otherUser, isMember) {
  const result = await page.evaluate(async ({household, otherUser, isMember}) => {
    const {identity} = BankCloud;
    const {url, publishableKey} = BANK_CONFIG;
    const session = JSON.parse(localStorage.getItem('in-the-bank:auth:v1'));
    async function rows(table, field, id, update) {
      const res = await fetch(url + '/rest/v1/' + table + '?' + field + '=eq.' + id + '&select=revision', {
        method:update ? 'PATCH' : 'GET',
        headers:{apikey:publishableKey, Authorization:'Bearer ' + session.access_token,
          Prefer:'return=representation', 'Content-Type':'application/json'},
        body:update ? JSON.stringify({revision:1}) : undefined
      });
      if (!res.ok) throw Error('Unexpected access check status ' + res.status);
      return (await res.json()).length;
    }
    const privateRows = id => rows('itb_wellness_state','user_id',id);
    const sharedRows = id => rows('itb_household_state','household_id',id);
    return [
      await privateRows(identity.userId), await sharedRows(identity.householdId),
      await privateRows(otherUser), await sharedRows(household),
      await rows('itb_wellness_state','user_id',otherUser,true),
      isMember ? 0 : await rows('itb_household_state','household_id',household,true)
    ];
  }, {household, otherUser, isMember});
  assert.deepEqual(result, [1,1,0,isMember ? 1 : 0,0,0]);
}

async function household(browser, url, accounts, phase, upgrade, hosted) {
  phase('Sign in to three independent profiles');
  const [owner, member, outsider] = await Promise.all(accounts.map(a => signIn(browser,url,a)));
  const home = p => p.evaluate(() => BankCloud.identity.householdId);
  const homes = await Promise.all([owner,member,outsider].map(home));
  assert.equal(new Set(homes).size, hosted ? 2 : 3);
  assert.notEqual(homes[0],homes[1]);
  assert.notEqual(homes[0],homes[2]);
  await settings(owner);
  await owner.locator('[data-a="cloudinvite"]').click();
  const code = await owner.locator('#modal textarea').inputValue();
  await close(owner);
  phase('Join once and reject a replay from the outsider');
  await join(member,code);
  await member.waitForFunction(id => globalThis.BankCloud?.identity.householdId === id, homes[0]);
  await ready(member);
  await join(outsider,code);
  await outsider.locator('#toast').filter({hasText:'Invalid or expired invite'}).waitFor();
  await outsider.reload();
  await ready(outsider);
  assert.equal(await home(outsider),homes[2]);
  await checkAccess(outsider,homes[0],accounts[0].id,false);

  phase('Swap dinners across weeks and recalculate lunch');
  await nav(owner,'plan');
  await owner.locator('[data-dinner-handle][data-i="0"]').click();
  await owner.locator('#dinner-destination').selectOption('9');
  await owner.locator('[data-a="confirmdinnermove"]').click();
  await sync(owner);
  await sync(member);
  await nav(member,'today');
  assert.match(await member.locator('.tomorrow').innerText(), /backup/i);
  const meals = await member.evaluate(() => BankCloud.store.parts.household.data.meals);
  assert.equal(meals['2026-11-29'].dinner,'d2');
  assert.equal(meals['2026-12-08'].dinner,'d0');

  phase('Sync purchases, shopping status and prep back to the owner');
  await nav(member,'shop');
  const purchase = member.locator('[data-change="purchase"]').first();
  const key = await purchase.getAttribute('data-k');
  await purchase.check();
  await member.locator('[data-v="ordered"][data-a="shoppingstatus"]').click();
  await nav(member,'cook');
  await member.locator('[data-a="cookview"][data-v="prep"]').click();
  await member.locator('[data-change="prep"]').first().check();
  await sync(member);
  await sync(owner);
  await nav(owner,'shop');
  assert.ok(await owner.locator('[data-change="purchase"]').evaluateAll((els,k) => els.some(el => el.dataset.k===k && el.checked),key));
  assert.equal(await owner.locator('[data-v="ordered"][data-a="shoppingstatus"]').getAttribute('aria-pressed'),'true');
  await nav(owner,'cook');
  await owner.locator('[data-a="cookview"][data-v="prep"]').click();
  assert.ok(await owner.locator('[data-change="prep"]').first().isChecked());

  phase('Keep check-ins private across reloads, exports and authenticated API reads');
  const markers = [randomUUID(),randomUUID()];
  for (const [i,page] of [owner,member].entries()) {
    await nav(page,'progress');
    await page.locator('.custom-note summary').click();
    await page.locator('#notes').fill(markers[i]);
    await sync(page);
  }
  for (const [i,page] of [owner,member].entries()) {
    await page.reload();
    await ready(page);
    await checkAccess(page,homes[0],accounts[1-i].id,true);
    await nav(page,'progress');
    assert.equal(await page.locator('#notes').inputValue(),markers[i]);
    await settings(page);
    const data = await download(page,'export');
    for (const field of ['bank','journal','experiments']) assert.ok(!(field in data));
    for (const marker of markers) assert.ok(!JSON.stringify(data).includes(marker));
    const backup = JSON.stringify(await download(page,'privateexport'));
    assert.ok(backup.includes(markers[i]) && !backup.includes(markers[1-i]));
    await close(page);
  }
  phase('Advance the plan while banking progress only for the owner');
  await nav(owner,'today');
  await owner.locator('[data-a="complete"][data-i="0"]').click();
  await sync(owner);
  await sync(member);
  assert.equal(await member.locator('#program-day').innerText(),'Day 02 / 26');
  assert.equal(await member.evaluate(() => !!BankCloud.store.parts.wellness.data.bank['2026-11-29']),false);
  assert.equal(await owner.evaluate(() => BankCloud.store.parts.wellness.data.bank['2026-11-29']),true);

  phase('Retain an offline edit through reload and a conflicting online edit');
  await owner.context().setOffline(true);
  await setPortions(owner,5);
  await owner.reload();
  await ready(owner);
  await owner.waitForFunction(() => BankCloud.store.parts.household.dirty);
  await setPortions(member,3);
  await sync(member);
  await owner.context().setOffline(false);
  await owner.locator('#app-status').filter({hasText:'Changes conflict'}).waitFor();
  phase('Update the cached shell without losing an unresolved edit');
  upgrade();
  await owner.evaluate(async () => (await navigator.serviceWorker.ready).update());
  await Promise.all([
    owner.waitForEvent('load'), owner.locator('[data-a="swupdate"]').click()
  ]);
  await ready(owner);
  await owner.locator('#app-status').filter({hasText:'Changes conflict'}).waitFor();
  assert.ok(await owner.evaluate(async () => {
    const names = await caches.keys();
    const urls = (await Promise.all(names.map(async n => (await caches.open(n)).keys()))).flat();
    return names.length===1 && !names[0].endsWith('-previous') && urls.length > 0 &&
      urls.every(r => new URL(r.url).origin === location.origin);
  }));
  await settings(owner);
  assert.equal((await download(owner,'export')).dinner,5);
  phase('Resolve explicitly and verify the server value in a new session');
  owner.once('dialog', d => d.accept());
  await owner.locator('[data-a="cloudserver"]').click();
  await owner.waitForFunction(() => !BankCloud.store.hasPending() && BankCloud.store.parts.household.data.dinner===3);
  await sync(owner);
  const fresh = await signIn(browser,url,accounts[0]);
  await settings(fresh);
  assert.equal(await fresh.locator('#s-dinner').inputValue(),'3');
  assert.equal(await fresh.locator('#program-day').innerText(),'Day 02 / 26');
  await close(fresh);

  phase('Deny stale membership after the member joins another household');
  const second = await signIn(browser,url,accounts[1]);
  await settings(outsider);
  await outsider.locator('[data-a="cloudinvite"]').click();
  const nextInvite = await outsider.locator('#modal textarea').inputValue();
  await join(second,nextInvite);
  await second.waitForFunction(id => globalThis.BankCloud?.identity.householdId === id, homes[2]);
  await ready(second);
  // The original member still has a valid session and the old household on screen.
  // Exercise server authorization with that session before reloading its identity.
  await member.evaluate(() => BankCloud.retry());
  await member.locator('#app-status').filter({hasText:'Cannot refresh household'}).waitFor();
  await setPortions(member,7);
  await member.waitForFunction(() => BankCloud.store.parts.household.dirty);
  await member.evaluate(() => BankCloud.retry());
  await member.waitForFunction(() => BankCloud.store.conflicts.household || BankCloud.store.errors.household);
  await sync(fresh);
  assert.equal(await fresh.evaluate(() => BankCloud.store.parts.household.data.dinner),3);
  await member.reload();
  await ready(member);
  assert.equal(await home(member),homes[2]);
  await checkAccess(member,homes[0],accounts[0].id,false);
  assert.equal(await member.evaluate(() => BankCloud.store.parts.household.data.dinner),2);

  phase('Lock a previously authenticated offline profile after session expiry');
  await fresh.context().setOffline(true);
  await fresh.clock.install({time:new Date(Date.now()+86400000)});
  await fresh.reload();
  await fresh.waitForFunction(() => document.querySelector('#auth-submit') &&
    document.querySelector('#auth-message')?.textContent.length > 0);
  assert.equal(await fresh.locator('#nav button').count(),0);
}
module.exports = {household};
