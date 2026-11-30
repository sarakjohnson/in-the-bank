/* A short, nonblocking celebration using the existing botanical palette. */
(function(root){
 'use strict';
 function confetti(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  document.querySelector('.bank-confetti')?.remove();
  const layer=document.createElement('div');layer.className='bank-confetti';layer.setAttribute('aria-hidden','true');
  const colors=['periwinkle','sea-glass','butter-yellow','dusty-coral','soft-olive'];
  const animations=[];
  for(let i=0;i<40;i++){
   const piece=document.createElement('i');
   piece.style.left=(8+Math.random()*84)+'%';
   piece.style.background='var(--itb-'+colors[i%colors.length]+')';
   piece.style.borderRadius=i%3===0?'50%':'2px';
   layer.append(piece);
   animations.push(piece.animate([
    {transform:'translate3d(0,-24px,0) rotate(0deg)',opacity:1},
    {transform:`translate3d(${(Math.random()-.5)*180}px,${innerHeight+30}px,0) rotate(${Math.random()*720-360}deg)`,opacity:0}
   ],{duration:1200+Math.random()*600,delay:Math.random()*150,easing:'cubic-bezier(.16,.5,.7,1)',fill:'both'}));
  }
  document.body.append(layer);
  Promise.allSettled(animations.map(a=>a.finished)).then(()=>layer.remove());
 }
 root.BankEffects={confetti};
})(globalThis);
