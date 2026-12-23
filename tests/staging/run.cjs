'use strict';
const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const { chromium } = require('playwright');
const { build } = require('../../scripts/build.cjs');
const { createServer } = require('../../scripts/serve.cjs');
const { household, signIn } = require('./household.cjs');
const api = 'http://127.0.0.1:24321';
const url = 'http://127.0.0.1:3000/in-the-bank/';
const inbox = 'http://127.0.0.1:24324/api/v1/';
let step = 'start isolated stack';
function phase(name) {
  step = name;
  console.log('Testing ' + name);
}

async function mailLink(email, type) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const {messages} = await (await fetch(inbox + 'messages')).json();
    for (const msg of messages.filter(m => m.To.some(t => t.Address === email))) {
      const {HTML} = await (await fetch(inbox + 'message/' + msg.ID)).json();
      for (const [,href] of HTML.matchAll(/href="([^"]+)"/g)) {
        const link = new URL(href.replaceAll('&amp;', '&'));
        if (link.origin === api && link.pathname === '/auth/v1/verify' &&
            link.searchParams.get('type') === type && link.searchParams.get('redirect_to') === url) {
          return link.href;
        }
      }
    }
    await delay(500);
  }
  throw Error('No matching test mail');
}

async function register(browser, recover, prefix='itb-') {
  const page = await browser.newPage();
  page.setDefaultTimeout(20000);
  const email = prefix + randomUUID() + '@example.com';
  let password = randomUUID() + 'aB3!';
  await page.goto(url);
  await page.locator('[data-auth="signup"]').click();
  await page.locator('#auth-email').fill(email);
  await page.locator('#auth-password').fill(password);
  await page.locator('#auth-submit').click();
  await page.locator('#auth-result').waitFor();
  phase('Confirm signup through the isolated inbox');
  await page.goto(await mailLink(email,'signup'));
  // The program fixture starts without an active run. Its recovery screen
  // has no meal tabs until a validated household backup has been restored.
  if(prefix==='itb-program-')await page.getByText('No active program',{exact:true}).waitFor();
  else await page.locator('#nav button').first().waitFor();
  const id = await page.evaluate(() => BankCloud.identity.userId);
  if (recover) {
    phase('Recover the account and change its password');
    await page.locator('#settings').click();
    await page.locator('[data-a="cloudlogout"]').click();
    await page.locator('[data-auth="reset"]').waitFor();
    await page.locator('[data-auth="reset"]').click();
    await page.locator('#auth-email').fill(email);
    await page.locator('#auth-submit').click();
    await page.locator('#auth-result').waitFor();
    await page.goto(await mailLink(email,'recovery'));
    password = randomUUID() + 'aB3!';
    await page.locator('#new-password').fill(password);
    await page.locator('#recovery-form button').click();
    await page.locator('#nav button').first().waitFor();
  }
  await page.context().close();
  return {email,password,id};
}

// Commit one real conditional write but drop its response before the SDK
// receives it. A retry must verify the existing row, never increment it twice.
async function lostResponse(page,account,browser) {
  phase('Drop a committed grocery response and verify the retry');
  const before = await page.evaluate(()=>BankCloud.store.parts.household.revision);
  const filter = api+'/rest/v1/itb_household_state*';
  let committed = false;
  const intercept = async route=>{
    if (route.request().method()!=='PATCH' || committed) return route.continue();
    const response = await route.fetch();
    const rows = response.ok() ? await response.json() : null;
    committed = (Array.isArray(rows)?rows[0]:rows)?.revision===before+1;
    await route.abort('failed');
  };
  await page.route(filter,intercept);
  try {
    await page.locator('#nav [data-v="shop"]').click();
    await page.locator('#manualForm input').fill('Synthetic receipt check');
    await page.locator('#manualForm button').click();
    await page.waitForFunction(()=>BankCloud.store.errors.household && !BankCloud.store.running);
  } finally {
    await page.unroute(filter,intercept);
  }
  if (!committed) throw Error('The first write did not commit');
  await page.evaluate(()=>BankCloud.retry());
  await page.waitForFunction(()=>!BankCloud.store.running && !BankCloud.store.hasPending());
  const other = await signIn(browser,url,account);
  try {
    const saved = await other.evaluate(revision=>{
      const part=BankCloud.store.parts.household;
      return part.revision===revision+1 && part.data.manual[0]?.filter(item=>item==='Synthetic receipt check').length===1;
    },before);
    if (!saved) throw Error('Duplicate or missing grocery write');
    console.log('PASS committed write with missing response and exactly one revision change');
  } finally { await other.context().close(); }
}

async function run() {
  const hosted = process.argv.includes('--hosted') ? require('./hosted.cjs') : null;
  const publishableKey = hosted ? process.env.ITB_STAGING_PUBLISHABLE_KEY : process.env.ITB_LOCAL_KEY;
  if (!publishableKey?.startsWith('sb_publishable_')) throw Error('Missing test key');
  const dir = await fs.mkdtemp(join(tmpdir(),'itb-shell-'));
  let browser, server;
  try {
    // Always override build config. Never use the production .env file.
    const config = {url:hosted?.url || api,publishableKey};
    const candidate = build(join(dir,'candidate'),{config});
    let previous = true, deployed;
    server = createServer(candidate, (file,bytes) => {
      if (deployed) return deployed(file);
      if (file !== 'sw.js' || !previous) return bytes;
      return Buffer.from(bytes.toString().replace(/(const CACHE = [^`]*`[^`]+)`;/, '$1-previous`;'));
    });
    server.listen(3000,'127.0.0.1');
    await once(server,'listening');
    const {PATH,HOME,LANG,TMPDIR} = process.env;
    browser = await chromium.launch({env:{PATH,HOME,LANG,TMPDIR}});
    const test = accounts => household(browser,url,accounts,phase,() => { previous = false; }, Boolean(hosted));
    if (hosted) {
      await hosted.withAccounts(test,phase);
    } else {
      const accounts = [];
      for (let i=0; i<3; i++) {
        phase('Register a synthetic user');
        accounts.push(await register(browser,i===0));
      }
      await test(accounts);
      await require('./program.cjs')(browser,url,register,phase);
      // Only the disposable project uses the pinned previous build.
      phase('Build the deployed shell against the isolated API');
      const oldFile = require('../support/deployed-shell.cjs').deployedShell(dir,config);
      const {upgrade,verifySynced} = require('../support/shell-upgrade.cjs');
      // Use separate accounts and profiles. Both paths must pass on the first
      // attempt, including a normal reconnect without pressing Sync now.
      for (const automatic of [false,true]) {
        deployed = oldFile;
        const account = await register(browser,false);
        const page = await signIn(browser,url,account);
        const mode = automatic ? 'automatic reconnect' : 'explicit retry';
        await upgrade(page,{
          automatic, phase:label=>phase(mode+' / '+label), publishCandidate:()=>{deployed=null},
          offline:value=>page.context().setOffline(value)
        });
        await page.context().close();
        phase('Check the restored edits in a fresh Supabase session');
        const fresh = await signIn(browser,url,account);
        await verifySynced(fresh);
        if (automatic) await lostResponse(fresh,account,browser);
        await fresh.context().close();
        console.log('PASS offline upgrade from deployed shell with the real SDK / '+mode);
      }
    }
    console.log('PASS Level 2 household acceptance');
  } finally {
    await browser?.close();
    server?.close();
    await fs.rm(dir,{recursive:true,force:true});
  }
}

// Playwright call logs can contain passwords, invite codes or callback URLs.
run().catch(error => {
  console.error('FAIL ' + step + ' (' + error.name + ') at ' +
    (error.stack?.match(/(?:household|run|program|shell-upgrade|deployed-shell)\.cjs:\d+:\d+/)?.[0] || 'setup'));
  process.exitCode = 1;
});
