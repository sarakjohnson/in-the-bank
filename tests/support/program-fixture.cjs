'use strict';
const {recipes,dinners,household}=require('../helpers.cjs');
const {createPrograms,appendWeeks,repeatRun}=require('../../programs.js');
const {createStorage}=require('../../program-storage.js');
const {createClient}=require('../../program-client.js');
const home='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const userId='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const identity={userId,householdId:home,role:'owner'};
const seed={recipes,dinners};
const model=createClient(seed);
function fixture(key='second'){
 const plans=createPrograms(seed),codec=createStorage(seed);
 const original=plans.adaptHousehold(home,household());
 const week={id:'extra',days:plans.reset.weeks[1].days.map((d,i)=>({...d,id:'extra'+i}))};
 const extended=appendWeeks(repeatRun(original,key),[week]);
 function run(program,archive){
  const {shared}=codec.project(program);
  const runId=program.run.id;
  const weeks=shared.weeks;
  if(!archive){
   for(const w of weeks.slice(0,4))for(const d of w.days)w.completed[runId+'/day/'+d.id]=true;
   weeks[4].manual=['Synthetic item'];
  }
  return {runId,revision:2,meta:shared.meta,archive:archive?shared.household:null,weekCount:weeks.length,recipes:[],weeks};
 }
 const active=run(extended,false);
 const file={format:'in-the-bank.household',version:1,householdId:home,revision:3,
  household:codec.project(extended).shared.household,runs:[run(original,true),active]};
 const data={household_id:home,role:'owner',household_revision:3,household:file.household,wellness_revision:2,
  wellness:{version:2,experiments:[],unresolved:{bank:{},journal:{}}}};
 const state={userId,data,run:{...active,weeks:active.weeks.slice(3)},position:4,personal:[]};
 const shared={action:'edit',runId:active.runId,weeks:[{...active.weeks[4],manual:['Edited']}]};
 const personal={action:'private-save',runId:active.runId,week:{id:active.weeks[4].id,version:2,
  bank:{[active.runId+'/day/extra0']:true},journal:{[active.runId+'/day/extra0']:{Notes:'Only me'}}}};
 return structuredClone({file,state,shared,personal});
}
module.exports={fixture,model,identity,home,userId};
