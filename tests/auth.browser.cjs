'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const {build}=require('../scripts/build.cjs');
const {createServer}=require('../scripts/serve.cjs');
const output=path.resolve(__dirname,'../test-results');
const cacheVersion=require('node:fs').readFileSync(path.resolve(__dirname,'../sw.js'),'utf8').match(/const CACHE = `\$\{PREFIX\}([^`]+)`;/)[1];
let legacyValidator=false,workerSuffix='';
// Replace only the SDK transport, never auth.js, app.js or sync.js. No live
// accounts, credentials or emails are created/sent by browser tests.
const sdkFixture=`
globalThis.Supabase={createClient(){
 const read=k=>JSON.parse(localStorage.getItem(k)||'null'),write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
 const uid=()=>localStorage.getItem('fixture:user')||'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 const home='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
 const session=()=>({user:{id:uid(),email:'synthetic@example.invalid'},expires_at:Math.floor(Date.now()/1000)+3600});
 let listener=()=>{};
 const key=k=>'fixture:server:'+k+':'+(k==='wellness'?uid():home);
 const record=k=>read(key(k))||{data:k==='household'?BankState.householdDefaults():BankState.privateDefaults(),revision:0};
 const client={auth:{
  onAuthStateChange(fn){listener=fn;if(localStorage.getItem('fixture:recovery'))queueMicrotask(()=>fn('PASSWORD_RECOVERY',session()));return {data:{subscription:{unsubscribe(){}}}}},
  async getSession(){return {data:{session:read('fixture:session')}}},
  async signInWithPassword({password}){if(password==='incorrect')return {error:{message:'Invalid login credentials'}};const s=session();write('fixture:session',s);listener('SIGNED_IN',s);return {data:{session:s}}},
  async signUp(){write('fixture:signup',true);if(localStorage.getItem('fixture:signup-error'))return {error:{message:'Sign-up is temporarily unavailable'}};return {data:{session:null}}},
  async resetPasswordForEmail(){write('fixture:reset',true);return {data:{}}},
  async updateUser(){localStorage.removeItem('fixture:recovery');return {data:{}}},
  async signOut(){localStorage.removeItem('fixture:session');listener('SIGNED_OUT',null);return {error:null}}
 },async rpc(name,args){
   if(name==='itb_bootstrap'){
    if(!navigator.onLine||localStorage.getItem('fixture:offline'))return {error:{message:'TypeError: Failed to fetch',code:''}};
    if(localStorage.getItem('fixture:deny'))return {error:{message:'Permission denied',code:'42501',status:403}};
    const h=record('household'),w=record('wellness');return {data:{household_id:home,role:'owner',household:h.data,household_revision:h.revision,wellness:w.data,wellness_revision:w.revision}};
   }
   if(name==='itb_program_write'){
    const {command,expected_revision}=args;
    if(localStorage.getItem('fixture:offline'))return {error:{message:'Failed to fetch'}};
    const kind=command.action==='private-save'?'wellness':'household',snapshot=record(kind);
    if(expected_revision!==snapshot.revision)return {error:{code:'40001',message:'Stale revision'}};
    const file=read('fixture:program');
    const run=file.runs.find(r=>r.runId===command.runId);
    if(command.action==='edit'){
     for(const w of command.weeks)run.weeks[run.weeks.findIndex(x=>x.id===w.id)]=w;
     write('fixture:program',file);
    }else if(command.action==='private-save'){
     const rows=(read('fixture:personal')||[]).filter(w=>w.user_id!==uid()||w.week_id!==command.week.id);
     write('fixture:personal',[...rows,{run_id:run.runId,user_id:uid(),week_id:command.week.id,data:command.week,revision:1}]);
    }else if(command.action==='settings')snapshot.data=command.household;
    else return {error:{message:'Unexpected command'}};
    write('fixture:program-writes',[...(read('fixture:program-writes')||[]),command.action]);
    snapshot.revision++;write(key(kind),snapshot);return {data:snapshot.revision};
   }
   if(name==='itb_create_invite')return {data:{code:'a'.repeat(64),expires_at:new Date(Date.now()+86400000).toISOString()}};
   return {data:home};
 },from(table){
   if(table.startsWith('itb_program_')||table==='itb_private_weeks'){
    const file=read('fixture:program');
    let rows=table==='itb_program_runs'?file.runs.map(r=>({household_id:home,run_id:r.runId,revision:r.revision,
     meta:r.meta,week_count:r.weekCount,archived_household:r.archive})):
     table==='itb_program_weeks'?file.runs.flatMap(r=>r.weeks.map((data,position)=>({household_id:home,run_id:r.runId,position,data,week_id:data.id,
      is_open:data.days.some(d=>!data.completed[r.runId+'/day/'+d.id])}))):
     table==='itb_private_weeks'?(read('fixture:personal')||[]):[];
    let columns,one=false;
    const query={select(c){columns=c.split(',');return query},order(){return query},
     eq(k,v){rows=rows.filter(r=>r[k]===v);return query},in(k,v){rows=rows.filter(r=>v.includes(r[k]));return query},
     single(){one=true;return query},range(i,j){rows=rows.slice(i,j+1);return query},limit(n){rows=rows.slice(0,n);return query},
     then(ok){const list=rows.map(r=>Object.fromEntries(columns.map(k=>{const [alias,path]=k.split(':data->');return [alias,path?r.data[path]:r[alias]]})));ok({data:one?list[0]:list})}};
    return query;
   }
   if(table==='itb_recipe_content')return {select(){return {async eq(){
    if(!navigator.onLine||localStorage.getItem('fixture:offline'))return {error:{message:'TypeError: Failed to fetch'}};
    if(localStorage.getItem('fixture:recipe-deny'))return {error:{message:'Permission denied',code:'42501',status:403}};
    return {data:read('fixture:recipes')||[]};
   }}}};
   const kind=table==='itb_household_state'?'household':'wellness';let changes,expected;
   const q={select(){return q},eq(col,v){if(col==='revision')expected=v;return q},update(v){changes=v;return q},async single(){return {data:record(kind)}},async maybeSingle(){if(!navigator.onLine||localStorage.getItem('fixture:offline'))return {error:{message:'offline'}};const before=record(kind);if(before.revision!==expected)return {data:null};write(key(kind),{data:changes.data,revision:changes.revision});return {data:{revision:changes.revision}}}};return q;
 }};globalThis.testClient=client;return client;
}};`;
const check=async(name,fn)=>{await fn();console.log('PASS '+name)};
const signIn=async page=>{await page.locator('#auth-email').fill('synthetic@example.invalid');await page.locator('#auth-password').fill('synthetic-password');await page.locator('#auth-submit').click();await page.locator('#nav button').first().waitFor()};
(async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bank-auth-'));
 const config={url:'https://synthetic.supabase.co',publishableKey:'sb_publishable_synthetic'};
 let deployed=false;
 const oldFile=require('./support/deployed-shell.cjs').deployedShell(dir,config);
 const server=createServer(build(path.join(dir,'candidate'),{config}), (file,bytes)=>{
  if(file==='vendor/supabase.js')return Buffer.from(sdkFixture);
  if(deployed)return oldFile(file);
  if(file==='engine.js'&&legacyValidator)return Buffer.from(bytes.toString().replace('![1, 2, 3].includes(s.version)','![1].includes(s.version)'));
  if(file==='sw.js'&&workerSuffix)return Buffer.from(bytes.toString().replace(cacheVersion,cacheVersion+workerSuffix));
  return bytes;
 });
 try{
  await fs.mkdir(output,{recursive:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const port=server.address().port,url='http://127.0.0.1:'+port+'/in-the-bank/';
  for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
   const browser=await type.launch(name==='chromium'?{channel:'chromium'}:{});
   try{
    for(const pathname of ['/','/in-the-bank/'])for(const mixed of [false,true]){
     const label=name+' '+pathname+' deployed upgrade '+(mixed?'mixed tabs':'pending edits');
     await check(label,async()=>{
      const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      try{
       deployed=true;
       const p=await c.newPage();
       p.setDefaultTimeout(15000);
       await p.goto('http://127.0.0.1:'+port+pathname);await signIn(p);
       await require('./support/shell-upgrade.cjs').upgrade(p,{
        mixed,phase:step=>console.log(label+' / '+step),publishCandidate:()=>{deployed=false},
        offline:value=>p.evaluate(v=>v?localStorage.setItem('fixture:offline','yes'):localStorage.removeItem('fixture:offline'),value)
       });
      }finally{deployed=false;await c.close()}
     });
    }
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'America/Denver'});
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);await page.locator('#auth-submit').waitFor();
    await check(name+': public sign-in gates application and previous device data',async()=>{
     await page.evaluate(()=>localStorage.setItem('in-the-bank:private:v1',JSON.stringify({bank:{},journal:{'2026-11-29':{Notes:'Synthetic legacy private note'}},experiments:[]})));
     await page.reload();await page.locator('#auth-submit').waitFor();assert.equal(await page.locator('script[src="./app.js"]').count(),0);assert.equal(await page.locator('#nav button').count(),0);assert.ok(!await page.locator('body').innerText().then(t=>t.includes('legacy private note')));
     for(const width of [320,375,390,430]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
     await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.join(output,name+'-signin.png'),fullPage:true});
    });
    await check(name+': failed login stays locked; registration errors preserve a usable form',async()=>{
     await page.locator('#auth-email').fill('synthetic@example.invalid');await page.locator('#auth-password').fill('incorrect');await page.locator('#auth-submit').click();await page.getByText('Invalid login credentials',{exact:true}).waitFor();assert.equal(await page.locator('#nav button').count(),0);
     await page.getByRole('button',{name:'Create an account',exact:true}).click();await page.locator('#auth-email').fill('synthetic@example.invalid');await page.locator('#auth-password').fill('synthetic-password');await page.evaluate(()=>localStorage.setItem('fixture:signup-error','yes'));await page.locator('#auth-submit').click();await page.getByText('Sign-up is temporarily unavailable',{exact:true}).waitFor();assert.ok(await page.locator('#auth-submit').isEnabled());assert.equal(await page.locator('#auth-result').count(),0);await page.evaluate(()=>localStorage.removeItem('fixture:signup-error'));
    });
    await check(name+': registration and recovery replace the form with visible, focused next steps',async()=>{
     await page.locator('#auth-submit').click();await page.getByRole('heading',{name:'Check your email',exact:true}).waitFor();assert.equal(await page.locator('#auth-password').count(),0);assert.equal(await page.locator('#auth-email').count(),0);assert.equal(await page.evaluate(()=>document.activeElement.id),'auth-result');
     const bounds=await page.locator('#auth-result').boundingBox();assert.ok(bounds.y>=0&&bounds.y+bounds.height<=844);
     assert.ok((await page.locator('.auth-card [role="status"]').innerText()).includes('confirmation link'));await page.screenshot({path:path.join(output,name+'-registration-success.png'),fullPage:false});
     await page.getByRole('button',{name:'Back to sign in',exact:true}).click();assert.equal(await page.locator('#auth-password').inputValue(),'');assert.equal(await page.locator('#auth-email').inputValue(),'synthetic@example.invalid');
     await page.getByRole('button',{name:'Forgot password?',exact:true}).click();await page.locator('#auth-email').fill('synthetic@example.invalid');await page.locator('#auth-submit').click();await page.getByRole('heading',{name:'Check your email',exact:true}).waitFor();assert.equal(await page.locator('form').count(),0);assert.ok((await page.locator('.auth-card [role="status"]').innerText()).includes('If an account exists'));await page.getByRole('button',{name:'Back to sign in',exact:true}).click();
    });
    await check(name+': authenticated app separates household and private sync; old data imports explicitly',async()=>{
     await signIn(page);assert.equal(await page.evaluate(()=>BankCloud.store.parts.wellness.data.journal['2026-11-29']),undefined);
     await page.getByRole('button',{name:'Settings',exact:true}).click();
     page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Import previous private check-ins',exact:true}).click();await page.evaluate(()=>BankCloud.retry());
     assert.equal(await page.evaluate(()=>BankCloud.store.parts.wellness.data.journal['2026-11-29'].Notes),'Synthetic legacy private note');
     assert.ok(await page.evaluate(()=>localStorage.getItem('in-the-bank:private:v1')));assert.ok(!await page.evaluate(()=>JSON.stringify(BankCloud.store.parts.household.data).includes('private note')));
     await page.getByRole('button',{name:'Create household invite code',exact:true}).click();assert.equal((await page.locator('#modal textarea').inputValue()).length,64);await page.getByRole('button',{name:'Close',exact:true}).click();
     await page.evaluate(async()=>{await navigator.serviceWorker.ready});await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    });
    await check(name+': valid cached session reopens offline and detects a concurrent edit on reconnect',async()=>{
     // WebKit's protocol offline toggle can fail navigation internally. Stop the
     // preview server instead, proving the cached shell works with no server.
     if(name==='webkit'){await page.evaluate(()=>localStorage.setItem('fixture:offline','yes'));await new Promise(resolve=>server.close(resolve))}else await context.setOffline(true);
     await page.reload();await page.locator('#nav button').first().waitFor();
     await page.getByRole('button',{name:'Settings',exact:true}).click();await page.locator('#s-dinner').fill('5');await page.getByRole('button',{name:'Save portions',exact:true}).click();
     await page.evaluate(()=>{const k='fixture:server:household:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';localStorage.setItem(k,JSON.stringify({data:{...BankState.householdDefaults(),dinner:3},revision:1}))});
     if(name==='webkit'){await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));await page.evaluate(()=>localStorage.removeItem('fixture:offline'))}else await context.setOffline(false);
     await page.evaluate(()=>BankCloud.retry());await page.waitForFunction(()=>BankCloud.store.conflicts.household);assert.equal(await page.evaluate(()=>BankCloud.store.parts.household.data.dinner),5);
     await page.getByRole('button',{name:'Settings',exact:true}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Load server version',exact:true}).click();await page.waitForFunction(()=>BankCloud.store.parts.household.data.dinner===3);await page.getByRole('button',{name:'Close',exact:true}).click();
    });
    await check(name+': authorization failure refuses cached fallback and session expiry locks the app',async()=>{
     await page.evaluate(()=>localStorage.setItem('fixture:deny','yes'));await page.reload();await page.getByText('Could not load your household: Permission denied',{exact:true}).waitFor();assert.equal(await page.locator('#nav button').count(),0);
     await page.evaluate(()=>{localStorage.removeItem('fixture:deny');const s=JSON.parse(localStorage.getItem('fixture:session'));s.expires_at=1;localStorage.setItem('fixture:session',JSON.stringify(s))});await page.reload();await page.getByText('Your session has expired. Connect and sign in again.',{exact:true}).waitFor();assert.equal(await page.locator('#nav button').count(),0);
    });
    await check(name+': sign-out locks immediately; a second account gets its own private records',async()=>{
     await signIn(page);await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.locator('#auth-submit').waitFor();assert.equal(await page.locator('#nav button').count(),0);
     await page.evaluate(()=>localStorage.setItem('fixture:user','cccccccc-cccc-4ccc-8ccc-cccccccccccc'));await signIn(page);assert.deepEqual(await page.evaluate(()=>BankCloud.store.parts.wellness.data.journal),{});assert.ok((await page.evaluate(()=>BankCloud.keys.wellness)).includes('cccccccc'));assert.deepEqual(errors,[]);
    });
    await context.close();
    await check(name+': sign-in offers a shell update when a cached validator rejects newer household data',async()=>{
     const {household,recipes,dinners}=require('./helpers.cjs');
     const shared=require('../engine.js').createEngine(recipes,dinners).setShoppingStatus(household(),0,'done');
     const pending=JSON.stringify({household:{data:{...shared,dinner:5},revision:0,dirty:true},wellness:{data:{bank:{},journal:{'2026-11-29':{Notes:'Synthetic pending private note'}},experiments:[]},revision:0,dirty:true}});
     for(const pathname of ['/','/in-the-bank/']){
      legacyValidator=true;workerSuffix='-legacy-login';
      const c=await browser.newContext({viewport:{width:320,height:844},isMobile:true,hasTouch:true});
      try{
       await c.addInitScript(({shared,pending})=>{
        if(localStorage.getItem('fixture:seeded'))return;
        localStorage.setItem('fixture:seeded','yes');
        localStorage.setItem('fixture:server:household:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',JSON.stringify({data:shared,revision:1}));
        localStorage.setItem('in-the-bank:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:pending',pending);
        localStorage.setItem('in-the-bank:private:v1','synthetic legacy backup');
       },{shared,pending});
       const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
       await p.goto('http://127.0.0.1:'+port+pathname);
       await p.locator('#auth-email').fill('synthetic@example.invalid');await p.locator('#auth-password').fill('synthetic-password');await p.locator('#auth-submit').click();
       await p.getByText('The server returned an invalid household record. Existing local data has been kept.',{exact:true}).waitFor();
       assert.equal(await p.locator('#nav button').count(),0);
       await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
       await p.reload();await p.getByText('The server returned an invalid household record. Existing local data has been kept.',{exact:true}).waitFor();
       assert.equal(await p.evaluate(()=>localStorage.getItem('in-the-bank:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb:pending')),pending);
       legacyValidator=false;workerSuffix='-login-fixed';
       await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update()});
       const update=p.getByRole('link',{name:'reload to update',exact:true});await update.waitFor();
       assert.ok((await update.boundingBox()).height>=44);
       assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
       await update.focus();await p.screenshot({path:path.join(output,name+'-login-update'+(pathname==='/'?'-root':'')+'.png')});
       await update.press('Enter');await p.locator('#nav button').first().waitFor();
       assert.equal(await p.evaluate(()=>BankCloud.store.parts.household.data.version),3);
       assert.equal(await p.evaluate(()=>BankCloud.store.parts.household.data.dinner),5);
       assert.equal(await p.evaluate(()=>BankCloud.store.conflicts.household),true);
       assert.equal(await p.evaluate(()=>BankCloud.store.parts.wellness.data.journal['2026-11-29'].Notes),'Synthetic pending private note');
       assert.equal(await p.evaluate(()=>localStorage.getItem('in-the-bank:private:v1')),'synthetic legacy backup');
       assert.deepEqual(errors,[]);
      }finally{legacyValidator=false;workerSuffix='';await c.close()}
     }
    });
    await check(name+': upgraded program restores pending work across a worker update and locks revoked access',async()=>{
     const {fixture,home,userId}=require('./support/program-fixture.cjs');
     const {file,state}=fixture();
     const c=await browser.newContext({viewport:{width:320,height:844},isMobile:true,hasTouch:true});
     workerSuffix='-window-before';
     try{
      const p=await c.newPage(),errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(url);
      await p.evaluate(({home,userId,file,state})=>{
       localStorage.setItem('fixture:program',JSON.stringify(file));
       localStorage.setItem('fixture:server:household:'+home,JSON.stringify({data:state.data.household,revision:3}));
       localStorage.setItem('fixture:server:wellness:'+userId,JSON.stringify({data:state.data.wellness,revision:2}));
       localStorage.setItem('in-the-bank:'+userId+':'+home+':pending',JSON.stringify({
        household:{data:{...BankState.householdDefaults(),dinner:7},revision:0,dirty:true},
        wellness:{data:BankState.privateDefaults(),revision:0,dirty:false}
       }));
      },{file,state,home,userId});
      await signIn(p);
      await p.locator('#program-day').filter({hasText:'Day 27 / 33'}).waitFor();
      await p.waitForFunction(()=>!!navigator.serviceWorker.controller&&!BankCloud.store.running);
      assert.equal(await p.evaluate(()=>BankCloud.store.view.run.weeks.length),2);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await p.locator('#app-status').filter({hasText:'legacy/'}).waitFor();
      await p.locator('#settings').click();await p.locator('[data-a=backups]').click();
      await p.getByText('Export device recovery copy',{exact:true}).waitFor();
      p.once('dialog',d=>d.accept());
      await p.getByText('Load server version',{exact:true}).click();
      await p.waitForFunction(()=>!BankCloud.store.hasPending());
      // Preview and cancel, then reject a private field before any write.
      const upload=value=>p.locator('#restore-program').setInputFiles({
       name:'household.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
      let preview='';
      p.once('dialog',async d=>{preview=d.message();await d.dismiss()});
      await upload(file);
      await p.waitForFunction(()=>document.querySelector('#restore-program')?.files.length===0);
      assert.match(preview,/2 programs · 9 weeks · 59 days/);
      await upload({...file,journal:{}});
      await p.locator('#app-status').filter({hasText:'complete household backup'}).waitFor();
      assert.equal(await p.evaluate(()=>localStorage.getItem('fixture:program-writes')),null);
      await p.getByRole('button',{name:'Close',exact:true}).click();
      await p.evaluate(()=>localStorage.setItem('fixture:offline','yes'));
      await p.locator('[data-a=complete][data-i="26"]').click();
      await p.waitForFunction(()=>BankCloud.store.pending.household.length===1&&BankCloud.store.pending.wellness.length===1);
      workerSuffix='-window-after';
      await p.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
      await Promise.all([p.waitForEvent('load'),p.locator('[data-a="swupdate"]').click()]);
      await p.locator('#program-day').filter({hasText:'Day 28 / 33'}).waitFor();
      await p.locator('#nav [data-v=plan]').click();
      await p.locator('.day[data-i="26"]').click();
      await p.getByRole('button',{name:'Reopen Day 27'}).waitFor();
      await p.locator('#nav [data-v=progress]').click();
      await p.getByText('Remove from my bank',{exact:true}).waitFor();
      await p.evaluate(()=>{localStorage.removeItem('fixture:offline');return BankCloud.retry()});
      await p.waitForFunction(()=>!BankCloud.store.hasPending());
      assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('fixture:program-writes'))),['edit','private-save']);
      await p.reload();await p.locator('#nav [data-v=progress]').click();
      await p.locator('#journalDate').selectOption('26');
      await p.getByText('Remove from my bank',{exact:true}).waitFor();
      await p.evaluate(()=>{localStorage.setItem('fixture:deny','yes');return BankCloud.retry()});
      await p.locator('#auth-message').filter({hasText:'access changed or expired'}).waitFor();
      assert.equal(await p.locator('#nav button').count(),0);
      await p.evaluate(()=>localStorage.setItem('fixture:offline','yes'));
      await p.reload();
      await p.locator('#auth-message').filter({hasText:'Connect to load'}).waitFor();
      assert.deepEqual(errors,[]);
     }finally{workerSuffix='';await c.close()}
    });
    await check(name+': dynamic program navigation, touch, keyboard and partner updates',async()=>{
     await require('./support/program-views.cjs')(browser,port,signIn,name);
    });
    await check(name+': an idle tab and a worker update preserve offline portions and a private check-in',async()=>{
     workerSuffix='-before-drafts';
     const c=await browser.newContext({viewport:{width:375,height:844},isMobile:true,hasTouch:true});
     try{
      const editor=await c.newPage();
      await editor.goto(url);await signIn(editor);
      await editor.waitForFunction(()=>!!navigator.serviceWorker.controller);
      const idle=await c.newPage();
      await idle.goto(url);await idle.locator('#nav button').first().waitFor();
      // Keep loopback online for the worker update. Only the SDK is offline.
      await editor.bringToFront();
      await editor.evaluate(()=>localStorage.setItem('fixture:offline','yes'));
      await editor.locator('#settings').click();
      await editor.locator('#s-dinner').fill('5');
      await editor.locator('[data-a="savesettings"]').click();
      await editor.locator('#nav [data-v="progress"]').click();
      await editor.locator('.custom-note summary').click();
      await editor.locator('#notes').fill('synthetic tab edit');
      await editor.evaluate(()=>BankCloud.retry());
      await editor.waitForFunction(()=>BankCloud.store.parts.household.dirty&&BankCloud.store.parts.wellness.dirty);
      await editor.close();
      await idle.bringToFront();
      await idle.evaluate(()=>BankCloud.retry());
      workerSuffix='-after-drafts';
      await idle.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
      await Promise.all([idle.waitForEvent('load'),idle.locator('[data-a="swupdate"]').click()]);
      await idle.locator('#nav button').first().waitFor();
      const read=()=>idle.evaluate(()=>{
       const {household,wellness}=BankCloud.store.parts;
       return [household.data.dinner,wellness.data.journal['2026-11-29']?.Notes,household.dirty,wellness.dirty];
      });
      assert.deepEqual(await read(),[5,'synthetic tab edit',true,true]);
      await idle.waitForFunction(()=>!BankCloud.store.running);
      await idle.evaluate(()=>{localStorage.removeItem('fixture:offline');return BankCloud.retry()});
      await idle.waitForFunction(()=>!BankCloud.store.hasPending());
      await idle.reload();await idle.locator('#nav button').first().waitFor();
      assert.deepEqual(await read(),[5,'synthetic tab edit',false,false]);
     }finally{workerSuffix='';await c.close()}
    });
    await check(name+': shared completion and shopping refresh while private banking stays separate',async()=>{
     const c=await browser.newContext({viewport:{width:320,height:844},isMobile:true,hasTouch:true});
     try{
      const p=await c.newPage();await p.goto(url);await signIn(p);
      await p.locator('[data-a="complete"][data-i="0"]').click();
      await p.evaluate(()=>BankCloud.retry());
      assert.equal(await p.locator('#program-day').innerText(),'Day 02 / 26');
      assert.equal(await p.evaluate(()=>BankCloud.store.parts.household.data.completed['2026-11-29']),true);
      await p.evaluate(()=>{
       const k='fixture:server:household:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
       const remote=JSON.parse(localStorage.getItem(k));
       remote.data=BankEngine.togglePlanDay(remote.data,1);remote.revision++;
       localStorage.setItem(k,JSON.stringify(remote));
      });
      await p.evaluate(()=>BankCloud.store.pull());
      assert.equal(await p.locator('#program-day').innerText(),'Day 03 / 26');
      await p.locator('#nav [data-v="shop"]').click();await p.locator('[data-v="ordered"][data-a="shoppingstatus"]').click();await p.evaluate(()=>BankCloud.retry());
      await p.evaluate(()=>{
       const k='fixture:server:household:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',r=JSON.parse(localStorage.getItem(k));
       r.data=engine.setShoppingStatus(r.data,0,'done');r.revision++;localStorage.setItem(k,JSON.stringify(r));
      });
      await p.evaluate(()=>BankCloud.store.pull());
      assert.equal(await p.locator('[data-v="done"][data-a="shoppingstatus"]').getAttribute('aria-pressed'),'true');
      const bank=await p.evaluate(()=>BankCloud.store.parts.wellness.data.bank);
      assert.deepEqual(bank,{'2026-11-29':true});
      await p.reload();await p.locator('#nav button').first().waitFor();
      assert.equal(await p.locator('#program-day').innerText(),'Day 03 / 26');
     }finally{await c.close()}
    });
    await check(name+': dinner moves use the authenticated queue, retain private data and refuse stale destination choices',async()=>{
     const c=await browser.newContext({viewport:{width:320,height:844},isMobile:true,hasTouch:true});
     try{
      const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await signIn(p);
      const before=await p.evaluate(()=>structuredClone(BankCloud.store.parts.wellness));
      await p.locator('#nav [data-v="plan"]').click();
      await p.locator('[data-dinner-handle][data-i="0"]').click();await p.locator('#dinner-destination').selectOption('9');
      // Another member changes the plan while the destination picker is open.
      await p.evaluate(()=>{
       const k='fixture:server:household:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',r=JSON.parse(localStorage.getItem(k))||{data:BankState.householdDefaults(),revision:0};
       r.data=engine.moveDinner(r.data,0,1);r.revision++;localStorage.setItem(k,JSON.stringify(r));
      });
      await p.evaluate(()=>BankCloud.store.pull());
      await p.locator('[data-a="confirmdinnermove"]').click();
      assert.match(await p.locator('#toast').innerText(),/plan changed/);
      assert.equal(await p.evaluate(()=>BankCloud.store.parts.household.data.meals['2026-11-29'].dinner),'cakes');
      assert.equal(await p.evaluate(()=>BankCloud.store.parts.household.dirty),false);
      await p.evaluate(()=>localStorage.setItem('fixture:offline','yes'));
      await p.locator('[data-dinner-handle][data-i="0"]').click();await p.locator('#dinner-destination').selectOption('9');await p.locator('[data-a="confirmdinnermove"]').click();
      await p.evaluate(()=>BankCloud.retry());
      assert.equal(await p.evaluate(()=>BankCloud.store.parts.household.dirty),true);
      await p.reload();await p.locator('#nav button').first().waitFor();
      assert.equal(await p.evaluate(()=>BankCloud.store.parts.household.data.meals['2026-11-29'].dinner),'d2');
      assert.equal(await p.evaluate(()=>BankCloud.store.parts.household.data.meals['2026-12-08'].dinner),'cakes');
      assert.match(await p.locator('.tomorrow').innerText(),/Backup/i);
      await p.evaluate(()=>localStorage.removeItem('fixture:offline'));await p.evaluate(()=>BankCloud.retry());
      assert.equal(await p.evaluate(()=>BankCloud.store.parts.household.dirty),false);
      const remote=await p.evaluate(()=>JSON.parse(localStorage.getItem('fixture:server:household:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')));
      assert.equal(remote.data.meals['2026-11-29'].dinner,'d2');assert.equal(remote.data.meals['2026-12-08'].dinner,'cakes');assert.equal(remote.revision,2,'The dinner pair is written in one revision');
      assert.deepEqual(await p.evaluate(()=>BankCloud.store.parts.wellness),before);
      assert.deepEqual(errors,[]);
     }finally{await c.close()}
    });
    await check(name+': household recipe revisions show scaled pantry amounts, keep shopping fixed and reopen from the account cache',async()=>{
     const updates=require('../recipes/week-1-content.json');
     const rows=Object.entries(updates).map(([recipe_id,content])=>({recipe_id,content,revision:1}));
     const state={...require('./helpers.cjs').household(),lunch:2};
     const expected=require('../engine.js').createEngine(require('./helpers.cjs').recipes,require('./helpers.cjs').dinners).shoppingSignature(state,0);
     for(const pathname of ['/','/in-the-bank/']){
      const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      try{
       if(name==='chromium')await c.grantPermissions(['clipboard-read','clipboard-write']);
       await c.addInitScript(({rows,state})=>{
        if(!localStorage.getItem('fixture:recipes'))localStorage.setItem('fixture:recipes',JSON.stringify(rows));
        if(!localStorage.getItem('fixture:server:household:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'))localStorage.setItem('fixture:server:household:bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',JSON.stringify({data:state,revision:0}));
       },{rows,state});
       const p=await c.newPage();await p.goto('http://127.0.0.1:'+port+pathname);await signIn(p);
       assert.equal(await p.evaluate(()=>engine.shoppingSignature(BankCloud.store.parts.household.data,0)),expected);
       await p.getByRole('button',{name:'Open current day’s dinner',exact:true}).click();
       assert.equal(await p.locator('.serving-control b').innerText(),'4 servings');
       assert.equal(await p.locator('.cooking-ingredients [data-cook-ref="pantry:0"] b').innerText(),'2 tbsp');
       assert.equal(await p.locator('.cooking-ingredients [data-cook-ref="pantry:3"] b').innerText(),'1 tbsp');
       assert.match(await p.locator('.step-text').nth(1).innerText(),/medium heat/);
       await p.locator('.step-select').nth(4).click();
       assert.ok(await p.locator('.cooking-ingredients [data-cook-ref="pantry:3"]').evaluate(el=>el.classList.contains('is-current')));
       await p.getByRole('button',{name:'Increase servings',exact:true}).click();
       assert.equal(await p.locator('.cooking-ingredients [data-cook-ref="pantry:0"] b').innerText(),'2.5 tbsp');
       if(name==='chromium'){
        await p.getByRole('button',{name:'Copy complete recipe',exact:true}).click();
        const copy=await p.evaluate(()=>navigator.clipboard.readText());assert.match(copy,/Pantry \/ on hand:/);assert.match(copy,/1.25 tbsp lemon juice/);assert.match(copy,/2.5 cup dry lentils/);
       }
       for(const width of [320,375,390,430]){await p.setViewportSize({width,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
       await p.setViewportSize({width:390,height:844});await p.locator('[data-a="cooklayout"]').click();
       await p.setViewportSize({width:320,height:844});
       assert.ok(await p.locator('.ingredient-drawer').evaluate(el=>el.open));
       await p.locator('.step-select').nth(4).click();assert.ok(await p.locator('.ingredient-drawer [data-cook-ref="pantry:3"]').evaluate(el=>el.classList.contains('is-current')));
       await p.screenshot({path:path.join(output,name+'-revised-lentil-stew'+(pathname==='/'?'-root':'')+'.png'),fullPage:false});
       await p.getByRole('button',{name:'Close',exact:true}).click();
       await p.evaluate(()=>localStorage.setItem('fixture:offline','yes'));await p.reload();await p.locator('#nav button').first().waitFor();
       await p.getByRole('button',{name:'Open current day’s dinner',exact:true}).click();assert.ok(await p.locator('#modal').innerText().then(t=>t.includes('Pantry · lemon juice')));
       await p.evaluate(()=>{localStorage.removeItem('fixture:offline');localStorage.setItem('fixture:recipe-deny','yes')});await p.reload();await p.getByText('Could not load household recipes: Permission denied',{exact:true}).waitFor();assert.equal(await p.locator('#nav button').count(),0);
      }finally{await c.close()}
     }
    });
    const missing=await browser.newContext();await missing.route('**/config.js',r=>r.fulfill({contentType:'text/javascript',body:'globalThis.BANK_CONFIG=null;'}));const locked=await missing.newPage();await locked.goto(url);await check(name+': missing configuration exposes no functional sign-in or app',async()=>{await locked.getByRole('heading',{name:'Sign-in setup required',exact:true}).waitFor();assert.equal(await locked.locator('form').count(),0);assert.equal(await locked.locator('script[src="./app.js"]').count(),0)});await missing.close();
   }finally{await browser.close()}
  }
 }finally{await new Promise(resolve=>server.close(resolve));await fs.rm(dir,{recursive:true,force:true})}
})().catch(error=>{console.error(error);process.exitCode=1});
