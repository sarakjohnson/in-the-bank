'use strict';
process.env.TZ='America/Denver';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {quotes,forDate,dateKey,untilTomorrow}=require('../quotes.js');
test('the bank has thirty distinct attributed quotations with source links',()=>{
 assert.equal(quotes.length,30);assert.equal(new Set(quotes.map(q=>q.id)).size,30);
 assert.equal(new Set(quotes.map(q=>q.text)).size,30);
 assert.ok(quotes.every(q=>q.text&&q.author&&q.work&&new URL(q.source).protocol==='https:'));
 assert.ok(Object.isFrozen(quotes)&&quotes.every(Object.isFrozen));
});
test('each local day keeps one quote, cycles all thirty, then wraps',()=>{
 const seen=[];
 for(let i=0;i<30;i++){
  const morning=new Date(2026,10,29+i,0,0),evening=new Date(2026,10,29+i,23,59);
  assert.equal(forDate(morning).id,forDate(evening).id);seen.push(forDate(morning).id);
 }
 assert.equal(new Set(seen).size,30);
 assert.equal(forDate(new Date(2026,11,29)).id,seen[0]);
 assert.equal(forDate(new Date(2026,10,28)).id,quotes[29].id);
});
test('local midnight changes quotes independently of UTC midnight and plan progress',()=>{
 const before=new Date('2026-11-30T06:59:59.000Z'),after=new Date('2026-11-30T07:00:00.000Z');
 assert.equal(dateKey(before),'2026-11-29');assert.equal(dateKey(after),'2026-11-30');
 assert.notEqual(forDate(before).id,forDate(after).id);assert.equal(untilTomorrow(before),1000);
});
test('DST changes do not skip or repeat quotes; timers use the next local midnight',()=>{
 const spring=new Date(2027,2,14),fall=new Date(2027,10,7);
 assert.equal(untilTomorrow(spring),23*3600000);assert.equal(untilTomorrow(fall),25*3600000);
 for(const date of [spring,fall]){
  const previous=new Date(date.getFullYear(),date.getMonth(),date.getDate()-1),next=new Date(date.getFullYear(),date.getMonth(),date.getDate()+1);
  const index=quotes.indexOf(forDate(date));
  assert.equal(quotes.indexOf(forDate(previous)),(index+29)%30);assert.equal(quotes.indexOf(forDate(next)),(index+1)%30);
 }
 for(const invalid of [new Date(NaN),'2026-11-29'])assert.throws(()=>forDate(invalid),/valid local date/);
});
