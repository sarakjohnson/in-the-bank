(function(){
 'use strict';
 const el=id=>document.getElementById(id);
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const config=globalThis.BANK_CONFIG,engine=BankEngine.createEngine(RECIPES,DINNERS);
 let client,store,activeUser=null,booting=null,poll=null,loaded=false,recovery=false,expiresAt=0;
 let authMode='signin';
 function showAuth(message=''){
  document.body.classList.add('signed-out');el('nav').innerHTML='';el('program-day').textContent='';el('settings').disabled=true;
  if(el('modal').open)el('modal').close();
  BankShell.setMessages([]);
  if(!config?.url||!config?.publishableKey){el('app').innerHTML='<section class="card auth-card"><h2>Sign-in setup required</h2><p role="status">The app stays locked until deployment is configured.</p></section>';return;}
  el('app').innerHTML=`<section class="intro"><div class="eyebrow">YOUR HOUSEHOLD, TOGETHER</div><h2>Good things<br>start here.</h2><p>Sign in to your meal plan and private check-ins.</p></section><section class="card auth-card"><h3>${authMode==='signup'?'Create your account':authMode==='reset'?'Reset your password':'Welcome back'}</h3><form id="auth-form"><label class="label" for="auth-email">Email</label><input id="auth-email" type="email" autocomplete="email" required>${authMode!=='reset'?'<label class="label" for="auth-password">Password</label><input id="auth-password" type="password" minlength="8" autocomplete="'+(authMode==='signup'?'new-password':'current-password')+'" required>':''}<button class="full spaced" id="auth-submit">${authMode==='signup'?'Create account':authMode==='reset'?'Send recovery email':'Sign in'}</button></form><p id="auth-message" class="sub" role="status">${esc(message)}</p><div class="auth-options"><button class="linklike" data-auth="${authMode==='signup'?'signin':'signup'}">${authMode==='signup'?'Already have an account? Sign in':'Create an account'}</button><button class="linklike" data-auth="${authMode==='reset'?'signin':'reset'}">${authMode==='reset'?'Back to sign in':'Forgot password?'}</button></div><p class="small">Household plans are shared only with household members. Personal check-ins stay private to your account.</p></section>`;
  el('auth-form').addEventListener('submit',submit);
  document.querySelectorAll('[data-auth]').forEach(b=>b.onclick=()=>{authMode=b.dataset.auth;showAuth()});
 }
 function message(text,focus=false){const target=el('auth-message');if(target){target.textContent=text;if(focus){target.tabIndex=-1;target.focus();target.scrollIntoView({block:'nearest'})}}}
 function showEmailNotice(kind,email){
  showAuth();
  const signup=kind==='signup';
  document.querySelector('.auth-card').innerHTML=`<div class="eyebrow">${signup?'ONE MORE STEP':'PASSWORD RECOVERY'}</div><h3 id="auth-result" tabindex="-1">Check your email</h3><p role="status">${signup?'Check <strong>'+esc(email)+'</strong> for a confirmation link. Open it to verify your address, then return here to sign in.':'If an account exists for <strong>'+esc(email)+'</strong>, a recovery email has been sent. Open its link to choose a new password.'}</p><p class="sub">If it hasn’t arrived, check your spam folder.</p><button id="auth-back" class="full spaced">Back to sign in</button>`;
  el('auth-back').onclick=()=>{authMode='signin';showAuth();el('auth-email').value=email;el('auth-password').value='';el('auth-email').focus()};
  el('auth-result').focus();el('auth-result').scrollIntoView({block:'center'});
 }
 async function submit(event){
  event.preventDefault();const form=event.currentTarget;
  if(form.dataset.submitting)return;
  const email=el('auth-email').value.trim(),password=el('auth-password')?.value,mode=authMode;
  form.dataset.submitting='true';form.setAttribute('aria-busy','true');
  const controls=[el('auth-submit'),...document.querySelectorAll('[data-auth]')];controls.forEach(b=>b.disabled=true);message('Connecting…');
  try{
   let result;
   if(mode==='signup')result=await client.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});
   else if(mode==='reset')result=await client.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
   else result=await client.auth.signInWithPassword({email,password});
   if(result.error)throw result.error;
   if(mode==='reset')showEmailNotice(mode,email);
   else if(result.data?.session)await start(result.data.session);
   else showEmailNotice(mode,email);
  }catch(error){message(error.message||'Could not sign in. Please try again.',true);}
  finally{delete form.dataset.submitting;form.removeAttribute('aria-busy');controls.forEach(b=>b.disabled=false);}
 }
 function showRecovery(){
  recovery=true;document.body.classList.add('signed-out');el('nav').innerHTML='';el('program-day').textContent='';el('settings').disabled=true;
  el('app').innerHTML='<section class="card auth-card"><h2>Choose a new password</h2><form id="recovery-form"><label class="label" for="new-password">New password</label><input id="new-password" type="password" minlength="8" autocomplete="new-password" required><button class="full spaced">Save password</button></form><p class="sub" id="auth-message" role="status"></p></section>';
  el('recovery-form').onsubmit=async event=>{event.preventDefault();const {error}=await client.auth.updateUser({password:el('new-password').value});if(error)message(error.message);else location.replace(location.origin+location.pathname)};
 }
 async function loadApp(){
  if(!loaded){loaded=true;await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='./app.js';script.onload=resolve;script.onerror=()=>reject(Error('The app could not load. Reconnect and reload.'));document.body.append(script)})}
 }
 async function start(session){
  if(recovery||!session?.user)return;
  expiresAt=session.expires_at*1000;
  if(!Number.isFinite(expiresAt)||expiresAt<=Date.now()){showAuth('Your session has expired. Connect and sign in again.');return;}
  if(activeUser===session.user.id)return booting;
  if(!activeUser&&loaded){location.reload();return}
  if(activeUser&&activeUser!==session.user.id){location.reload();return}
  activeUser=session.user.id;
  booting=(async()=>{
   message('Loading your household…');
   let data,error,status;
   try{({data,error,status}=await client.rpc('itb_bootstrap',{initial_household:BankState.householdDefaults()}))}
   catch(e){error=e}
   const identityKey='in-the-bank:'+session.user.id+':identity';
   let offlineProgram=false;
   if(error){
    // An offline copy is available only to a previously signed-in, unexpired session.
    // Authorization errors must never fall back to cached household permissions.
    if(status||!BankProgramClient.network(error)){
     try{localStorage.removeItem(identityKey)}catch{}
     throw Error('Could not load your household: '+error.message);
    }
    try{
     const cached=JSON.parse(localStorage.getItem(identityKey));
     data={household_id:cached.householdId,role:cached.role};
     offlineProgram=cached.program===true;
     if(!offlineProgram){
      const pending=JSON.parse(localStorage.getItem('in-the-bank:'+session.user.id+':'+cached.householdId+':pending'));
      Object.assign(data,{household:pending.household.data,household_revision:pending.household.revision,
       wellness:pending.wellness.data,wellness_revision:pending.wellness.revision});
     }
    }catch{throw Error('Connect to load this account before using it offline.')}
   }
   if(!/^[0-9a-f-]{36}$/i.test(data?.household_id)||!['owner','member'].includes(data.role))throw Error('The server returned an invalid household. Your device copy has been kept.');
   const identity={userId:session.user.id,householdId:data.household_id,email:session.user.email,role:data.role};
   const authorized=()=>activeUser===identity.userId&&Date.now()<expiresAt&&!recovery;
   const lock=()=>{
    clearInterval(poll);
    try{localStorage.removeItem(identityKey)}catch{}
    store?.dispose();activeUser=null;
    el('settings').onclick=null;document.querySelector('.brand').onclick=null;
    delete globalThis.BankCloud;
    showAuth('Household access changed or expired. Connect and sign in again.');
   };
   if(data.household?.version>4||data.wellness?.version>2){
    throw Error('This program needs a newer app. Update and reopen it. Device edits have been kept.');
   }
   if(offlineProgram||data.household?.version===4||data.wellness?.version===2){
    const model=BankProgramClient.createClient({recipes:RECIPES,dinners:DINNERS});
    const api=BankProgramClient.transport(client,identity,model);
    store=new BankProgramClient.Session({identity,model,api,storage:localStorage,authorized,onLock:lock});
    await store.start(data,offlineProgram);
    store.guard();
    globalThis.BankCloud={identity,store,retry:()=>store.sync()};
    if(BankProgramApp.mount(store,client))await loadApp();
    else loaded=true;
    poll=setInterval(()=>{if(!authorized())store.lock();else if(document.visibilityState==='visible')store.sync()},15000);
    window.addEventListener('online',()=>store.sync());
    if(!offlineProgram&&store.hasPending())store.sync();
    return;
   }
   const recipeStatus=await BankRecipes.load({client,storage:localStorage,userId:identity.userId,householdId:identity.householdId,catalog:RECIPES,dinners:DINNERS});
   const tables={household:'itb_household_state',wellness:'itb_wellness_state'};
   const ids={household:['household_id',identity.householdId],wellness:['user_id',identity.userId]};
   function validateResult(result){
    if(result.error){
     if(BankProgramClient.denied(result.error))lock();
     throw result.error;
    }
    return result.data;
   }
   const api={
    async read(kind){if(!authorized())throw Error('Sign in again');const [column,id]=ids[kind];const result=await client.from(tables[kind]).select('data,revision').eq(column,id).single();const row=validateResult(result);
     if(row?.data?.version===(kind==='household'?4:2)){
      // Reload through bootstrap. The new client reviews legacy drafts in place.
      location.reload();throw Error('The plan format changed. Reload to update.');
     }
     return row;},
    async write(kind,revision,value){
     if(!authorized())throw Error('Sign in again');
     const [column,id]=ids[kind];
     const response=await client.from(tables[kind]).update({data:value,revision:revision+1})
      .eq(column,id).eq('revision',revision).select('revision').maybeSingle();
     const saved=validateResult(response);
     if(!saved)await api.read(kind); // Detect a revoked household or a format change even with dirty drafts.
     return saved?.revision??null;
    }
   };
   if(!authorized())throw Error('Session expired. Sign in again.');
   store=new BankSync.Store({api,storage:localStorage,userId:identity.userId,householdId:identity.householdId,initial:data,validate:{household:engine.validImport,wellness:BankState.validPrivate}});
   try{localStorage.setItem(identityKey,JSON.stringify({householdId:identity.householdId,role:identity.role}))}catch{store.errors.local='Could not save an offline account copy. Keep this page open and export a backup.';}
   globalThis.BankCloud={identity,store,keys:store.keys,recipeMessage:recipeStatus.message,
    queue:(kind,value)=>store.queue(kind,value),
    onChange:(status,remote)=>store.setCallbacks(status,remote),
    retry:async()=>{await store.flush();await store.pull()},
    useServer:()=>store.useServer(),
    recoveryCopy:()=>store.recoveryCopy(),
    async invite(){const r=await client.rpc('itb_create_invite');if(r.error)throw r.error;return r.data;},
    async join(code){await store.flush();if(store.hasPending())throw Error('Sync or export your pending changes before joining.');const r=await client.rpc('itb_join_household',{invite_code:code.trim()});if(r.error)throw r.error;location.reload();},
    async signOut(){if(store.hasPending()&&!confirm('Some changes are still stored on this device for your account. Sign out now?'))return;const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;location.reload();}
   };
   document.body.classList.remove('signed-out');el('settings').disabled=false;
   await loadApp();
   poll=setInterval(async()=>{if(Date.now()>=expiresAt){clearInterval(poll);store.dispose();location.reload();return}if(document.visibilityState==='visible'){await store.flush();await store.pull()}},15000);
   window.addEventListener('online',()=>{store.flush().then(()=>store.pull())});
   store.flush();
  })().catch(error=>{activeUser=null;loaded=false;showAuth(error.message);throw error});
  return booting;
 }
 if(!config?.url||!config?.publishableKey){showAuth();return;}
 client=Supabase.createClient(config.url,config.publishableKey,{auth:{flowType:'pkce',storageKey:'in-the-bank:auth:v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 showAuth();
 client.auth.onAuthStateChange((event,session)=>{
  if(event==='PASSWORD_RECOVERY'){showRecovery();return}
  if(event==='SIGNED_OUT'&&activeUser){clearInterval(poll);store?.dispose();document.body.classList.add('signed-out');el('app').innerHTML='';el('nav').innerHTML='';location.reload();return}
  if(session&&!recovery)queueMicrotask(()=>{start(session).catch(()=>{})});
 });
 client.auth.getSession().then(({data,error})=>{if(error)message('Could not restore your session. Sign in again.');else if(data.session&&!recovery)start(data.session).catch(()=>{})}).catch(()=>message('Could not connect. Please retry when online.'));
})();
