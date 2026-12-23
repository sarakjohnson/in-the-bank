(function(root){
 'use strict';
 const defaultPantry=['salt','black pepper','olive oil','garlic','ground cumin','ground ginger','cinnamon','ground coriander','cayenne','allspice','ground cloves','nutmeg','turmeric','smoked paprika','chili powder','rice vinegar','sesame seeds'];
 const householdDefaults=()=>({version:1,meals:{},variations:{},pantry:[...defaultPantry],purchased:{},prep:{},dinner:2,lunch:1,breakfast:1,manual:{},ratings:{}});
 const privateDefaults=()=>({bank:{},journal:{},experiments:[]});
 const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
 function validPrivate(value){
  if(!record(value)||Object.keys(value).some(k=>!['bank','journal','experiments'].includes(k)))return false;
  return record(value.bank)&&Object.entries(value.bank).every(([date,done])=>/^2026-(11-(29|30)|12-(0[1-9]|1[0-9]|2[0-4]))$/.test(date)&&typeof done==='boolean')
   &&record(value.journal)&&Object.values(value.journal).every(j=>record(j)&&Object.values(j).every(v=>typeof v==='string'))
   &&Array.isArray(value.experiments)&&value.experiments.every(x=>typeof x==='string');
 }
 // JSONB can reorder object keys. Array order still carries meaning.
 function equal(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const names=Object.keys(a);
  return names.length===Object.keys(b).length&&names.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
 }
 const api={equal,defaultPantry,householdDefaults,privateDefaults,validPrivate};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BankState=api;
})(globalThis);
