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
const { household } = require('./household.cjs');
const api = 'http://127.0.0.1:54321';
const url = 'http://127.0.0.1:3000/in-the-bank/';
const inbox = 'http://127.0.0.1:54324/api/v1/';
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

async function register(browser, recover) {
  const page = await browser.newPage();
  page.setDefaultTimeout(20000);
  const email = 'itb-' + randomUUID() + '@example.com';
  let password = randomUUID() + 'aB3!';
  await page.goto(url);
  await page.locator('[data-auth="signup"]').click();
  await page.locator('#auth-email').fill(email);
  await page.locator('#auth-password').fill(password);
  await page.locator('#auth-submit').click();
  await page.locator('#auth-result').waitFor();
  phase('Confirm signup through the isolated inbox');
  await page.goto(await mailLink(email,'signup'));
  await page.locator('#nav button').first().waitFor();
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

async function run() {
  const publishableKey = process.env.ITB_LOCAL_KEY;
  if (!publishableKey?.startsWith('sb_publishable_')) throw Error('Missing local key');
  const dir = await fs.mkdtemp(join(tmpdir(),'itb-shell-'));
  let browser, server;
  try {
    // Always override build config. No production .env file or cloud endpoint.
    build(dir,{config:{url:api,publishableKey}});
    let previous = true;
    server = createServer(dir, (file,bytes) => {
      if (file !== 'sw.js' || !previous) return bytes;
      return Buffer.from(bytes.toString().replace(/(const CACHE = [^`]*`[^`]+)`;/, '$1-previous`;'));
    });
    server.listen(3000,'127.0.0.1');
    await once(server,'listening');
    browser = await chromium.launch();
    const accounts = [];
    for (let i=0; i<3; i++) {
      phase('Register a synthetic user');
      accounts.push(await register(browser,i===0));
    }
    await household(browser,url,accounts,phase,() => { previous = false; });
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
    (error.stack?.match(/(?:household|run)\.cjs:\d+:\d+/)?.[0] || 'setup'));
  process.exitCode = 1;
});
