'use strict';
const $=id=>document.getElementById(id), ESC=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cloud=globalThis.BankCloud,program=cloud?.program;
let model=program?.read(),dynamic=model?.engine;
let catalog=model?.recipes||RECIPES,engine=BankEngine.createEngine(catalog,DINNERS);
const STORE=cloud?.keys?.household||'in-the-bank:v1', PRIVATE=cloud?.keys?.wellness||'in-the-bank:private:v1', THEMES=['Comfort','Mediterranean','Takeout','Mexican','Takeout','Asian','Explore'];
const DEFAULT_PANTRY=BankState.defaultPantry;
const {dayDate}=BankEngine,fmt=i=>'Day '+(i+1);
const key=i=>dynamic?dynamic.dayId(i):BankEngine.key(i);
const whichWeek=i=>dynamic?dynamic.whichWeek(i):BankEngine.whichWeek(i);
const total=()=>dynamic?.totalDays??BankEngine.DAYS;
const weeks=()=>dynamic?.weekCount??DINNERS.length;
const daysOf=w=>(dynamic||engine).weekDays(w);
const isReset=()=>!dynamic||model.reset&&total()===BankEngine.DAYS;
const linked=()=>!program||model.linked;
const progressNow=()=>dynamic?dynamic.planProgress():BankEngine.planProgress(state.completed);
const shoppingFor=w=>dynamic?dynamic.shoppingStatus(w):engine.shoppingStatus(state,w);
// Keep invalid storage intact until the user explicitly resets it in Settings.
const issues=new Map(), blockedStores=new Set();
if(cloud?.recipeMessage)issues.set('recipes',cloud.recipeMessage);
let connectionUnavailable=false;
function status(){
  if(program&&cloud.store.closed)return;
  const messages=[...issues.values(),...(program?.messages()||[])];
  if(!navigator.onLine||connectionUnavailable)messages.push('Offline or connection unavailable · using this device’s saved data. Source links need a connection.');
  BankShell.setMessages(messages);
}
function load(k,f,validate){
  try{
    const raw=localStorage.getItem(k);
    if(raw===null)return f;
    const value=JSON.parse(raw);
    if(!validate(value))throw Error('Invalid saved data');
    return value;
  }catch{
    blockedStores.add(k);
    issues.set(k,'Saved '+(k===STORE?'household':'private')+' data could not be loaded. The original is kept; new changes cannot be saved there until it is reset in Settings.');
    return f;
  }
}
const {householdDefaults,privateDefaults,validPrivate}=BankState;
let state=program?model.state:cloud?structuredClone(cloud.store.parts.household.data):load(STORE,householdDefaults(),engine.validImport);
let priv=program?model.priv:cloud?structuredClone(cloud.store.parts.wellness.data):load(PRIVATE,privateDefaults(),validPrivate);
let journey=progressNow(), today=journey.index;
let week=whichWeek(today), selected=today, tab='today', query='', filter='all', modalContext=null, timer;
// Keep the same inputs mounted during local check-in edits and sync receipts.
function refreshProgram(){
 model=program.read();dynamic=model.engine;
 state=model.state;priv=model.priv;
 catalog=model.recipes||RECIPES;engine=BankEngine.createEngine(catalog,DINNERS);
}
function save(){
  if(program){
   try{program.save(model,state,priv);issues.delete('sync')}
   catch(e){issues.set('sync',e.message);toast(e.message);refreshProgram();status();return false}
   refreshProgram();status();return true;
  }
  if(!cloud)for(const [store,value] of [[STORE,engine.householdSnapshot(state)],[PRIVATE,priv]]){
    if(blockedStores.has(store))continue;
    try{localStorage.setItem(store,JSON.stringify(value));issues.delete(store)}
    catch{issues.set(store,'Could not save '+(store===STORE?'household':'private')+' changes on this device. Keep this page open and export a backup from Settings.');}
  }
  if(cloud){try{
    if(!blockedStores.has(STORE))cloud.queue('household',engine.householdSnapshot(state));
    if(!blockedStores.has(PRIVATE))cloud.queue('wellness',priv);
  }catch{issues.set('sync','Could not queue changes for sync. Keep this page open and export a backup.');}}
  status();
}
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),2700)}
async function copy(s){try{await navigator.clipboard.writeText(s);toast('✓ Copied')}catch{const ta=document.createElement('textarea');ta.value=s;ta.style.position='fixed';ta.style.opacity='0';const dest=$('modal').open?$('modal'):document.body;dest.append(ta);ta.select();try{if(!document.execCommand('copy'))throw Error();toast('✓ Copied')}catch{window.prompt('Copy this text:',s)}ta.remove()}}
const meal=(i,type)=>dynamic?dynamic.meal(i,type):engine.meal(state,i,type);
const theme=i=>dynamic?(dynamic.theme(i)||'Meal plan'):i===BankEngine.DAYS-1?'Holiday / flexible':THEMES[dayDate(i).getDay()];
const getVariant=(i,type)=>state.variations[key(i)]?.[type]??model?.defs?.[i].variations[type]??'';
const servings=(i,type)=>dynamic?dynamic.servings(i,type):engine.servings(state,i,type);
const expand=(id,n,v='',seen=[])=>engine.expand(id,n,v,seen);
const num=n=>String(Math.round(n*100)/100), amount=([n,u,x])=>`${num(n)}${u==='each'?'':' '+u} ${x}`;
const bankCount=()=>dynamic?Object.values(priv.bank).filter(Boolean).length:BankEngine.bankCount(priv.bank);
const canBank=i=>linked()&&i<total()&&(i<=today||state.completed?.[key(i)]===true||priv.bank[key(i)]===true);
function completionButton(i){
 const done=state.completed?.[key(i)]===true;
 return `<button class="full ${done?'ghost':''}" data-a="complete" data-i="${i}" ${!done&&(journey.complete||i!==today)?'disabled':''}>${done?'Reopen Day '+(i+1):(linked()?'Bank Day ':'Complete Day ')+(i+1)}</button>`;
}
const phases=[['Settling in','Notice appetite, cravings and energy as routines change. Eat enough and hydrate.'],['Finding your rhythm','Fiber may change digestion. Increase gradually and stay hydrated.'],['Building consistency','Observe sleep, focus, hunger and how convenient the meals are.'],['Finding patterns','Which meals are satisfying and which habits feel sustainable?'],['Finish & reflect','Note what worked and what you want to test in January.']];
const phase=i=>phases[i<3?0:i<7?1:i<14?2:i<21?3:4];
const weekDays=()=>daysOf(week);
function range(w){
 const days=daysOf(w);
 return days.length===1?fmt(days[0]):'Days '+(days[0]+1)+'–'+(days.at(-1)+1);
}
function weekOptions(w){
 return Array.from({length:weeks()},(_,i)=>`<option value="${i}" ${w===i?'selected':''}>Week ${i+1} · ${range(i)}</option>`).join('');
}
function weekHeader(){
 const label=`Week ${week+1} of ${weeks()}`;
 return `<div class="week">
  <button class="quiet" data-a="week" data-v="-1" ${week===0?'disabled':''} aria-label="Previous week">‹</button>
  <div><div class="week-jump"><strong>${label}</strong>${weeks()>1?`<span aria-hidden="true">⌄</span><select aria-label="Jump to week" id="week-jump">${weekOptions(week)}</select>`:''}</div>
  <div class="sub" aria-live="polite">${range(week)}</div></div>
  <button class="quiet" data-a="week" data-v="1" ${week===weeks()-1?'disabled':''} aria-label="Next week">›</button>
 </div>`;
}
function hero(){
 return `<section class="card hero"><div class="row"><div><div class="eyebrow">${journey.complete?'PLAN COMPLETE':`DAY ${today+1} OF ${total()}`}</div>
 <strong>${journey.completed}<span style="font-size:20px;font-weight:500"> / ${total()}</span></strong><div class="sub">Household plan days complete</div></div>
 <div class="small">${ESC(isReset()?phase(today)[0]:model.title)}</div></div>
 <div class="track"><div class="fill" style="width:${journey.completed/total()*100}%"></div></div>
 <p class="small">Your plan moves when you complete a day.</p></section>`;
}
function mealRow(i,type){let id=meal(i,type),r=catalog[id],name=r?.name||catalog[meal(i-1,'dinner')].name,detail=id==='leftover'?'Reserved from the previous plan day':r.kind==='takeout'?'Takeout · order details':`${servings(i,type)} portion${servings(i,type)===1?'':'s'} · ${r.mins} min`,icon={breakfast:'☀',lunch:'▤',dinner:'♨'}[type];if(id==='leftover')name='Leftover '+name;return `<div class="meal"><div class="mealIcon">${icon}</div><div class="mealBody"><span class="small">${type.toUpperCase()} · ${detail}</span><button class="recipeLink" data-a="recipe" data-id="${id==='leftover'?meal(i-1,'dinner'):id}" data-i="${id==='leftover'?i-1:i}" data-type="${id==='leftover'?'dinner':type}">${ESC(name)} ${id!=='leftover'&&getVariant(i,type)?`<span class="pill">${ESC(getVariant(i,type))}</span>`:''}</button></div><button class="iconbtn" data-a="swap" data-i="${i}" data-type="${type}" aria-label="Change ${type}">⇄</button></div>`}
function dinnerMoveButton(i){if(total()===1)return '';return `<button class="dinner-move" data-a="movedinner" data-dinner-handle data-i="${i}" aria-label="Move dinner from Day ${i+1}" aria-describedby="dinner-move-help"><span aria-hidden="true">⠿</span> Move</button>`}
function plan(){
 const i=selected;
 return hero()+weekHeader()+`<div class="days" style="grid-template-columns:repeat(${Math.min(4,weekDays().length)},minmax(0,1fr))">${weekDays().map(d=>`<button class="day ${d===i?'selected':''} ${!journey.complete&&d===today?'today':''}" data-a="day" data-i="${d}" data-dinner-day="${d}" aria-label="Day ${d+1}${state.completed?.[key(d)]?' · complete':d===today&&!journey.complete?' · current':''}"><span class="small">Day</span><b>${d+1}</b>${state.completed?.[key(d)]?'<span class="dot"></span>':''}</button>`).join('')}</div><section class="card"><div class="row"><div><div class="eyebrow">DAY ${i+1}</div><h2 style="font-size:23px;margin:4px 0">${ESC(theme(i))}</h2></div><span class="tag">${state.completed?.[key(i)]?'Complete ✓':i===today&&!journey.complete?'Current day':'Planned'}</span></div>${['breakfast','lunch','dinner'].map(t=>mealRow(i,t)).join('')}${completionButton(i)}<p class="small">Shared with your household. Complete this day when you’re ready for the next one.</p></section><div class="section row"><h2>Week at a glance</h2><button class="linklike" data-a="copyweek">Copy recipes</button></div><p class="small dinner-move-help" id="dinner-move-help" ${total()===1?'hidden':''}>Drag a Move handle onto another day to swap dinners, or tap Move to choose any plan day. Automatic lunches follow; manual lunches stay as set.</p><section class="card dinner-week">${weekDays().map(d=>`<div class="meal dinner-day" data-dinner-day="${d}"><div class="mealBody"><span class="small">Day ${d+1} · ${ESC(theme(d))}${state.completed?.[key(d)]?' · Complete ✓':''}</span><button class="recipeLink" data-a="day" data-i="${d}">${ESC(catalog[meal(d,'dinner')].name)}</button>${getVariant(d,'dinner')?`<span class="pill">${ESC(getVariant(d,'dinner'))}</span>`:''}</div>${dinnerMoveButton(d)}</div>`).join('')}</section>`;
}

const aggregate=()=>dynamic?dynamic.aggregate(week):engine.aggregate(state,week);
const chunks=BankEngine.chunks;
const stocked=name=>state.pantry.some(x=>x.toLowerCase()===name.toLowerCase());
function groceryRows(){return aggregate().map(a=>({name:a[2],label:amount(a),key:a[2]+'|'+a[1]+'|'+num(a[0])})).concat((state.manual[week]||[]).map((s,i)=>({name:s,label:s,key:'manual:'+i,manual:true})))}
function shoppingControls(w,compact=false){
 const current=shoppingFor(w);
 if(compact)return `<div class="shopping-status compact" data-status="${current.status}"><span class="shopping-status-title">Week ${w+1}</span><button type="button" class="shopping-done" data-a="shoppingtoggle" data-week="${w}" aria-pressed="${current.status==='done'}">${current.status==='done'?icon('check'):''}${current.status==='done'?'Done':'Mark done'}</button>${current.changed?'<p class="shopping-changed">List changed · review shopping.</p>':''}</div>`;
 return `<div class="shopping-status ${compact?'compact':''}" data-status="${current.status}"><span class="shopping-status-title">${compact?'Week '+(w+1):'Week '+(w+1)+' shopping status'}</span><div class="shopping-states" role="group" aria-label="Week ${w+1} shopping status">${Object.entries({needed:'To shop',ordered:'Ordered',done:'Done'}).map(([status,label])=>`<button type="button" data-a="shoppingstatus" data-week="${w}" data-v="${status}" aria-pressed="${current.status===status}">${status==='done'?icon('check'):''}${label}</button>`).join('')}</div>${current.changed?'<p class="shopping-changed">List changed · review your shopping.</p>':''}${compact?'':'<p class="small">Update this for your household after placing or finishing your order.</p>'}</div>`;
}
function shop(){const rows=groceryRows(),picked=state.purchased[week]||{},remaining=rows.filter(r=>!stocked(r.name)&&!picked[r.key]),batches=chunks(remaining.map(r=>r.label));return `<div class="section"><div class="eyebrow">SHOPPING</div><h2>Market list</h2><div class="sub">Computed from meals, servings & component recipes.</div></div>${weekHeader()}<section class="card shopping-tracker">${shoppingControls(week)}</section><section class="card"><div class="row"><div><div class="stat">${remaining.length}</div><div class="sub">items remaining</div></div><span class="tag">King Soopers · 1,000 char max</span></div><p class="sub">Copy a batch, then paste into the King Soopers app. No order is placed here.</p>${batches.map((b,i)=>`<div class="spaced row"><button class="full" data-a="copybatch" data-i="${i}">Copy ${batches.length===1?'grocery list':`batch ${i+1} of ${batches.length}`}</button><span class="small nowrap">${b.length}/1000</span></div>`).join('')||'<p class="sub">Nothing left to copy.</p>'}<details class="spaced"><summary class="sub">Preview export</summary>${batches.map(b=>`<pre class="batch">${ESC(b)}</pre>`).join('')}</details></section><section class="card"><div class="row"><h3>Ingredients</h3><button class="linklike" data-a="pantry">Pantry settings</button></div><div class="sub">Check purchased items. Tap “Stocked” to exclude an ingredient from every week.</div>${rows.filter(r=>!stocked(r.name)).map(r=>`<div class="checkline row"><label class="row" style="justify-content:flex-start;flex:1"><input type="checkbox" data-change="purchase" data-k="${ESC(r.key)}" ${picked[r.key]?'checked':''}><span class="${picked[r.key]?'done':''}">${ESC(r.label)}</span></label>${r.manual?`<button class="linklike" data-a="removemanual" data-k="${ESC(r.key)}">Remove</button>`:`<button class="linklike" data-a="stock" data-k="${ESC(r.name)}">Stocked</button>`}</div>`).join('')}<form id="manualForm" class="row spaced"><input type="text" maxlength="180" name="item" placeholder="Add a grocery item" required><button>Add</button></form><details class="spaced"><summary class="sub">Pantry exclusions (${rows.filter(r=>stocked(r.name)).length})</summary>${rows.filter(r=>stocked(r.name)).map(r=>`<div class="row checkline"><span>${ESC(r.label)}</span><button class="linklike" data-a="unstock" data-k="${ESC(r.name)}">Add back</button></div>`).join('')}</details></section>`}
function prepTasks(){const a=aggregate(),has=s=>a.some(r=>r[2].includes(s)),ids=weekDays().map(i=>meal(i,'dinner')),tasks=[];const task=(id,name,desc)=>tasks.push({id,name,desc});if(has('potato'))task('potatoes','Parboil potatoes','Dice and simmer until just tender; drain and refrigerate early-week portions. Freeze later portions or prep midweek. Crisp at serving.');if(has('broccoli')||has('cabbage')||has('cauliflower')||has('carrot'))task('veg','Prepare vegetables','Chop cabbage, carrots and peppers. Briefly steam-sauté broccoli or cauliflower until crisp-tender. Keep wet dressing separate.');if(has('brown rice'))task('rice','Cook & portion rice','Cool cooked rice promptly in shallow containers; refrigerate early servings and freeze later portions. Reheat thoroughly.');if(has('lentils'))task('lentils','Cook lentils','Prepare early-week lentils; freeze portions for later soup or chili.');if(has('tofu'))task('tofu','Prep tofu','Press and cube early-week tofu; keep later blocks sealed until needed or freeze.');if(ids.includes('padthai')){task('squash','Roast spaghetti squash','Roast, scrape strands and refrigerate for up to 3–4 days or freeze for the later plan days.');task('sunshine','Make Sunshine-style sauce','Whisk or blend the sauce; refrigerate early portions, freeze later. Recipe in library.');}if(ids.includes('moroccan'))task('ras','Mix Ras el Hanout','Check spice inventory, mix one dry jar, and keep tightly sealed. Use the original linked recipe if preferred.');if(weekDays().some(i=>meal(i,'breakfast')==='oats'))task('oats','Prepare overnight oats','Prepare jars for upcoming oat breakfasts; refresh midway through the plan week.');if(has('shrimp')||has('salmon')||has('cod'))task('seafood','Portion seafood','Keep later-week fish frozen; thaw in the refrigerator and cook on dinner day.');if(!dynamic||weekDays().some(i=>i+1<total()&&meal(i+1,'lunch')==='leftover'))task('reserve','Reserve lunch portions','Pack the next plan day’s lunch before dinner.');if(!dynamic||weekDays().length>3)task('refresh','Midweek mini-refresh','Refresh vegetables, grains and oats; thaw seafood for upcoming meals.');if(!tasks.length)task('review','Review your meals','Check the meal plan for anything you want to prepare ahead.');return tasks}
function prep(){const tasks=prepTasks(),done=state.prep[week]||{};return `<div class="section"><div class="eyebrow">WELL FED–INSPIRED</div><h2>Weekly Cookup</h2><div class="sub">Prepare ingredients for the meals in this week.</div></div>${weekHeader()}<section class="card hero"><div class="row"><div><strong>${tasks.filter(t=>done[t.id]).length}/${tasks.length}</strong><div class="sub">tasks complete</div></div><span>${range(week)}</span></div><div class="track"><div class="fill" style="width:${tasks.filter(t=>done[t.id]).length/tasks.length*100}%"></div></div></section><section class="card">${tasks.map(t=>`<label class="checkline"><input type="checkbox" data-change="prep" data-k="${t.id}" ${done[t.id]?'checked':''}><div><b class="${done[t.id]?'done':''}">${ESC(t.name)}</b><div class="sub">${ESC(t.desc)}</div></div></label>`).join('')}<button class="full ghost spaced" data-a="copyprep">Copy Cookup checklist</button></section><div class="notice">Cool cooked food promptly; refrigerate perishables for no more than 3–4 days and freeze later portions. <a href="https://meljoulwan.com/paleo-101/" target="_blank" rel="noopener">Melissa Joulwan’s original Cookup guides ↗</a></div>`}
function library(){let rs=Object.values(catalog).filter(r=>(filter==='all'||r.kind===filter)&&(!query||[r.name,r.author,r.notes,...r.ingredients.map(a=>a[2])].join(' ').toLowerCase().includes(query.toLowerCase())));return `<div class="section"><div class="eyebrow">RECIPES & COMPONENTS</div><h2>Cookbook</h2><div class="sub">Adapted recipes, pantry staples & Well Fed inspiration. Recipes open with household portions; components use their base batch.</div></div><input class="search" aria-label="Search recipes" id="search" type="text" placeholder="Search recipes or ingredients" value="${ESC(query)}"><select id="filter" aria-label="Recipe type"><option value="all">All recipes</option>${['breakfast','lunch','dinner','component','takeout'].map(t=>`<option value="${t}" ${t===filter?'selected':''}>${t}</option>`).join('')}</select><section class="card">${rs.map(r=>`<div class="meal"><div class="mealBody"><span class="small">${r.kind.toUpperCase()} · ${r.kind==='takeout'?'Order':r.mins+' min'}${r.author?' · Well Fed-inspired':''}</span><button class="recipeLink" data-a="recipe" data-id="${r.id}">${ESC(r.name)}</button></div><span class="small">›</span></div>`).join('')||'<p class="sub">No matches.</p>'}</section>`}
function progress(){
 const p=phase(today);
 const intro=isReset()?`<section class="card current-phase"><div class="eyebrow">CURRENT PHASE</div><h2>${p[0]}</h2><p>${p[1]}</p><p class="small">Observation prompts, not guaranteed Whole30 symptoms. Seek medical advice for concerning symptoms.</p></section>`:hero();
 if(!linked())return intro+'<p class="card">Personal history is saved separately until both records are linked. You can export it from Settings.</p>';
 return intro+(dynamic?weekHeader():'')+bankMosaic()+
  checkIn.render({selected,synced:!!cloud,days:dynamic?weekDays():Array.from({length:total()},(_,i)=>i)});
}
const icons={
 energy:'<path d="m13 2-8 12h6l-1 8 9-12h-6l1-8Z"/>',
 sleep:'<path d="M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11Z"/><path d="m17 3 .5 2.5L20 6l-2.5.5L17 9l-.5-2.5L14 6l2.5-.5L17 3Z"/>',
 focus:'<circle cx="12" cy="12" r="4"/><path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3"/>',
 mood:'<circle cx="12" cy="12" r="9"/><path d="M8 14a4 4 0 0 0 8 0M8 9h.01M16 9h.01"/>',
 digestion:'<path d="M11 3v5c0 2-3 2-3 5a5 5 0 0 0 10 0V9a3 3 0 0 0-3-3h-1V3M8 12H6a3 3 0 0 0-3 3v4m5-1v3"/>',
 satiety:'<path d="M3 12h18a9 9 0 0 1-18 0Zm4 9h10M8 3c-2 2 2 3 0 5m5-5c-2 2 2 3 0 5m5-5c-2 2 2 3 0 5"/>',
 cravings:'<path d="m3 3 6 3-3 3-3-6Zm18 18-6-3 3-3 3 6Z"/><rect x="6" y="6" width="12" height="12" rx="4" transform="rotate(-45 12 12)"/><path d="m9 8 7 7"/>',
 note:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Zm0 0v6h6M8 13h8m-8 4h5"/>',
 check:'<path d="m5 12 4 4L19 6"/>',

 today:'<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>',
 plan:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 11h16m-12 4h2m4 0h2m-8 3h2"/>',
 cook:'<path d="M5 10h14v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-8ZM3 10h18M9 6h6m-3-3v3"/>',
 shop:'<path d="M5 7h14l-2 14H7L5 7Zm4 0V5a3 3 0 0 1 6 0v2"/>',
 progress:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 10h18M10 3v18m4-7h4m-4 3h2"/>',
 arrow:'<path d="M6 18 18 6M6 6h12v12"/>',
 package:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 5v10l9 5 9-5V8M12 13v10M7 5l10 5"/>',
 leaf:'<path d="M12 21C4 18 3 11 4 5c6 1 10 5 8 16Zm0 0c-1-8 3-15 9-17 0 8-2 14-9 17Zm0 0C8 13 10 6 14 2c3 7 1 13-2 19Z"/>'
};
const icon=(name,cls='')=>`<svg class="line-icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${icons[name]||icons.cook}</svg>`;
const checkIn=BankCheckIn.create({getJournal:()=>priv.journal[key(selected)]||{},write:(field,value)=>{const j=priv.journal[key(selected)]??={};if(value===null)delete j[field];else j[field]=value;save()},icon});
let cookView='library';
function cook(){return `<div class="segmented" aria-label="Cook sections"><button data-a="cookview" data-v="library" aria-pressed="${cookView==='library'}">Recipes</button><button data-a="cookview" data-v="prep" aria-pressed="${cookView==='prep'}">Weekly Cookup</button></div>`+(cookView==='prep'?prep():(dynamic?weekHeader()+'<section class="card"><h3>Week '+(week+1)+' dinners</h3>'+weekDays().map(i=>`<div class="meal"><span class="small">${fmt(i)}</span><button class="recipeLink" data-a="recipe" data-id="${meal(i,'dinner')}" data-i="${i}" data-type="dinner">${ESC(catalog[meal(i,'dinner')].name)}</button></div>`).join('')+'</section>':'')+library())}
let browsing=false,navigation=0;
function focusMain(){
 const h=$('app').querySelector('h2,h3')||$('app');
 h.tabIndex=-1;h.focus({preventScroll:true});window.scrollTo(0,0);
}
function loaded(w){return !dynamic||model.loaded(w)}
async function includeWeek(w){
 if(loaded(w))return true;
 const token=++navigation;
 try{
  await cloud.store.include(dynamic.weekId(w));
  if(token!==navigation||cloud.store.closed)return false;
  refreshProgram();status();return loaded(w);
 }catch(e){if(!cloud.store.closed){toast(e.message);status()}return false}
}
async function goWeek(w,arrow){
 if(!loaded(w)&&!await includeWeek(w)){if($('week-jump'))$('week-jump').value=week;return}
 week=w;selected=weekDays()[0];browsing=true;render();
 const target=arrow&&document.querySelector(`[data-a="week"][data-v="${arrow}"]:enabled`);
 (target||$('week-jump'))?.focus({preventScroll:true});
}
function render(){
 if(program&&cloud.store.closed)return;
 dinnerDrag.cancel();
 const previous=today;
 journey=progressNow();today=journey.index;
 if(tab==='today'||(today!==previous&&!browsing&&tab!=='progress')){selected=today;week=whichWeek(today)}
 if(dynamic)cloud.store.visible=[...new Set([week,whichWeek(today)])].map(dynamic.weekId);
 const fn={today:dashboard,plan,cook,library,shop,prep,progress}[tab]||dashboard;
 $('app').innerHTML=loaded(week)?fn():`<section class="card"><h2>Week ${week+1}</h2><p>Connect to load this week’s shopping, prep and check-ins.</p><button class="full spaced" data-a="loadweek">Load week</button></section>`;
 const active=['library','prep'].includes(tab)?'cook':tab;
 $('nav').innerHTML=Object.entries({today:'Today',plan:'Plan',cook:'Cook',shop:'Shop',progress:'Bank'}).map(([k,v])=>`<button class="${active===k?'active':''}" data-a="nav" data-v="${k}" ${active===k?'aria-current="page"':''}>${icon(k)}<span>${v}</span></button>`).join('');
 $('program-day').textContent=journey.complete?total()+' plan '+(total()===1?'day':'days')+' complete':`Day ${String(today+1).padStart(2,'0')} / ${total()}`;
}
function openModal(html,mode=''){const modal=$('modal');modal.className=mode;modal.setAttribute('aria-label',mode.includes('cook-modal')?'Cook mode':'In the Bank dialog');modal.innerHTML=html;if(!modal.open)modal.showModal();modal.scrollTop=0}
const mhead=t=>`<div class="row modalhead"><h3 style="margin:0">${ESC(t)}</h3><button class="close" data-a="close" aria-label="Close">✕</button></div>`;
function recipeText(id,n,v='',seen=[]){let r=catalog[id];if(seen.includes(id))return'';let variant=r.variations?.find(a=>a.name===v);let f=n/r.servings;return `${r.name}${v?' — '+v:''}\n${r.kind==='takeout'?'Takeout':num(n)+' servings · '+r.mins+' min'}\n${r.ingredients.length?'Ingredients:\n'+r.ingredients.map(([a,u,x])=>amount([a*f,u,variant?.swap?.[0]===x?variant.swap[1]:x])).join('\n')+'\n':''}${r.pantryIngredients?.length?'Pantry / on hand:\n'+r.pantryIngredients.map(([a,u,x])=>amount([a*f,u,x])).join('\n')+'\n':''}Directions:\n${r.steps.map((s,i)=>`${i+1}. ${s}`).join('\n')}${variant?'\nVariation adjustment (use instead of base protein step): '+variant.note:''}${r.notes?'\nNotes: '+r.notes:''}${r.author?'\nAuthor / inspiration: '+r.author:''}${r.source?'\nSource: '+r.source:''}${(r.components||[]).map(([c,a])=>'\n\n'+recipeText(c,a*f,'',[...seen,id])).join('')}`}
function showRecipe(id,i,type,n=null,v=null){
 const r=catalog[id];if(!r)return;
 const qty=n??(i==null?engine.recipeServings(state,id):servings(i,type)),variation=v??(i==null?'':getVariant(i,type));
 modalContext={id,i,type,qty,variation};
 const variant=r.variations?.find(x=>x.name===variation),f=qty/r.servings,view=cookingView();
 const ingredients=r.ingredients.map(([a,u,x],index)=>`<div data-cook-ref="ingredient:${index}" class="cooking-ingredient"><span><b>${ESC(num(a*f))}${u==='each'?'':' '+ESC(u)}</b><span>${ESC(variant?.swap?.[0]===x?variant.swap[1]:x)}</span><span class="sr-only" data-step-use hidden></span></span></div>`).join('')+(r.pantryIngredients||[]).map(([a,u,x],index)=>`<div data-cook-ref="pantry:${index}" class="cooking-ingredient"><span><b>${ESC(num(a*f))}${u==='each'?'':' '+ESC(u)}</b><span>Pantry · ${ESC(x)}</span><span class="sr-only" data-step-use hidden></span></span></div>`).join('');
 const components=(r.components||[]).map(([c,a])=>`<div data-cook-ref="component:${c}" class="component-reference">${icon('package')}<span class="sr-only" data-step-use hidden></span><span class="small">Component recipe · ${num(a*f)} servings</span><button class="recipeLink" data-a="component" data-id="${c}" data-n="${a*f}">${ESC(catalog[c].name)} <span aria-hidden="true">↗</span></button></div>`).join('');
 openModal(`<div class="row modalhead"><div class="row">${cookingStack.length?'<button class="iconbtn" data-a="cookback" aria-label="Back to parent recipe">←</button>':''}<span class="eyebrow">COOK MODE</span></div><button class="close" data-a="close" aria-label="Close">✕</button></div><div class="cook-reading" tabindex="0" aria-label="Recipe page"><div class="cooking-title"><div class="eyebrow">${ESC(r.kind)}${r.author?' · WELL FED-INSPIRED':''}</div><h2 class="recipeTitle">${ESC(r.name)}</h2><p class="sub">${r.kind==='takeout'?'Takeout order':r.mins+' min · '+num(qty)+' servings'}${r.author?' · '+ESC(r.author):''}</p></div><div class="cooking-toolbar">${r.kind!=='takeout'?`<div class="serving-control"><button class="iconbtn" aria-label="Decrease servings" data-a="rscale" data-v="-1">−</button><b>${num(qty)} servings</b><button class="iconbtn" aria-label="Increase servings" data-a="rscale" data-v="1">+</button></div>`:''}<button class="ghost" data-a="copyrecipe" aria-label="Copy complete recipe">Copy recipe</button></div><button class="linklike cooking-layout-toggle" data-a="cooklayout" aria-pressed="${!!view.drawerLayout}">${view.drawerLayout?'Use split view':'Use ingredient drawer'}</button>${r.variations?.length?`<label class="label" for="variation">You know how you could do that?</label><select id="variation"><option value="">Base recipe</option>${r.variations.map(x=>`<option ${x.name===variation?'selected':''}>${ESC(x.name)}</option>`).join('')}</select>`:''}${variant?`<p class="variation-note">${ESC(variant.note)}${variant.swap?' Use this instead of the base protein step.':''}</p>`:''}<div class="cooking-layout"><section class="cooking-ingredients" tabindex="0" aria-label="Recipe ingredients"><h3>Ingredients</h3><div class="cooking-ingredient-list">${ingredients||'<p class="sub">Follow the order or serving notes.</p>'}${components}</div></section><details class="ingredient-drawer"><summary>Ingredients & components <span aria-hidden="true">⌄</span></summary><div class="cooking-ingredient-list">${ingredients}${components}</div></details><section class="cooking-directions" tabindex="0" aria-label="Cooking instructions"><div class="row"><h3>Instructions</h3><span class="small" id="cook-step-progress">${Object.values(view.steps).filter(Boolean).length}/${r.steps.length} done</span></div><p class="small cooking-hint">Select a step to highlight its ingredients. Check “Step complete” when you’re done.</p><p id="cook-step-context" class="sr-only" role="status"></p>${r.steps.map((step,index)=>cookingStepMarkup(step,index,view)).join('')}${r.notes?`<p class="sub cooking-notes">${ESC(r.notes)}</p>`:''}${r.source?`<a class="source-link" href="${ESC(r.source)}" target="_blank" rel="noopener">${r.author?'Original inspiration / source':'Original menu'} ↗</a>`:''}<label class="label spaced" for="rating">Your rating</label><select id="rating"><option value="">Not rated</option>${[1,2,3,4,5].map(x=>`<option ${state.ratings[id+'|'+variation]==x?'selected':''}>${x}</option>`).join('')}</select><p class="small spaced">Cooking checkmarks are a checklist. Prepared inventory is not tracked yet.</p>${r.kind!=='component'?'<p class="small">Serving changes are a cooking preview. Household settings control shopping.</p>':''}</section></div></div>`,view.drawerLayout?'cook-modal use-drawer':'cook-modal');
 document.querySelector('.ingredient-drawer').open=!!view.drawer;
 const left=document.querySelector('.cooking-ingredients'),page=document.querySelector('.cook-reading');
 if(left)left.scrollTop=view.left||0;
 if(page)page.scrollTop=view.page||0;
 updateCookingSelection(false);
}
function cookingStepMarkup(step,index,view){
 const selected=view.selectedStep===index,done=!!view.steps[index];
 return `<article class="cook-step ${done?'done':''} ${selected&&!done?'is-selected':''}" data-a="cookselect" data-k="${index}"><button type="button" class="step-select" aria-pressed="${selected}" aria-controls="cook-step-check-${index}"><span class="step-number">STEP ${String(index+1).padStart(2,'0')}<span class="step-state"><span class="step-done" ${done?'':'hidden'}>✓ Done</span><span class="step-current" ${selected&&!done?'':'hidden'}>Selected</span></span></span><span class="step-text" id="cook-step-text-${index}">${ESC(step)}</span></button><label class="step-check" id="cook-step-check-${index}" ${selected?'':'hidden'}><input type="checkbox" data-change="cookstep" data-k="${index}" aria-label="Step ${index+1} complete" ${done?'checked':''}>Step complete</label></article>`;
}
function updateCookingSelection(scrollRail=false){
 const view=cookingView(),r=catalog[modalContext.id];
 if(!Number.isInteger(view.selectedStep)||view.selectedStep<0||view.selectedStep>=r.steps.length)view.selectedStep=null;
 const activeStep=view.selectedStep!==null&&!view.steps[view.selectedStep]?view.selectedStep:null;
 const refs=new Set(activeStep===null?[]:engine.stepReferences(r.id,activeStep));
 document.querySelectorAll('.cook-step').forEach(card=>{
  const index=Number(card.dataset.k),selected=index===view.selectedStep,done=!!view.steps[index];
  card.classList.toggle('is-selected',selected&&!done);card.classList.toggle('done',done);
  card.querySelector('.step-select').setAttribute('aria-pressed',String(selected));
  card.querySelector('.step-check').hidden=!selected;card.querySelector('.step-done').hidden=!done;card.querySelector('.step-current').hidden=!selected||done;
 });
 document.querySelectorAll('[data-cook-ref]').forEach(row=>{
  const match=refs.has(row.dataset.cookRef);row.classList.toggle('is-current',match);
  const label=row.querySelector('[data-step-use]');if(label){label.hidden=!match;label.textContent=match?`Used in step ${view.selectedStep+1}.`:''}
 });
 const context=$('cook-step-context');
 if(context)context.textContent=view.selectedStep===null?'No step selected.':view.steps[view.selectedStep]?`Step ${view.selectedStep+1} complete. Uncheck Step complete to resume it.`:`Step ${view.selectedStep+1} selected. ${refs.size?refs.size+' listed ingredient'+(refs.size===1?'':'s')+' or component'+(refs.size===1?'':'s')+' highlighted.':'No listed ingredients in this step.'}`;
 if(scrollRail){
  const rail=document.querySelector('.cooking-ingredients'),first=rail?.querySelector('.is-current');
  if(first&&rail.clientHeight){const bounds=rail.getBoundingClientRect(),item=first.getBoundingClientRect();if(item.top<bounds.top||item.bottom>bounds.bottom)rail.scrollTop+=item.top-bounds.top-8;view.left=rail.scrollTop;}
 }
}
function selectCookingStep(index){const view=cookingView();view.selectedStep=view.selectedStep===index?null:index;updateCookingSelection(true);saveUI()}
function swap(i,type){const allowed=Object.values(catalog).filter(r=>type==='breakfast'?r.kind==='breakfast':type==='dinner'?['dinner','takeout'].includes(r.kind):['lunch','breakfast'].includes(r.kind));openModal(mhead('Change '+type)+`<p class="sub">${fmt(i)}</p><select id="swapChoice">${type==='lunch'&&i>0&&catalog[meal(i-1,'dinner')].kind!=='takeout'?'<option value="leftover">Previous plan day’s leftovers</option>':''}${allowed.map(r=>`<option value="${r.id}" ${meal(i,type)===r.id?'selected':''}>${ESC(r.name)}</option>`).join('')}</select><button class="full spaced" data-a="saveswap" data-i="${i}" data-type="${type}">Save meal</button><button class="full ghost spaced" data-a="resetswap" data-i="${i}" data-type="${type}">Use default</button>`)}
function settings(){const portions=`<h3>Household portions</h3>${[['dinner','Dinner servings'],['lunch','Reserved lunch servings'],['breakfast','Breakfast servings']].map(([k,l])=>`<label class="label" for="s-${k}">${l}</label><input id="s-${k}" type="number" min="${k==='lunch'?0:1}" max="12" step="1" value="${state[k]}">`).join('')}<button class="full spaced" data-a="savesettings">Save portions</button>`;
 if(program){openModal(mhead('Settings')+portions+'<button class="full ghost spaced" data-a="backups">Backups, sync &amp; sign out</button>');return}
 openModal(mhead('Settings')+portions+`${cloud?cloudSettings():''}<h3 class="spaced">Data & sharing</h3><p class="sub">${cloud?'Your household plan syncs with authorized household members. Household export excludes private progress and check-ins. Import replaces the shared household plan.':'This build saves on this browser only. Household export contains menus, settings, grocery and Cookup state, not personal progress or check-ins. Import replaces household state; it does not synchronize changes.'}</p><button class="full ghost spaced" data-a="export">Export household JSON</button><label class="label" for="import">Import household JSON</label><input id="import" type="file" accept="application/json,.json"><button class="full ghost spaced" data-a="privateexport">Export private progress backup</button>${blockedStores.size?'<h3 class="spaced">Unreadable saved data</h3><p class="sub">Original unreadable records have been kept. Recover a backup before resetting. Reset clears only the stores that could not be loaded.</p><button class="full ghost spaced" data-a="resetstorage">Reset unreadable storage</button>':''}<h3 class="spaced">Install</h3><p class="sub">On an HTTPS-hosted version, open in iPhone Safari, tap Share, then Add to Home Screen. Installation needs HTTPS or localhost. ${cloud?'Household data syncs between signed-in members. Cooking checklists stay on this device.':'This build saves on this device; it does not sync household data.'}</p><a href="https://docs.google.com/document/d/13LkTocA3G8YWbDBGR8eT8k6TSQq2ntG7WlVEDbeGF3M/edit" target="_blank" rel="noopener">Product requirements ↗</a><h3 class="spaced">Reset rules</h3><p class="sub">Seafood, tofu, tempeh, legumes, produce, intact grains, nuts, seeds, olive oil and plain nonfat Greek yogurt. Avoid added sugar, alcohol, meat, refined/flour-based grains and other dairy. Minimize yolks; no strict Whole30 certification. No medical predictions.</p>`)}
function pantry(){openModal(mhead('Pantry inventory')+`<p class="sub">Stocked ingredients are excluded from all grocery exports.</p>${state.pantry.slice().sort().map(s=>`<div class="row checkline"><span>${ESC(s)}</span><button class="linklike" data-a="pantryremove" data-k="${ESC(s)}">Remove</button></div>`).join('')}<form id="pantryForm" class="row spaced"><input name="item" type="text" placeholder="Ingredient name" maxlength="100" required><button>Add</button></form>`)}
function exportJSON(o,name){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o,null,2)],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function moveDinner(from,to,original){
 if(blockedStores.has(STORE)){toast('Recover the unreadable household data in Settings before moving dinners.');return false}
 if(original!==state){toast('The plan changed while you were moving dinner. Choose the days again.');return false}
 try{
  if(dynamic){
   const {meals,variations}=dynamic.moveDinner(from,to).run;
   state={...state,meals,variations};
  }else state=engine.moveDinner(state,from,to)
 }catch(error){toast(error.message);return false}
 if(save()===false)return false;render();
 document.querySelector(`[data-dinner-handle][data-i="${from}"]`)?.focus({preventScroll:true});
 toast(`Dinners swapped: Day ${from+1} ↔ Day ${to+1} · lunches and shopping updated`);
 return true;
}
let dinnerMoveContext=null;
function dinnerDestinationPreview(){
 const d=Number($('dinner-destination').value),variation=getVariant(d,'dinner');
 $('dinner-destination-preview').textContent=`Day ${d+1}: ${catalog[meal(d,'dinner')].name}${variation?' — '+variation:''}`;
}
function destinationOptions(i,w){
 const days=dynamic?daysOf(w):Array.from({length:total()},(_,d)=>d);
 return days.filter(d=>d!==i).map(d=>`<option value="${d}">Day ${d+1} · Week ${whichWeek(d)+1} — ${ESC(catalog[meal(d,'dinner')].name)}${getVariant(d,'dinner')?' ('+ESC(getVariant(d,'dinner'))+')':''}</option>`).join('');
}
function chooseDinnerDay(i){
 if(blockedStores.has(STORE)){toast('Recover the unreadable household data in Settings before moving dinners.');return}
 const w=weekDays().length===1?(week===0?1:0):week;
 dinnerMoveContext={from:i,original:state};
 openModal(mhead('Move dinner')+`<p><strong>Day ${i+1}: ${ESC(catalog[meal(i,'dinner')].name)}${getVariant(i,'dinner')?' — '+ESC(getVariant(i,'dinner')):''}</strong></p>
 <p class="sub" id="dinner-destination-help">Swap with another day’s dinner. Each dinner’s variation moves with it. Automatic lunches follow the new dinners. Manual lunches stay as set.</p>
 ${dynamic&&weeks()>1?`<label class="label" for="destination-week">Destination week</label><select id="destination-week">${weekOptions(w)}</select>`:''}
 <label class="label" for="dinner-destination">Swap with</label><select id="dinner-destination" data-change="dinnerdestination" aria-describedby="dinner-destination-help dinner-destination-preview">${destinationOptions(i,w)}</select>
 <p class="sub spaced" id="dinner-destination-preview" aria-live="polite" aria-atomic="true"></p><button class="full spaced" data-a="confirmdinnermove">Swap dinners</button>`);
 dinnerDestinationPreview();($('destination-week')||$('dinner-destination')).focus();
}
async function confirmDinnerMove(){
 const context=dinnerMoveContext;
 if(!context)return;
 const to=Number($('dinner-destination').value);
 if(context.original===state&&!loaded(whichWeek(to))){
  if(!await includeWeek(whichWeek(to))||!$('modal').open||context!==dinnerMoveContext)return;
  context.original=state;
 }
 const moved=moveDinner(context.from,to,context.original);
 $('modal').close();dinnerMoveContext=null;
 if(moved)document.querySelector(`[data-dinner-handle][data-i="${context.from}"]`)?.focus({preventScroll:true});
}
const dinnerDrag=BankPlanDrag.create({element:$('app'),capture:()=>state,onMove:moveDinner,onCancel:()=>toast('Dinner move cancelled')});
const validImport=engine.validImport;
$('settings').onclick=settings;
document.addEventListener('click',async e=>{
 if(program&&cloud.store.closed)return;
 const b=e.target.closest('[data-a]');if(!b)return;const {a,v,id,k,type}=b.dataset,i=b.dataset.i==null?null:Number(b.dataset.i);switch(a){
 case'loadweek':if(await includeWeek(week))render();return;
 case'backups':$('modal').close();program.backups();return;
 case'movedinner':chooseDinnerDay(i);return;case'confirmdinnermove':confirmDinnerMove();return;case'cookselect':if(!e.target.closest('.step-check'))selectCookingStep(Number(k));return;case'cloudretry':cloud?.retry().catch(e=>toast(e.message));return;case'cloudserver':if(confirm('Replace this device’s pending edits with the server version? Export a backup first.'))cloud?.useServer().catch(e=>toast(e.message));return;case'cloudlogout':cloud?.signOut().catch(e=>toast(e.message));return;case'cloudinvite':cloud?.invite().then(v=>openModal(mhead('Invite a household member')+'<p>Share this one-use code yourself. It expires in seven days and gives access to household plans, groceries and prep. Personal check-ins stay private.</p><textarea readonly rows=3>'+ESC(v.code)+'</textarea><p class=small>Expires '+ESC(new Date(v.expires_at).toLocaleDateString())+'</p>')).catch(e=>toast(e.message));return;case'cloudjoin':{const code=$('household-code').value;if(confirm('Join this household and use its shared plan? Export your current plan first. Your private check-ins stay with your account.'))cloud?.join(code).catch(e=>toast(e.message));return}case'resetstorage':if(confirm('Discard unreadable saved records and save the current device data? Recover a backup first.')){blockedStores.clear();save();settings()}return;case'cookview':cookView=v;tab='cook';render();document.querySelector('[data-a=cookview][aria-pressed=true]')?.focus();return;case'artwork':ui.artwork=id;saveUI();render();return;case'reflection':selected=today;week=whichWeek(today);browsing=true;tab='progress';render();$('journalDate')?.focus({preventScroll:true});document.getElementById('daily-reflection')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;case'cooklayout':{rememberCookingView();const view=cookingView();view.drawerLayout=!view.drawerLayout;if(view.drawerLayout)view.drawer=true;saveUI();const c=modalContext;showRecipe(c.id,c.i,c.type,c.qty,c.variation);return}case'cookback':{rememberCookingView();const c=cookingStack.pop();if(c)showRecipe(c.id,c.i,c.type,c.qty,c.variation);return}case'nav':
  navigation++;
  if(v==='today'){selected=today;week=whichWeek(today);browsing=false}
  tab=v;render();$('app').focus({preventScroll:true});window.scrollTo(0,0);return;
 case'week':goWeek(week+Number(v),v);return;
 case'day':
  if(!loaded(whichWeek(i))&&!await includeWeek(whichWeek(i)))return;
  selected=i;week=whichWeek(i);tab='plan';browsing=selected!==today;
  render();window.scrollTo(0,0);document.querySelector('.day.selected')?.focus({preventScroll:true});return;
 case'shoppingtoggle':case'shoppingstatus':{
 if(blockedStores.has(STORE)){toast('Recover the unreadable household data in Settings before changing shopping status.');return}
 const w=Number(b.dataset.week),next=a==='shoppingtoggle'?(shoppingFor(w).status==='done'?'needed':'done'):v;
 try{
  if(dynamic)state.shopping[w]=dynamic.setShoppingStatus(w,next).run.shopping[dynamic.weekId(w)];
  else state=engine.setShoppingStatus(state,w,next)
 }catch(error){toast(error.message);return}
 if(save()===false)return;render();
 document.querySelector(a==='shoppingtoggle'?`[data-a="shoppingtoggle"][data-week="${w}"]`:`[data-a="shoppingstatus"][data-week="${w}"][data-v="${next}"]`)?.focus({preventScroll:true});
 toast(next==='done'?'Shopping marked done':next==='ordered'?'Shopping marked ordered':'Shopping reopened');return
 }case'complete':{
 if(blockedStores.has(STORE)){toast('Recover the unreadable household data in Settings before completing a day.');return}
 try{
  if(dynamic)state.completed=dynamic.togglePlanDay(i).run.completed;
  else state=BankEngine.togglePlanDay(state,i);
 }catch(error){toast(error.message);return}
 const done=state.completed[key(i)];
 if(done&&linked())priv.bank[key(i)]=true;
 if(save()===false){render();return}
 browsing=false;
 const next=progressNow();
 selected=next.index;week=whichWeek(selected);
 if(next.complete)tab='today';
 toast(done?fmt(i)+(linked()?' banked':' complete')+' · '+(next.complete?'plan finished':'next day ready'):fmt(i)+' reopened');
 render();focusMain();
 if(done)BankEffects.confetti();
 if(!loaded(week)&&await includeWeek(week))render();
 return
 }case'bank':
  if(!canBank(i)||b.disabled)return;
  if(!loaded(whichWeek(i))&&!await includeWeek(whichWeek(i)))return;
  priv.bank[key(i)]=!priv.bank[key(i)];
  if(save()!==false)toast(priv.bank[key(i)]?'Day in the bank ✓':'Day unmarked');
  render();document.querySelector(`[data-a="bank"][data-i="${i}"]`)?.focus({preventScroll:true});return;
 case'recipe':
  // A leftover can link to the last dinner of an earlier, unloaded week.
  if(i!==null&&!loaded(whichWeek(i))&&!await includeWeek(whichWeek(i)))return;
  cookingStack.length=0;showRecipe(id,i,type);return;case'component':rememberCookingView();cookingStack.push({...modalContext});showRecipe(id,null,null,Number(b.dataset.n));return;case'close':rememberCookingView();$('modal').close();return;case'swap':swap(i,type);return;case'saveswap':case'resetswap':{let o=state.meals[key(i)]||{};if(a==='saveswap')o[type]=$('swapChoice').value;else delete o[type];state.meals[key(i)]=o;if(dynamic&&a==='saveswap')(state.variations[key(i)]??={})[type]='';
 else if(state.variations[key(i)])delete state.variations[key(i)][type];$('modal').close();toast('Meal updated · lunches and shopping recalculated');break}case'rscale':{rememberCookingView();let c=modalContext;showRecipe(c.id,c.i,c.type,Math.max(.25,c.qty+Number(v)),c.variation);return}case'copyrecipe':{let c=modalContext;copy(recipeText(c.id,c.qty,c.variation));return}case'copyweek':copy(weekDays().map(d=>`${fmt(d)}\n`+['breakfast','lunch','dinner'].filter(t=>meal(d,t)!=='leftover').map(t=>recipeText(meal(d,t),servings(d,t),getVariant(d,t))).join('\n\n')).join('\n\n────────\n\n'));return;case'copybatch':{let rows=groceryRows().filter(r=>!stocked(r.name)&&!state.purchased[week]?.[r.key]);copy(chunks(rows.map(r=>r.label))[i]);return}case'stock':if(!state.pantry.includes(k))state.pantry.push(k);break;case'unstock':state.pantry=state.pantry.filter(x=>x!==k);break;case'pantry':pantry();return;case'pantryremove':state.pantry=state.pantry.filter(x=>x!==k);save();pantry();render();return;case'removemanual':state.manual[week].splice(Number(k.split(':')[1]),1);state.purchased[week]={};break;case'copyprep':copy(prepTasks().map(t=>t.name+' — '+t.desc).join('\n\n'));return;case'savesettings':{const portions={};for(const k of ['dinner','lunch','breakfast']){const n=$('s-'+k).valueAsNumber;if(!Number.isInteger(n)||n<(k==='lunch'?0:1)||n>12){toast('Use whole numbers from '+(k==='lunch'?0:1)+'–12');return}portions[k]=n}Object.assign(state,portions);$('modal').close();toast('Portions updated');break}case'export':exportJSON(engine.householdSnapshot(state),'in-the-bank-household.json');return;case'privateexport':exportJSON(priv,'in-the-bank-private.json');return;default:return}save();render()});
document.addEventListener('change',async e=>{
 if(program&&cloud.store.closed)return;
 let t=e.target,k=t.dataset.k;
 if(t.id==='week-jump'){goWeek(Number(t.value));return}
 if(t.id==='destination-week'){
  const list=$('dinner-destination');
  list.innerHTML=destinationOptions(dinnerMoveContext.from,Number(t.value));
  const empty=!list.options.length;
  document.querySelector('[data-a="confirmdinnermove"]').disabled=empty;
  if(empty)$('dinner-destination-preview').textContent='Choose another week to swap dinners.';
  else dinnerDestinationPreview();
  return;
 }
 switch(t.dataset.change){case'dinnerdestination':dinnerDestinationPreview();return;case'cookstep':{const view=cookingView();view.steps[k]=t.checked;view.selectedStep=t.checked?null:Number(k);updateCookingSelection(false);if(t.checked&&document.activeElement===t)t.closest('.cook-step').querySelector('.step-select').focus({preventScroll:true});saveUI();if($('cook-step-progress'))$('cook-step-progress').textContent=Object.values(view.steps).filter(Boolean).length+'/'+catalog[modalContext.id].steps.length+' done';return}case'purchase':(state.purchased[week]??={})[k]=t.checked;break;case'prep':(state.prep[week]??={})[k]=t.checked;break;case'metric':(priv.journal[key(selected)]??={})[k]=t.value;save();return;case'experiment':priv.experiments=t.checked?[...new Set([...priv.experiments,k])]:priv.experiments.filter(x=>x!==k);break;default:if(t.id==='filter'){filter=t.value;render();return}if(t.id==='journalDate'){selected=Number(t.value);week=whichWeek(selected);browsing=true;render();$('journalDate').focus({preventScroll:true});return}if(t.id==='variation'){rememberCookingView();let c=modalContext;if(c.i!=null){(state.variations[key(c.i)]??={})[c.type]=t.value;save()}showRecipe(c.id,c.i,c.type,c.qty,t.value);render();return}if(t.id==='rating'){let c=modalContext;state.ratings[c.id+'|'+c.variation]=t.value;save();toast('Rating saved');return}if(t.id==='import'){try{let s=JSON.parse(await t.files[0].text());if(!validImport(s))throw Error('Invalid household file');if(confirm('Replace this device’s household planner? Private progress will stay unchanged.')){state=s;blockedStores.delete(STORE);save();$('modal').close();render();toast('Household imported')}}catch(err){toast('Import failed: '+err.message)}return}return}save();render()});
document.addEventListener('input',e=>{if(e.target.id==='search'){query=e.target.value;let pos=e.target.selectionStart;render();$('search').focus();$('search').setSelectionRange(pos,pos)}});
document.addEventListener('submit',e=>{if(!['manualForm','pantryForm'].includes(e.target.id))return;e.preventDefault();let value=new FormData(e.target).get('item').trim();if(!value)return;if(value.length>(e.target.id==='manualForm'?180:100)||/[\r\n]/.test(value)){toast('Use one ingredient per line and a shorter name.');return;}if(e.target.id==='manualForm'){(state.manual[week]??=[]).push(value);save();render()}else{if(!state.pantry.includes(value))state.pantry.push(value);save();pantry();render()}});
// Device presentation preferences remain separate from household and wellness exports.
const UI_STORE=cloud?'in-the-bank:'+cloud.identity.userId+':ui':'in-the-bank:ui:v1';
const cookingStack=[];
let ui={artwork:BANK_ARTWORKS[0].id,cooking:{}};
try{
 const saved=JSON.parse(localStorage.getItem(UI_STORE));
 if(saved&&BANK_ARTWORKS.some(a=>a.id===saved.artwork))ui.artwork=saved.artwork;
 if(saved?.cooking&&typeof saved.cooking==='object'&&!Array.isArray(saved.cooking)){
  const flags=x=>x&&typeof x==='object'?Object.fromEntries(Object.entries(x).filter(([k,v])=>/^\d+$/.test(k)&&typeof v==='boolean')):{};
  for(const [k,v] of Object.entries(saved.cooking))if(v&&typeof v==='object'){
   const recipe=catalog[k.split('|')[0]],stepVersion=recipe?.stepVersion||1;
   let steps=flags(v.steps);
   // A previously completed single-paragraph recipe means all its split actions
   // were completed. Preserve that checklist when upgrading the presentation.
   if(stepVersion===2&&v.stepVersion!==2)steps=steps[0]?Object.fromEntries(recipe.steps.map((_,i)=>[i,true])):{};
   // Rewritten instructions have different actions; old step numbers cannot
   // mark those new actions complete. Keep presentation state, reset the checks.
   if(stepVersion>=3&&v.stepVersion!==stepVersion)steps={};
   ui.cooking[k]={ingredients:flags(v.ingredients),steps,stepVersion,selectedStep:stepVersion>=3&&v.stepVersion!==stepVersion?null:Number.isInteger(v.selectedStep)?v.selectedStep:null,left:Number.isFinite(v.left)?v.left:0,page:Number.isFinite(v.page)?v.page:0,drawer:!!v.drawer,drawerLayout:!!v.drawerLayout};
  }
 }
}catch{/* Presentation preferences can safely return to defaults. */}
function saveUI(){try{localStorage.setItem(UI_STORE,JSON.stringify(ui));issues.delete('ui')}catch{issues.set('ui','Could not save this device’s painting and cooking checklist preferences.')}status()}
function cookingView(){const c=modalContext;const k=c.id+'|'+c.variation+'|'+num(c.qty);return ui.cooking[k]??={ingredients:{},steps:{},stepVersion:catalog[c.id].stepVersion||1,selectedStep:null,left:0,page:0,drawer:true}}
function rememberCookingView(){
 if(!$('modal').classList.contains('cook-modal')||!modalContext)return;
 const view=cookingView();
 view.left=document.querySelector('.cooking-ingredients')?.scrollTop||0;
 view.page=document.querySelector('.cook-reading')?.scrollTop||0;
 view.drawer=!!document.querySelector('.ingredient-drawer')?.open;
 saveUI();
}
$('modal').addEventListener('cancel',rememberCookingView);
function dailyQuoteMarkup(date=new Date()){
 const quote=DailyQuotes.forDate(date);
 return `<figure class="daily-quote" data-daily-quote="${DailyQuotes.dateKey(date)}" aria-label="Daily habit quote"><blockquote><p>“${ESC(quote.text)}”</p></blockquote><figcaption>— <a href="${ESC(quote.source)}" target="_blank" rel="noopener" title="${ESC(quote.work)}" aria-label="${ESC(quote.author+', '+quote.work)}">${ESC(quote.author)}</a></figcaption></figure>`;
}
function refreshDailyQuote(){const quote=document.querySelector('[data-daily-quote]'),date=new Date();if(quote&&quote.dataset.dailyQuote!==DailyQuotes.dateKey(date))quote.outerHTML=dailyQuoteMarkup(date)}
function scheduleDailyQuote(){setTimeout(()=>{refreshDailyQuote();scheduleDailyQuote()},DailyQuotes.untilTomorrow()+50)}
scheduleDailyQuote();document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshDailyQuote()});window.addEventListener('pageshow',refreshDailyQuote);
function dashboard(){
 const bankLink=linked()?`<button class="bank-shortcut" data-a="nav" data-v="progress"><span>${bankCount()} of ${total()} ${total()===1?'day':'days'} in the bank</span>${icon('progress')}</button>`:'<p class="sub">Your personal history is separate until both records are linked.</p>';
 if(journey.complete)return `<section class="intro"><div class="eyebrow">PLAN COMPLETE</div><h2>${total()===1?'One day':'All '+total()+' days'}<br>complete.</h2><p>Your household finished the plan at its own pace.</p></section><section class="card"><h3>Your recipes are still here.</h3><p>Revisit any plan day, or undo its completion to reopen it.</p><button class="full" data-a="day" data-i="${total()-1}">Review the plan</button></section>${bankLink}${dailyQuoteMarkup()}`;
 const i=today,r=catalog[meal(i,'dinner')],v=getVariant(i,'dinner');
 const next=i+1<total()?meal(i+1,'lunch'):null;
 const lunch=next==='leftover'?'Leftover '+r.name:next?catalog[next].name:isReset()?'A flexible holiday lunch':'This is the last planned day.';
 const tasks=prepTasks(),done=tasks.filter(t=>state.prep[week]?.[t.id]).length;
 const count=groceryRows().filter(r=>!stocked(r.name)&&!state.purchased[week]?.[r.key]).length;
 const shopping=shoppingFor(week).status;
 return `<section class="today-heading" aria-label="Today"><div class="eyebrow">DAY ${i+1} · WEEK ${whichWeek(i)+1}</div><h2 class="sr-only">Today</h2></section><section class="card dinner-feature"><div class="row"><span class="eyebrow">CURRENT DAY’S DINNER</span><button class="circle-button" data-a="recipe" data-id="${r.id}" data-i="${i}" data-type="dinner" aria-label="Open current day’s dinner">${icon('arrow')}</button></div><button class="recipeLink feature-title" data-a="recipe" data-id="${r.id}" data-i="${i}" data-type="dinner">${ESC(r.name)}</button><p>${r.kind==='takeout'?'Takeout · '+servings(i,'dinner')+' portions':ESC(theme(i))+' · '+r.mins+' minutes · '+servings(i,'dinner')+' portions'}${v?' · '+ESC(v):''}</p><div class="tomorrow"><span class="eyebrow">${next||isReset()?'NEXT DAY’S LUNCH':'END OF PLAN'}</span><p>${ESC(lunch)}</p></div></section><div class="dashboard-grid"><button class="card shortcut prep-shortcut" data-a="cookview" data-v="prep">${icon('package')}<h3>Weekly<br>Cookup</h3><span>${done} of ${tasks.length} tasks done</span><span class="track"><span class="fill" style="width:${done/tasks.length*100}%"></span></span></button><section class="card shortcut shopping-shortcut"><button class="shortcut-link" data-a="nav" data-v="shop">${icon('shop')}<h3>Shopping<br>list</h3><span>${shopping==='done'?'Shopping done':shopping==='ordered'?'Order placed':count+' items to gather'}</span></button>${shoppingControls(week,true)}</section></div>${linked()?`<button class="card reflection reflection-shortcut" data-a="reflection"><span class="eyebrow">DAILY REFLECTION</span><span class="row"><h3>How are you<br>feeling today?</h3><span class="circle-button">${icon('arrow')}</span></span></button>`:''}${bankLink}${dailyQuoteMarkup()}<section class="day-finish"><p class="small">${linked()?'Bank':'Complete'} this day when you’re ready to move your household’s plan forward.</p>${completionButton(i)}</section>`;
}
function bankMosaic(){
 // A later run never inherits the original reset's private tile assignments.
 const originalId='legacy/'+cloud?.identity.householdId;
 const original=dynamic&&model.runId!==originalId&&Object.keys(cloud.store.view.original).length>0;
 const tile=i=>original?cloud.store.view.original[originalId+'/day/d'+(i+1)]:i<total()&&priv.bank[key(i)];
 const filled=Array.from({length:26},(_,i)=>tile(i)).filter(Boolean).length;
 const privateDay=dynamic?`<section class="card">
  <h3>${fmt(selected)}</h3>
  <button class="full ghost spaced" data-a="bank" data-i="${selected}" aria-pressed="${!!priv.bank[key(selected)]}" ${canBank(selected)?'':'disabled'}>${priv.bank[key(selected)]?'Remove from my bank':'Bank this day privately'}</button>
  <p class="small">Only you see this. It won’t advance your household plan.</p></section>`:'';

 const art=BANK_ARTWORKS.find(a=>a.id===ui.artwork)||BANK_ARTWORKS[0];
 const rows=[4,5,4,5,4,4],tiles=[];let index=0;
 rows.forEach((cols,row)=>{for(let col=0;col<cols;col++)tiles.push({i:index++,x:col*1000/cols+7,y:row*860/6+7,w:1000/cols-14,h:860/6-14,span:20/cols})});
 const rect=t=>`<rect x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" rx="20"/>`;
 const completed=journey.completed;
 return `<section class="intro bank-intro"><div class="eyebrow">YOUR JOURNEY</div><div class="row"><h2>Days in<br>the bank.</h2><span class="milestone">${bankCount()} of ${total()}</span></div></section>${privateDay}<section class="card mosaic-card"><div class="row"><h3>${original?'Original mosaic':'Your daily mosaic'}</h3><strong>${Math.round(filled/26*100)}%</strong></div><div class="mosaic" aria-label="${ESC(art.title)} mosaic. One tile for each banked day."><svg class="mosaic-canvas" viewBox="0 0 1000 860" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="banked-tiles">${tiles.filter(t=>tile(t.i)).map(rect).join('')}</clipPath></defs><g fill="var(--bg)">${tiles.map(rect).join('')}</g><image href="${ESC(art.image)}" width="1000" height="860" preserveAspectRatio="xMidYMid slice" clip-path="url(#banked-tiles)"/></svg><div class="mosaic-grid">${tiles.map(t=>`<button class="bankday ${tile(t.i)?'banked':''} ${!original&&!journey.complete&&t.i===today?'current':''}" style="grid-column:span ${t.span}" data-a="bank" data-i="${t.i}" ${original||!canBank(t.i)?'disabled':''} aria-pressed="${!!tile(t.i)}" aria-label="Day ${t.i+1} · ${tile(t.i)?'banked':'not banked'}"><span>${String(t.i+1).padStart(2,'0')}${tile(t.i)?' ✓':''}</span></button>`).join('')}</div></div><p>${original?'Your original 26 days. This painting is saved separately.':total()>26?'This painting shows your first 26 days. All banked days count above.':'One tile for each privately banked day.'}</p><div class="painting-credit"><a href="${ESC(art.sourceUrl)}" target="_blank" rel="noopener">${ESC(art.title)} ↗</a><span>${ESC(art.artist)} · ${ESC(art.date)}</span><span>Art Institute of Chicago · Public domain / CC0</span></div></section><section class="card bank-totals"><div><b>${bankCount()} banked</b><b>${completed} plan days complete</b></div><p>Your mosaic is private. Bank Day moves the household plan forward and banks it for you. Tapping a mosaic tile only changes your private progress.</p></section>${journey.complete?'':completionButton(today)}<details class="artwork-library card"><summary>Choose your painting <span>${BANK_ARTWORKS.length} works</span></summary><p class="sub">Public-domain paintings with colors that echo our palette. Changing paintings keeps your banked days.</p><div class="artwork-grid">${BANK_ARTWORKS.map(a=>`<button class="artwork-choice ${a.id===art.id?'selected':''}" data-a="artwork" data-id="${a.id}" aria-pressed="${a.id===art.id}"><img src="${a.image}" alt="${ESC(a.alt)}" loading="lazy" width="320" height="250"><b>${ESC(a.title)}</b><span>${ESC(a.artist)}</span><span class="palette-matches">${a.paletteMatches.map(m=>`<i style="background:${m.target}" title="${ESC(m.token)}"></i>`).join('')}<span class="sr-only">Palette: ${a.paletteMatches.map(m=>m.token).join(', ')}</span></span></button>`).join('')}</div></details><p class="program-caption">${total()} plan ${total()===1?'day':'days'} · at your household’s pace</p>`;
}
function importLegacy(kind){try{const value=JSON.parse(localStorage.getItem(kind==='household'?'in-the-bank:v1':'in-the-bank:private:v1'));if(!(kind==='household'?engine.validImport(value):validPrivate(value)))throw Error('The previous device record is invalid; the original has been kept.');if(!confirm(kind==='household'?'Replace your shared household plan with the previous device plan? It will sync to household members.':'Copy previous private check-ins into this account, replacing its current check-ins? They will sync privately to your Supabase account.'))return;if(kind==='household')state=value;else priv=value;save();settings();render();toast('Copied into your account; the original device record is kept.')}catch(error){toast(error.message)}}
document.addEventListener('click',event=>{const action=event.target.closest('[data-a]')?.dataset.a;if(action==='legacyhousehold'||action==='legacywellness')importLegacy(action==='legacyhousehold'?'household':'wellness');if(action==='cloudrecovery')exportJSON({original:cloud.recoveryCopy()},'in-the-bank-device-recovery.json')});
function cloudSettings(){return `<h3 class="spaced">Your account</h3><p class="sub">${ESC(cloud.identity.email)} · ${ESC(cloud.identity.role)}</p><button class="full ghost spaced" data-a="cloudretry">Sync now</button><button class="full ghost spaced" data-a="cloudserver">Load server version</button>${cloud.identity.role==='owner'?'<button class="full ghost spaced" data-a="cloudinvite">Create household invite code</button>':''}<label class="label" for="household-code">Join a household</label><input id="household-code" type="text" maxlength="64" autocomplete="off"><button class="full ghost spaced" data-a="cloudjoin">Join household</button>${cloud.store.recoveryKey||cloud.store.multiple?'<button class="full ghost spaced" data-a="cloudrecovery">Export device recovery copy</button>':''}${localStorage.getItem('in-the-bank:v1')?'<button class="full ghost spaced" data-a="legacyhousehold">Import previous device plan</button>':''}${localStorage.getItem('in-the-bank:private:v1')?'<button class="full ghost spaced" data-a="legacywellness">Import previous private check-ins</button>':''}<button class="full spaced" data-a="cloudlogout">Sign out</button>`}
if(program)program.change=()=>{
 if(cloud.store.closed)return;
 status();
 const next=program.read();
 if(!next||next.runId!==model.runId){location.reload();return}
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(same(next.state,state)&&same(next.priv,priv)&&same(next.defs,model.defs))return;
 const focus=document.activeElement,focusId=focus.id;
 const notes=focusId==='notes',cursor=notes?focus.selectionStart:0;
 const oldHeading=$('program-day').textContent;
 refreshProgram();render();
 if(notes&&$('notes')){
  $('notes').closest('details').open=true;
  $('notes').focus({preventScroll:true});$('notes').setSelectionRange(cursor,cursor);
 }else if(focusId&&$(focusId))$(focusId).focus({preventScroll:true});
 else if(!$('modal').open&&focus!==document.body&&oldHeading!==$('program-day').textContent)$('app').focus({preventScroll:true});
};
else if(cloud)cloud.onChange(message=>{if(message)issues.set('cloud',message);else issues.delete('cloud');status()},(kind,value)=>{if(kind==='household')state=value;else priv=value;render()});
render();status();
// navigator.onLine is a hint. The public worker file bypasses the shell cache.
async function checkConnection(){
  const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),4000);
  try{const response=await fetch('./sw.js',{cache:'no-store',signal:controller.signal});connectionUnavailable=!response.ok}
  catch{connectionUnavailable=true}
  finally{clearTimeout(timeout);status()}
}
checkConnection();window.addEventListener('online',checkConnection);window.addEventListener('offline',status);
