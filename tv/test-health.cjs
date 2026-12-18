'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const s=fs.readFileSync(__dirname+'/player.js','utf8'),store=new Map();
const ctx={localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}};
vm.createContext(ctx);vm.runInContext(s.slice(s.indexOf('function recordHealth'),s.indexOf('function error(')),ctx);
const now=Date.now(),key='konandai.web.health';
ctx.recordHealth(17,'abcdefghijk',150,now-8*86400000);
for(let i=0;i<205;i++)ctx.recordHealth(17,'abcdefghijk',150,now+i);
const rows=JSON.parse(store.get(key));assert.equal(rows.length,200);assert.equal(rows[0].at,now+5);assert.equal(rows[0].code,150);
store.set(key,'invalid');assert.doesNotThrow(()=>ctx.recordHealth(17,'abcdefghijk',150,now));
console.log('PASS bounded local playback health history and storage failure safety');

store.delete(key);ctx.recordHealth(17,'abcdefghijk',150,now);assert.equal(ctx.unavailableProgramme('abcdefghijk',now),false);ctx.recordHealth(17,'abcdefghijk',100,now);assert.equal(ctx.unavailableProgramme('abcdefghijk',now),true);assert.equal(ctx.unavailableProgramme('abcdefghijk',now+86400001),false);assert.equal(ctx.unavailableProgramme('other',now),false);console.log('PASS repeated permanent errors expire after 24 hours');

const a={id:'abcdefghijk'},b={id:'bbbbbbbbbbb'},planned={item:a,offset:42,next:b};const pick=ctx.healthySlot([a,b],planned);assert.equal(pick.item.id,b.id);assert.equal(pick.offset,0);assert.equal(ctx.healthySlot([a],planned),planned);assert.equal(ctx.healthySlot([a,b],{item:b,offset:12,next:a}).offset,12);console.log('PASS healthy slot selection preserves healthy offsets and all-failed fallback');
