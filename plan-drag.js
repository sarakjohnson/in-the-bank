/* Pointer-based dinner moves work with mouse, touch and pen. A normal handle
   click opens the accessible destination picker supplied by app.js. */
(function(root){
 'use strict';
 function create({element,capture,onMove,onCancel}){
  let drag=null,frame=0,suppressClick=false;
  function target(){
   const el=document.elementFromPoint(drag.x,drag.y)?.closest('[data-dinner-day]');
   return el&&element.contains(el)&&Number(el.dataset.dinnerDay)!==drag.from?el:null;
  }
  function highlight(){
   const next=target();
   if(next===drag.target)return;
   drag.target?.classList.remove('dinner-drop');drag.target=next;
   next?.classList.add('dinner-drop');
   drag.status.textContent=next?`Swap Day ${drag.from+1} and Day ${Number(next.dataset.dinnerDay)+1}`:`Moving Day ${drag.from+1} dinner · drop on another day`;
  }
  function positionGhost(){
   const ghost=drag.ghost,width=ghost.offsetWidth,height=ghost.offsetHeight;
   // Keep the recipe readable above a finger, with its whole card on screen.
   const x=Math.max(12,Math.min(innerWidth-width-12,drag.x-width/2));
   const y=Math.max(12,Math.min(innerHeight-height-12,drag.y-height-20));
   ghost.style.transform=`translate3d(${x}px,${y}px,0)`;
  }
  function liftRecipe(){
   const ghost=document.createElement('div');ghost.className='dinner-drag-ghost';
   ghost.setAttribute('aria-hidden','true');ghost.inert=true;
   const label=document.createElement('div');label.className='dinner-ghost-origin';label.textContent=`Moving Day ${drag.from+1} dinner`;
   const title=document.createElement('strong');title.className='dinner-ghost-title';title.textContent=drag.row.querySelector('.recipeLink').textContent.trim();
   ghost.append(label,title);
   const variation=drag.row.querySelector('.pill');
   if(variation){const detail=document.createElement('span');detail.className='dinner-ghost-variation';detail.textContent=variation.textContent;ghost.append(detail)}
   ghost.style.width=Math.min(288,drag.row.getBoundingClientRect().width,innerWidth-24)+'px';
   document.body.append(ghost);drag.ghost=ghost;positionGhost();
  }
  function tick(){
   if(!drag?.active)return;
   if(!drag.handle.isConnected){finish(false);return}
   // Keep the dock clear and allow reaching dinner rows beyond the viewport.
   const top=64,bottom=innerHeight-120;
   const delta=drag.y<top?-Math.min(16,(top-drag.y)/3):drag.y>bottom?Math.min(16,(drag.y-bottom)/3):0;
   if(delta)window.scrollBy(0,delta);
   positionGhost();highlight();frame=requestAnimationFrame(tick);
  }
  function finish(commit){
   if(!drag)return;
   const current=drag;drag=null;cancelAnimationFrame(frame);
   current.target?.classList.remove('dinner-drop');current.row.classList.remove('dinner-source');
   element.classList.remove('dinner-dragging');current.status?.remove();current.ghost?.remove();
   if(current.handle.hasPointerCapture(current.pointerId))current.handle.releasePointerCapture(current.pointerId);
   if(!current.active)return;
   // A completed pointer drag must never also activate a day or open a dialog.
   suppressClick=true;
   if(commit&&current.target)onMove(current.from,Number(current.target.dataset.dinnerDay),current.snapshot);
   else{current.handle.focus({preventScroll:true});onCancel()}
  }
  element.addEventListener('pointerdown',event=>{
   const handle=event.target.closest('[data-dinner-handle]');
   if(!handle||event.button!==0||event.isPrimary===false||drag)return;
   drag={handle,row:handle.closest('[data-dinner-day]'),from:Number(handle.dataset.i),pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,snapshot:capture(),active:false,target:null};
   handle.setPointerCapture(event.pointerId);
  });
  element.addEventListener('pointermove',event=>{
   if(!drag||drag.pointerId!==event.pointerId)return;
   drag.x=event.clientX;drag.y=event.clientY;
   if(!drag.active&&Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>=8){
    drag.active=true;drag.row.classList.add('dinner-source');element.classList.add('dinner-dragging');
    drag.status=document.createElement('div');drag.status.className='dinner-drag-status';drag.status.setAttribute('role','status');
    drag.status.textContent=`Moving Day ${drag.from+1} dinner · drop on another day`;document.body.append(drag.status);
    liftRecipe();
    frame=requestAnimationFrame(tick);
   }
   if(drag.active){event.preventDefault();positionGhost();highlight()}
  });
  element.addEventListener('pointerup',event=>{
   if(drag?.pointerId!==event.pointerId)return;
   if(drag.active){drag.x=event.clientX;drag.y=event.clientY;highlight();event.preventDefault()}
   finish(true);
  });
  element.addEventListener('pointercancel',event=>{if(drag?.pointerId===event.pointerId)finish(false)});
  element.addEventListener('lostpointercapture',event=>{if(drag?.pointerId===event.pointerId)finish(false)});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&drag){event.preventDefault();event.stopPropagation();finish(false)}},true);
  document.addEventListener('pointerdown',()=>{suppressClick=false},true);
  document.addEventListener('pointerup',()=>{if(suppressClick)setTimeout(()=>{suppressClick=false},0)});
  document.addEventListener('click',event=>{if(suppressClick&&event.detail>0){suppressClick=false;event.preventDefault();event.stopImmediatePropagation()}},true);
  window.addEventListener('blur',()=>finish(false));
  return {cancel:()=>finish(false)};
 }
 root.BankPlanDrag={create};
})(globalThis);
