/* Household cooking revisions. Purchased ingredients and component yields stay in data.js. */
(function(root){
 'use strict';
 const clone=value=>JSON.parse(JSON.stringify(value));
 const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
 const text=(value,max)=>typeof value==='string'&&value.length>0&&value.length<=max&&!/[\r\n]/.test(value);
 const fields=['version','mins','steps','stepIngredients','pantryIngredients','notes','stepVersion'];
 const networkFailure=error=>!error?.status&&!error?.code&&/failed to fetch|load failed|networkerror|fetcherror/i.test(error?.message||'');
 function apply(catalog,dinners,rows){
  if(!Array.isArray(rows)||rows.length>100)throw Error('Invalid household recipes. Existing recipes have been kept.');
  const candidate=clone(catalog),seen=new Set();
  for(const row of rows){
   if(!record(row)||Object.keys(row).length!==3||!['recipe_id','content','revision'].every(k=>Object.hasOwn(row,k))||!Object.hasOwn(catalog,row.recipe_id)||seen.has(row.recipe_id)||!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('Invalid household recipe record. Existing recipes have been kept.');
   const c=row.content;
   if(!record(c)||Object.keys(c).length!==fields.length||!fields.every(k=>Object.hasOwn(c,k))||c.version!==1||!Number.isInteger(c.mins)||c.mins<0||c.mins>240||!Number.isSafeInteger(c.stepVersion)||c.stepVersion<3||!text(c.notes,6000)||!Array.isArray(c.steps)||c.steps.length<1||c.steps.length>50||!c.steps.every(s=>text(s,2000))||!Array.isArray(c.stepIngredients)||c.stepIngredients.length!==c.steps.length||!Array.isArray(c.pantryIngredients)||c.pantryIngredients.length>30||!c.pantryIngredients.every(a=>Array.isArray(a)&&a.length===3&&Number.isFinite(a[0])&&a[0]>0&&text(a[1],40)&&text(a[2],180)))throw Error('Invalid household recipe content. Existing recipes have been kept.');
   const {version,...content}=c;
   Object.assign(candidate[row.recipe_id],clone(content));seen.add(row.recipe_id);
  }
  const domain=typeof module!=='undefined'&&module.exports?require('./engine.js'):root.BankEngine;
  const engine=domain.createEngine(candidate,dinners);
  engine.validateCatalog();
  for(const id of seen){
   const recipe=candidate[id],used=new Set(recipe.steps.flatMap((_,index)=>engine.stepReferences(id,index)));
   recipe.ingredients.forEach((_,i)=>{if(!used.has('ingredient:'+i))throw Error('Unmapped recipe ingredient: '+id)});
   recipe.pantryIngredients.forEach((_,i)=>{if(!used.has('pantry:'+i))throw Error('Unmapped pantry ingredient: '+id)});
   (recipe.components||[]).forEach(([component])=>{if(!used.has('component:'+component))throw Error('Unmapped recipe component: '+id)});
  }
  // Nothing changes until the complete response passes validation.
  for(const id of seen)Object.assign(catalog[id],candidate[id]);
  return rows.length;
 }
 async function load({client,storage,userId,householdId,catalog,dinners}){
  const key=`in-the-bank:${userId}:${householdId}:recipes:v1`;
  let result;
  try{result=await client.from('itb_recipe_content').select('recipe_id,content,revision').eq('household_id',householdId)}catch(error){result={error}}
  if(result.error){
   // A denied request must never grant access through a previously cached household.
   if(!networkFailure(result.error))throw Error('Could not load household recipes: '+result.error.message);
   const raw=storage.getItem(key);
   if(raw===null)return {message:'Updated recipes are unavailable offline on this device. Showing the original recipes; connect and reload to load the revisions.'};
   let rows;try{rows=JSON.parse(raw);apply(catalog,dinners,rows)}catch{throw Error('The saved household recipes could not be read. The original copy has been kept; reconnect and reload.');}
   return {message:'Offline · using this account’s saved recipe revisions.'};
  }
  apply(catalog,dinners,result.data);
  try{
   const old=storage.getItem(key);
   if(old!==null){
    try{apply(clone(catalog),dinners,JSON.parse(old))}catch{storage.setItem(key+':recovery:'+Date.now(),old)}
   }
   storage.setItem(key,JSON.stringify(result.data));
  }catch{return {message:'Updated recipes loaded, but could not be saved for offline use. Keep this page open.'}}
  return {message:''};
 }
 const api={apply,load};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BankRecipes=api;
})(globalThis);
