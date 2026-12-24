'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const cat=require('./channels.json'),old=require('./releases/18/channels.json');
const sumo=cat.sports[0];
assert.equal(sumo.number,18);
assert.match(sumo.tournament,/^20\d\d-(01|03|05|07|09|11)$/);
const [year,month]=sumo.tournament.split('-').map(Number);
const names={1:'一月',3:'三月',5:'五月',7:'七月',9:'九月',11:'九州'};
const tag='令和'+(year-2018)+'年'+names[month]+'場所';
for(const row of sumo.programmes){
 assert.ok(row.title.normalize('NFKC').includes(tag),row.title);
 assert.doesNotMatch(row.title,/アーカイブ|昭和|平成/);
}
const src=fs.readFileSync(__dirname+'/player.js','utf8');
const ctx={AbortController,AbortSignal,setTimeout,clearTimeout,location:{hostname:'localhost'},catalog:[],remoteCatalog:'remote',ID:/^[\w-]{11}$/,NHK:cat.channels[0].source,
 fetch:async u=>({ok:true,json:async()=>structuredClone(u.startsWith('channels.json')?cat:old)}),run:1,standby:false,explicitPause:false,navigator:{onLine:true}};
vm.createContext(ctx);
vm.runInContext(src.slice(src.indexOf('function validProgrammes'),src.indexOf('function rotate('))+src.slice(src.indexOf('async function boundaryCatalogue'),src.indexOf('async function advanceRecorded')),ctx);
(async()=>{
 ctx.catalog=await ctx.loadCatalog(true);
 assert.equal(ctx.catalog[17].tournament,sumo.tournament);
 assert.equal((await ctx.boundaryCatalogue(ctx.catalog[17],1)).tournament,sumo.tournament);
 console.log('PASS single tournament and stale catalogue protection at startup and rotation');
})().catch(e=>{console.error(e);process.exitCode=1});
