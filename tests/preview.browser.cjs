'use strict';
// Reproduce an older preview process rejecting newly allowlisted shell modules.
// All server files, browser state and records below are disposable/synthetic.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const net=require('node:net');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {chromium}=require('playwright');
const {build}=require('../scripts/build.cjs');

(async()=>{
 const fixture=await fs.mkdtemp(path.join(os.tmpdir(),'bank-preview-watch-'));
 let child,browser,output='',pending='',urls=[],listeners=[];
 function listening(after){
  if(urls.length>after)return Promise.resolve(urls[after]);
  return new Promise((resolve,reject)=>{
   const waiter={after,resolve,reject};listeners.push(waiter);
   waiter.timer=setTimeout(()=>{listeners=listeners.filter(w=>w!==waiter);reject(Error('Preview did not start/restart: '+output))},15000);
  });
 }
 try{
  await fs.mkdir(path.join(fixture,'scripts'));
  for(const file of ['scripts/serve.cjs','scripts/config.cjs','artworks.js','package.json'])await fs.copyFile(path.resolve(__dirname,'..',file),path.join(fixture,file));
  const source=await fs.readFile(path.resolve(__dirname,'../scripts/build.cjs'),'utf8');
  const stale=source.replace("'plan-drag.js',",'').replace("'pwa.js',",'');
  assert.notEqual(stale,source);
  await fs.writeFile(path.join(fixture,'scripts/build.cjs'),stale);
  build(path.join(fixture,'dist'),{config:{url:'https://synthetic.supabase.co',publishableKey:'sb_publishable_synthetic'}});
  // The watcher must restart on the same origin so existing device data stays available.
  const reservation=net.createServer();await new Promise(resolve=>reservation.listen(0,'127.0.0.1',resolve));
  const port=reservation.address().port;await new Promise(resolve=>reservation.close(resolve));
  child=spawn(process.platform==='win32'?'npm.cmd':'npm',['start'],{cwd:fixture,env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32'});
  child.stderr.on('data',chunk=>{output+=chunk});
  child.stdout.on('data',chunk=>{
   output+=chunk;pending+=chunk;
   while(pending.includes('\n')){
    const end=pending.indexOf('\n'),line=pending.slice(0,end);pending=pending.slice(end+1);
    const match=line.match(/Open (http:\/\/localhost:\d+\/in-the-bank\/)/);
    if(match){urls.push(match[1]);for(const waiter of [...listeners])if(urls.length>waiter.after){clearTimeout(waiter.timer);listeners=listeners.filter(w=>w!==waiter);waiter.resolve(urls[waiter.after])}}
   }
  });
  const url=await listening(0);
  browser=await chromium.launch({channel:'chromium'});
  const context=await browser.newContext({viewport:{width:390,height:760},timezoneId:'America/Denver'});
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url);
  assert.ok(errors.includes('BankShell is not defined'),'The old allowlist reproduces the blank-page failure');
  assert.equal(await page.locator('#app').innerText(),'');
  for(const file of ['pwa.js','plan-drag.js'])assert.equal((await page.request.get(url+file)).status(),404);
  const sentinel=JSON.stringify({bank:{},journal:{'2026-11-29':{Notes:'Synthetic recovery sentinel'}},experiments:[]});
  await page.evaluate(value=>localStorage.setItem('in-the-bank:private:v1',value),sentinel);
  await fs.mkdir(path.resolve(__dirname,'../test-results'),{recursive:true});
  await page.screenshot({path:path.resolve(__dirname,'../test-results/preview-watch-before.png')});
  // Editing the imported allowlist must restart npm start without manual intervention.
  await fs.writeFile(path.join(fixture,'scripts/build.cjs'),source);
  assert.equal(await listening(1),url,'Restart retains the same origin');
  errors.length=0;await page.reload();await page.locator('#auth-submit').waitFor();
  await page.evaluate(async()=>{await navigator.serviceWorker.ready});
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  for(const file of ['pwa.js','plan-drag.js']){
   const response=await page.request.get(url+file);assert.equal(response.status(),200);
   assert.ok((await response.body()).equals(await fs.readFile(path.join(fixture,'dist',file))));
  }
  assert.equal(await page.evaluate(()=>localStorage.getItem('in-the-bank:private:v1')),sentinel);
  assert.equal(await page.locator('#nav button').count(),0,'Authentication remains required');
  assert.deepEqual(errors,[]);
  await page.screenshot({path:path.resolve(__dirname,'../test-results/preview-watch-after.png')});
  for(const pathname of ['.env.local','.git/config','README.md','tests/browser.cjs'])assert.equal((await page.request.get(url+pathname)).status(),404);
  await page.goto(new URL('/',url).href);await page.locator('#auth-submit').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS preview: npm start refreshes the allowlist, restores sign-in at root/project paths and preserves device records');
 }finally{
  listeners.forEach(w=>clearTimeout(w.timer));
  await browser?.close();
  if(child&&child.exitCode===null){
   const exited=once(child,'exit');
   if(process.platform==='win32')child.kill('SIGTERM');else process.kill(-child.pid,'SIGTERM');
   await exited;
  }
  await fs.rm(fixture,{recursive:true,force:true});
 }
})().catch(error=>{console.error(error);process.exitCode=1});
