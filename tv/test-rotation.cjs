'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(require('node:path').join(__dirname,'player.js'),'utf8');
const parts=[
src.slice(src.indexOf('function unavailableProgramme('),src.indexOf('function error(')),
src.slice(src.indexOf('const playableList='),src.indexOf('let previousChannel=')),
src.slice(src.indexOf('function validProgrammes('),src.indexOf('async function loadCatalog(')),
src.slice(src.indexOf('function rotate('),src.indexOf('function renderChannels(')),
src.slice(src.indexOf('function startFallback('),src.indexOf('async function playYT('))
];
const item=(id,seconds=300)=>({id:id.repeat(11),title:id,seconds});
const a=item('a'),b=item('b'),c=item('c'),d=item('d');
const make=(number,programmes)=>({number,kind:'recorded',title:'Recorded',programmes});
const base=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'channels.json'),'utf8'));
function harness(channel,last,options={}){
 const ctx={catalog:base.channels.map(x=>x.number===channel.number?channel:x),selected:channel.number,run:1,slot:last?{item:last,offset:0}:null,standby:false,explicitPause:false,fallbackActive:!!options.fallback,fallbackRetryAt:options.retryAt??Date.now()+600000,attempted:new Set(),navigator:{onLine:true},remoteCatalog:'https://example.test/catalogue',AbortSignal,ID:/^[A-Za-z0-9_-]{11}$/,NHK:base.channels[0].source,EPOCH:Date.UTC(2026,11,14,15),Date,calls:[],fetches:0};
 ctx.localStorage={getItem:()=>JSON.stringify(options.health||[])};ctx.dispose=()=>ctx.calls.push(['dispose']);ctx.renderTitle=()=>{};ctx.notice=()=>{};ctx.playYT=(c,id)=>ctx.calls.push(['play',ctx.slot.item.id,id]);ctx.tune=(n,auto)=>ctx.calls.push(['tune',n,auto]);ctx.fetch=async()=>{ctx.fetches++;return{ok:true,json:async()=>({schema:1,sports:base.sports,channels:ctx.catalog.map(x=>x.number===channel.number?(options.fresh||channel):x)})}};
 vm.createContext(ctx);vm.runInContext(parts.join('\n'),ctx);return ctx;
}
(async()=>{
 let filtered=harness(make(2,[a,b,c]),a,{health:[{videoId:b.id,code:150,at:Date.now()},{videoId:b.id,code:150,at:Date.now()}]});await filtered.advanceRecorded(filtered.catalog[1]);assert.equal(filtered.slot.item.id,c.id);
 let h=harness(make(2,[a,b]),a);await h.advanceRecorded(h.catalog[1]);assert.equal(h.slot.item.id,b.id);assert.equal(h.fetches,0);
 h=harness(make(2,[a,b]),b);await h.advanceRecorded(h.catalog[1]);assert.equal(h.slot.item.id,a.id);assert.equal(h.fetches,0);
 h=harness(make(8,[a,b]),b,{fresh:make(8,[c,d])});await h.advanceRecorded(h.catalog[7]);assert.equal(h.slot.item.id,c.id);assert.equal(h.slot.next.id,d.id);assert.equal(h.fetches,1);
 h=harness(make(14,[a,b]),b);h.fetch=async()=>{throw Error('offline')};await h.advanceRecorded(h.catalog[13]);assert.equal(h.slot.item.id,a.id);
 h=harness(make(15,[a,b]),b);let release;h.fetch=()=>new Promise(r=>release=r);const task=h.advanceRecorded(h.catalog[14]);h.run++;h.standby=true;release({ok:false});await task;assert.equal(h.calls.filter(x=>x[0]==='play').length,0);
 h=harness(make(8,[a,b]),d);await h.advanceRecorded(h.catalog[7]);assert.equal(h.slot.item.id,a.id);
 const live={number:16,kind:'live',title:'TOKYO MX',videoId:'l'.repeat(11),checked:'2026-12-16T12:00:00Z',fallbackProgrammes:[a,b]};
 h=harness(live,null);assert.equal(h.startFallback(live,1),true);assert.equal(h.fallbackActive,true);assert.equal(h.calls.at(-1)[0],'play');
 h=harness(live,b,{fallback:true,retryAt:0,fresh:{...live,videoId:'n'.repeat(11)}});await h.advanceRecorded(live);assert.deepEqual(h.calls.at(-1),['tune',16,true]);
 h=harness(live,b,{fallback:true,retryAt:0});await h.advanceRecorded(live);assert.equal(h.slot.item.id,a.id);assert.equal(h.calls.at(-1)[0],'play');
 h=harness(live,b,{fallback:true,retryAt:0,fresh:{...live,fallbackProgrammes:[c,d]}});await h.advanceRecorded(live);assert.equal(h.slot.item.id,c.id);
 h=harness(make(8,[a,b]),b,{fresh:make(8,[c,c])});await h.advanceRecorded(h.catalog[7]);assert.equal(h.slot.item.id,a.id);
 console.log('PASS next episode, rotation wrap, refreshed programme list, offline fallback, standby cancellation, stale slot, TOKYO MX fallback/recovery and invalid metadata');
})().catch(e=>{console.error(e);process.exitCode=1;});
