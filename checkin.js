/* Optional private check-ins. Native ranges support touch, pointer and keyboard. */
(function(root){
 'use strict';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const metrics=[
  {key:'Energy',icon:'energy',low:'Low',high:'Energized',color:'butter-yellow'},
  {key:'Sleep quality',label:'Sleep',icon:'sleep',low:'Poor',high:'Rested',color:'periwinkle'},
  {key:'Focus',icon:'focus',low:'Scattered',high:'Focused',color:'sea-glass'},
  {key:'Mood',icon:'mood',low:'Low',high:'Great',color:'soft-apricot'},
  {key:'Digestive comfort',label:'Digestion',icon:'digestion',low:'Uncomfortable',high:'Comfortable',color:'soft-olive'},
  {key:'Satiety',icon:'satiety',low:'Hungry',high:'Satisfied',color:'butter-yellow'},
  {key:'Cravings',icon:'cravings',low:'None',high:'Strong',color:'dusty-coral',values:['None','Mild','Moderate','Strong']}
 ];
 const quickNotes=['Less sleep','Stressful day','More movement','Eating out','Travel day','Felt unwell'];
 const id=m=>m.values?'cravings':'m-'+m.key.replace(/ /g,'');
 const panelId=m=>'checkin-panel-'+id(m);
 function create({getJournal,write,icon}){
  let expanded=new Set();
  function value(m,j){
   const raw=j[m.key];
   if(m.values){const n=m.values.indexOf(raw);return n<0?null:n}
   return /^[1-5]$/.test(raw)?Number(raw):null;
  }
  const describe=(m,n)=>n===null?'Not logged':m.values?m.values[n]:n+' / 5';
  function choice(m,j){
   const n=value(m,j),key=esc(m.key);
   return `<button type="button" class="metric-choice" data-metric-choice="${key}" data-logged="${n!==null}" style="--metric-color:var(--itb-${m.color})" aria-label="${key}${n===null?'':' · '+describe(m,n)}" aria-expanded="${expanded.has(m.key)}" aria-controls="${panelId(m)}"><span class="metric-icon">${icon(m.icon)}</span><span class="metric-choice-label">${esc(m.label||m.key)}</span><span class="metric-choice-value" ${n===null?'hidden':''}>${describe(m,n)}</span></button>`;
  }
  function metric(m,j){
   const n=value(m,j),min=m.values?0:1,max=m.values?3:5,position=n??(m.values?1:3),key=esc(m.key),inputId=id(m);
   return `<div class="checkin-metric" style="--metric-color:var(--itb-${m.color})"><div class="metric-heading"><span class="metric-icon">${icon(m.icon)}</span><label for="${inputId}">${key}</label><output id="${inputId}-value" for="${inputId}">${describe(m,n)}</output><button type="button" class="clear-metric" data-clear-metric="${key}" aria-label="Clear ${key}" ${n===null?'hidden':''}>Clear</button></div><input class="metric-range" type="range" id="${inputId}" data-checkin="metric" data-k="${key}" min="${min}" max="${max}" step="1" value="${position}" data-logged="${n!==null}" style="--range-fill:${n===null?0:(n-min)/(max-min)*100}%" aria-valuetext="${n===null?'Not logged':m.values?m.values[n]:n+' of 5'}" aria-describedby="${inputId}-hint"><div class="scale-labels" id="${inputId}-hint"><span>${m.low}</span><span>${m.high}</span></div></div>`;
  }
  function panel(m,j){
   const open=expanded.has(m.key);
   return `<div class="metric-panel" id="${panelId(m)}" data-metric-panel="${esc(m.key)}" ${open?'':'hidden'}>${open?metric(m,j):''}</div>`;
  }
  function render({selected,synced}){
   const j=getJournal(),notes=j.Notes||'',lines=notes.split('\n').map(s=>s.trim());
   expanded=new Set();
   const hasCustom=lines.some(s=>s&&!quickNotes.includes(s));
   return `<section class="card reflection daily-checkin" id="daily-reflection"><div class="eyebrow">JUST FOR YOU</div><h3>Daily check-in</h3><p class="sub">A moment for you. Choose what to log.</p><label class="label" for="journalDate">Plan day</label><select id="journalDate">${Array.from({length:26},(_,i)=>`<option value="${i}" ${selected===i?'selected':''}>Day ${i+1}</option>`).join('')}</select><div class="checkin-scales" role="group" aria-label="Check-in categories">${metrics.map(m=>choice(m,j)).join('')}</div><div class="checkin-panels" ${expanded.size?'':'hidden'}>${metrics.map(m=>panel(m,j)).join('')}</div><div class="checkin-notes"><div class="metric-heading"><span class="metric-icon">${icon('note')}</span><h3>A little context</h3></div><p class="sub">Anything that shaped your day?</p><div class="note-pills" aria-label="Quick notes">${quickNotes.map(note=>`<button type="button" data-quick-note="${note}" aria-pressed="${lines.includes(note)}">${note}</button>`).join('')}</div><details class="custom-note" ${hasCustom?'open':''}><summary>Add your own note</summary><label class="sr-only" for="notes">Notes / confounders</label><textarea id="notes" data-checkin="notes" rows="3" placeholder="Anything else worth remembering?">${esc(notes)}</textarea></details></div><p class="small checkin-privacy">${synced?'Private to you, across your signed-in devices.':'Saved on this device only.'} Skipped scales stay unlogged. Check-ins stay out of household exports.</p></section>`;
  }
  function closeMetric(key,returnFocus=false){
   const m=metrics.find(m=>m.key===key),pane=document.getElementById(panelId(m));if(!pane)return;
   const trigger=document.querySelector(`[data-metric-choice="${key}"]`);
   trigger?.setAttribute('aria-expanded','false');expanded.delete(key);pane.hidden=true;pane.innerHTML='';
   pane.parentElement.hidden=expanded.size===0;
   if(returnFocus)trigger?.focus({preventScroll:true});
  }
  function openMetric(trigger){
   const key=trigger.dataset.metricChoice;
   if(expanded.has(key)){closeMetric(key);return}
   const journal=getJournal();
   // Tile badges retain scores; only the category being edited needs a slider.
   for(const open of [...expanded])closeMetric(open);
   const m=metrics.find(m=>m.key===key),pane=document.getElementById(panelId(m));
   expanded.add(key);trigger.setAttribute('aria-expanded','true');
   pane.innerHTML=metric(m,journal);pane.hidden=false;pane.parentElement.hidden=false;
   pane.querySelector('input').focus({preventScroll:true});
   pane.scrollIntoView({block:'center',behavior:'instant'});
  }
  function updateRange(el,n){
   const m=metrics.find(m=>m.key===el.dataset.k);if(!m)return;
   el.dataset.logged=String(n!==null);
   el.style.setProperty('--range-fill',(n===null?0:(n-Number(el.min))/(Number(el.max)-Number(el.min))*100)+'%');
   el.setAttribute('aria-valuetext',n===null?'Not logged':m.values?m.values[n]:n+' of 5');
   document.getElementById(id(m)+'-value').textContent=describe(m,n);
   el.closest('.checkin-metric').querySelector('[data-clear-metric]').hidden=n===null;
   const trigger=document.querySelector(`[data-metric-choice="${m.key}"]`),badge=trigger.querySelector('.metric-choice-value');
   trigger.dataset.logged=String(n!==null);trigger.setAttribute('aria-label',m.key+(n===null?'':' · '+describe(m,n)));
   badge.textContent=describe(m,n);badge.hidden=n===null;
  }
  function logRange(el){
   const m=metrics.find(m=>m.key===el.dataset.k);if(!m)return;
   const n=Number(el.value);
   write(m.key,m.values?m.values[n]:String(n));updateRange(el,n);
  }
  function updatePills(notes){
   const lines=notes.split('\n').map(s=>s.trim());
   document.querySelectorAll('[data-quick-note]').forEach(b=>b.setAttribute('aria-pressed',String(lines.includes(b.dataset.quickNote))));
  }
  document.addEventListener('input',event=>{
   const el=event.target;
   if(el.dataset.checkin==='metric')logRange(el);
   if(el.dataset.checkin==='notes'){write('Notes',el.value);updatePills(el.value)}
  });
  // Selecting the untouched midpoint must log a value even when it does not
  // produce a native input event. Arrow/Home/End keys use native range input.
  document.addEventListener('pointerup',event=>{const el=event.target;if(el.dataset.checkin==='metric'&&el.dataset.logged==='false')logRange(el)});
  document.addEventListener('keydown',event=>{
   const el=event.target;
   if(event.key==='Escape'&&el.closest('[data-metric-panel]')){event.preventDefault();closeMetric(el.closest('[data-metric-panel]').dataset.metricPanel,true);return}
   if(el.dataset.checkin==='metric'&&['Enter',' '].includes(event.key)){event.preventDefault();logRange(el)}
  });
  document.addEventListener('click',event=>{
   const trigger=event.target.closest('[data-metric-choice]');
   if(trigger){openMetric(trigger);return}
   const clear=event.target.closest('[data-clear-metric]');
   if(clear){
    const m=metrics.find(m=>m.key===clear.dataset.clearMetric),el=document.getElementById(id(m));
    write(m.key,null);el.value=m.values?1:3;updateRange(el,null);el.focus();return;
   }
   const pill=event.target.closest('[data-quick-note]');if(!pill)return;
   const note=pill.dataset.quickNote,old=getJournal().Notes||'',lines=old.split('\n');
   const next=lines.some(s=>s.trim()===note)?lines.filter(s=>s.trim()!==note).join('\n'):old+(old&&!old.endsWith('\n')?'\n':'')+note;
   write('Notes',next);document.getElementById('notes').value=next;updatePills(next);
  });
  return {render};
 }
 root.BankCheckIn={create};
})(globalThis);
