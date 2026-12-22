'use strict';
const assert=require('node:assert/strict');
const {fixture,home,userId}=require('./program-fixture.cjs');
const {recipes}=require('../helpers.cjs');

function sample(short){
 const {file,state}=fixture(),run=file.runs[1];
 if(short){
  run.meta={...run.meta,templateWeeks:1,templateId:'quick',title:'Just today'};
  run.weeks=[{...run.weeks[0],days:[run.weeks[0].days[0]],completed:{}}];
 }else{
  const fifth=run.weeks[4];
  run.weeks.push({...fifth,id:run.runId+'/week/final',days:fifth.days.splice(5),manual:[]});
  fifth.days[0].dinner='cakes';
  fifth.days[0].variations={dinner:'Smoky'};
  fifth.days[1].dinner='d2';
  fifth.days[2].theme='<b>Not markup</b>';
 }
 run.weekCount=run.weeks.length;
 return {file,state,home,userId};
}

module.exports=async function programViews(browser,port,signIn,name){
 for(const path of ['/','/in-the-bank/'])for(const width of [320,390])for(const short of [true,false]){
  const context=await browser.newContext({viewport:{width,height:844},hasTouch:true,isMobile:true,timezoneId:'America/Denver'});
  const p=await context.newPage(),errors=[];
  p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(e.message));
  const nav=t=>p.locator('#nav [data-v='+t+']').click();
  const idle=()=>p.waitForFunction(()=>!BankCloud.store.running&&!BankCloud.store.hasPending());
  const layout=async label=>{
   const dimensions=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
   assert.ok(dimensions[0]>=dimensions[1],label+' '+dimensions);
  };
  const header=async day=>{
   const text='Day '+String(day).padStart(2,'0')+' / '+(short?1:33);
   await p.locator('#program-day').filter({hasText:text}).waitFor();
   assert.equal(await p.locator('#program-day').innerText(),text);
  };
  const jump=async w=>{
   await p.locator('#week-jump').selectOption(String(w));
   await p.locator('.week strong').filter({hasText:'Week '+(w+1)+' of 6'}).waitFor();
  };
  async function partner(next){
   await p.evaluate(async({home,next})=>{
    const key='fixture:server:household:'+home,shared=JSON.parse(localStorage.getItem(key));
    const file=JSON.parse(localStorage.getItem('fixture:program')),run=file.runs[1];
    let i=0;
    for(const w of run.weeks){
     w.completed={};
     for(const day of w.days)if(++i<next)w.completed[run.runId+'/day/'+day.id]=true;
    }
    localStorage.setItem('fixture:program',JSON.stringify(file));
    localStorage.setItem(key,JSON.stringify({...shared,revision:shared.revision+1}));
    await BankCloud.retry();
   },{home,next});
  }
  try{
   await p.goto('http://127.0.0.1:'+port+path);
   await p.locator('#auth-submit').waitFor();
   await p.evaluate(({home,userId,file,state})=>{
    localStorage.setItem('fixture:program',JSON.stringify(file));
    localStorage.setItem('fixture:server:household:'+home,JSON.stringify({data:state.data.household,revision:3}));
    localStorage.setItem('fixture:server:wellness:'+userId,JSON.stringify({data:state.data.wellness,revision:2}));
   },sample(short));
   await signIn(p);
   await header(short?1:27);
   const date=await p.locator('[data-daily-quote]').getAttribute('data-daily-quote');
   const lengths=short?[1]:[8,7,7,4,5,2];
   let first=1;
   for(const [w,n] of lengths.entries()){
    if(!short)await partner(first);
    await header(first);
    await layout('today');
    assert.equal(await p.locator('[data-daily-quote]').getAttribute('data-daily-quote'),date);
    const label=n===1?'Day 1':'Days '+first+'–'+(first+n-1);
    for(const tab of ['plan','shop','cook','progress']){
     await nav(tab);
     assert.equal(await p.locator('.week .sub').innerText(),label);
     await layout(tab);
     if(tab==='plan'){
      assert.equal(await p.locator('.day').count(),n);
      assert.equal(await p.locator('[data-dinner-handle]').count(),short?0:n);
      assert.ok(await p.locator('.day').evaluateAll(buttons=>buttons.every(b=>b.offsetWidth>=44&&b.offsetHeight>=44)));
     }
     if(tab==='progress'){
      assert.equal(await p.locator('#journalDate option').count(),n);
      assert.equal(await p.locator('.mosaic-grid button').count(),26);
     }
    }
    await nav('today');
    first+=n;
   }
   if(short){
    assert.doesNotMatch(await p.locator('.tomorrow').innerText(),/holiday/i);
    await p.locator('[data-a=complete]').tap();await idle();
    await p.getByText('Review the plan').click();
    assert.equal(await p.locator('.day.selected').getAttribute('data-i'),'0');
    await p.locator('[data-a=complete]').press('Enter');await idle();await header(1);
   }else{
    await partner(27);
    await nav('plan');
    await p.locator('.day[data-i="28"]').tap();
    assert.equal(await p.locator('[data-a=complete]').isDisabled(),true);
    assert.equal(await p.locator('.day.selected').getAttribute('data-i'),'28');
    assert.equal(await p.locator('#app b').filter({hasText:'Not markup'}).count(),0);
    await jump(0);
    await p.locator('.day[data-i="2"]').tap();
    await header(27);
    assert.equal(await p.locator('[data-a=complete]').innerText(),'Reopen Day 3');
    await nav('shop');await partner(28);
    await header(28);
    assert.equal(await p.locator('.week .sub').innerText(),'Days 1–8');
    await nav('progress');await p.locator('#journalDate').selectOption('4');
    await partner(27);
    assert.equal(await p.locator('#journalDate').inputValue(),'4');
    assert.equal(await p.evaluate(()=>localStorage.getItem('fixture:program-writes')),null);
    await nav('today');
    const dinner=async(id,lunch)=>{
     assert.equal(await p.locator('.feature-title').innerText(),recipes[id].name);
     assert.match(await p.locator('.tomorrow p').innerText(),lunch);
     assert.equal(await p.locator('.shopping-status-title').innerText(),'Week 5');
    };
    await dinner('cakes',/Leftover Salmon cakes/);
    await p.locator('[data-a=complete]').press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.tagName),'H2');
    await idle();await p.reload();await header(28);await dinner('d2',/Backup/);
    await nav('shop');assert.equal(await p.locator('#week-jump').inputValue(),'4');
    await nav('plan');await p.locator('.day[data-i="26"]').tap();
    await p.locator('[data-a=complete]').tap();await idle();
    await p.reload();await header(27);await dinner('cakes',/Leftover Salmon cakes/);
    await nav('progress');
    assert.equal(await p.locator('#journalDate').inputValue(),'26');
    await p.locator('[data-quick-note]').first().tap();await idle();
    await nav('plan');await p.locator('[data-dinner-handle][data-i="26"]').press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'destination-week');
    await p.locator('#destination-week').selectOption('0');
    assert.equal(await p.locator('#dinner-destination option').count(),8);
    await p.locator('#dinner-destination').selectOption('0');
    await p.locator('[data-a=confirmdinnermove]').press('Enter');
    await p.locator('#modal').waitFor({state:'hidden'});await idle();
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.i),'26');
    await jump(0);
    assert.match(await p.locator('.dinner-day').first().innerText(),/Smoky/);
    await nav('progress');await jump(4);
    assert.equal(await p.locator('[data-quick-note]').first().getAttribute('aria-pressed'),'true');
    await nav('today');await partner(33);await header(33);
    assert.doesNotMatch(await p.locator('.tomorrow').innerText(),/holiday/i);
    await p.locator('[data-a=complete]').tap();await idle();await p.reload();
    await p.getByText('Review the plan').press('Enter');
    assert.equal(await p.locator('.day.selected').getAttribute('data-i'),'32');
    await layout('final review');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS '+name+' '+path+' '+width+'px '+(short?'one day':'33 days'));
  }finally{await context.close()}
 }
};
