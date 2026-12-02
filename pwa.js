/* Public-shell updates must remain usable even when sign-in cannot open the app. */
(function(root){
 'use strict';
 let registration=null,updateRequested=false,workerError='',messages=[];
 const target=document.getElementById('app-status');
 function render(){
  target.replaceChildren();
  for(const message of [...messages,...(workerError?[workerError]:[])]){
   const p=document.createElement('p');p.textContent=message;target.append(p);
  }
  if(registration?.waiting){
   const p=document.createElement('p');
   p.innerHTML='An update is ready. Save your work, then <span class="update-action"><a class="update-link" href="./" data-a="swupdate">reload to update</a>.</span>';
   target.append(p);
  }
  target.hidden=!target.childElementCount;
 }
 root.BankShell={setMessages(next){messages=next;render()}};
 document.addEventListener('click',event=>{
  if(!event.target.closest('[data-a="swupdate"]'))return;
  event.preventDefault();
  if(registration?.waiting){updateRequested=true;registration.waiting.postMessage({type:'SKIP_WAITING'})}
 });
 if('serviceWorker' in navigator&&location.protocol!=='file:'){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updateRequested)location.reload()});
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>{
   registration=r;
   const watch=worker=>{
    if(!worker)return;
    let installed=['installed','activated'].includes(worker.state);
    worker.addEventListener('statechange',()=>{
     if(['installed','activated'].includes(worker.state))installed=true;
     if(worker.state==='redundant'&&!installed)workerError='Offline support could not finish updating. Keep a connection and reload to retry.';
     render();
    });
   };
   watch(r.installing);r.addEventListener('updatefound',()=>watch(r.installing));render();
  }).catch(()=>{workerError='Offline support could not start. Keep a connection and reload to retry.';render()});
 }else{workerError='Offline installation requires a supported browser on HTTPS or localhost.';render()}
})(globalThis);
