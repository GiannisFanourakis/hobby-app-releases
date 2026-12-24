'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {discover,mix}=require('./world.cjs'),cat=require('./channels.json');
const c=cat.channels[16],all=cat.channels.flatMap(x=>x.programmes||x.fallbackProgrammes||[]);
assert.equal(c.number,17);assert.equal(c.title,'世界と暮らし');assert.equal(new Set(all.map(x=>x.id)).size,all.length);
const src=fs.readFileSync(__dirname+'/player.js','utf8'),ctx={EPOCH:Date.UTC(2026,11,14,15),ID:/^[\w-]{11}$/,NHK:cat.channels[0].source};
vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf('function validProgrammes'),src.indexOf('async function loadCatalog'))+src.slice(src.indexOf('function rotate('),src.indexOf('function renderChannels')),ctx);
assert.equal(ctx.validCatalog(cat).length,19);
const total=c.programmes.reduce((s,x)=>s+x.seconds,0),start=Date.UTC(2026,11,18,4);
assert.equal(ctx.rotate(c,start).item.id,c.programmes[0].id);
assert.equal(ctx.rotate(c,start+total*1000-1000).item.id,c.programmes.at(-1).id);
assert.equal(ctx.rotate(c,start+total*1000).item.id,c.programmes[0].id);
assert.equal(new Set(mix(c.programmes).map(x=>x.id)).size,c.programmes.length);
const days=Array.from({length:Math.floor(total/86400)},()=>new Set());let s=0;
for(const x of c.programmes){days[Math.floor(s/86400)]?.add(x.topic);s+=x.seconds}
console.log('PASS full rotation, hours',total/3600,'minimum topics per full day',Math.min(...days.map(d=>d.size)));
(async()=>{const before=c.programmes.length;const now=Date.parse(c.checked)+86400001;
const r=await discover(cat,async()=>[c.programmes[0],{id:'abcdefghijk',title:'予告',seconds:1700},{id:'xyzqrzabcde',title:'海外の生活',seconds:1700}],null,now);
assert.equal(r,1);assert.equal(c.programmes.length,before+1);
assert.equal(await discover(cat,async()=>{throw Error('offline')},null,now+86400001),0);assert.equal(c.programmes.length,before+1);
console.log('PASS automatic discovery rejects duplicate IDs and previews, keeps schedule offline')})().catch(e=>{console.error(e);process.exitCode=1});

for(const startHour of [0,6,12,18,23]){const rows=mix(c.programmes,{startHour});assert.equal(rows.length,c.programmes.length);assert.equal(new Set(rows.map(x=>x.id)).size,rows.length);assert.equal(rows.reduce((s,x)=>s+x.seconds,0),total);}
console.log('PASS scheduling at multiple local start hours without programme loss');

for(const at of [Date.UTC(2027,2,28),Date.UTC(2027,9,31),start+total*1000]){
 const sample=require('./releases/14/channels.json').channels[16];
 const ordered=ctx.scheduled(sample,at);
 assert.deepEqual([...ordered].map(x=>x.id).sort(),sample.programmes.map(x=>x.id).sort());
 assert.equal(ctx.scheduled(sample,at),ordered);
 assert.equal(ctx.scheduled(cat.channels[1],at),cat.channels[1].programmes);
}
