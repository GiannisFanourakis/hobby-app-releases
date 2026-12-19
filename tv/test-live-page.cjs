const {extract}=require('./live-page.cjs'),assert=require('node:assert/strict');
const c={youtubeChannelId:'official'},v={channelId:'official',videoId:'abcdefghijk',title:'News'};
const check=(live,video=v,embed=true)=>extract('var ytInitialPlayerResponse = '+JSON.stringify({videoDetails:video,microformat:{playerMicroformatRenderer:{liveBroadcastDetails:live}},playabilityStatus:{playableInEmbed:embed}})+';</script>',c);
const on={isLiveNow:true,endTimestamp:'2099-01-01'};
assert.equal(check(on).videoId,v.videoId);
assert.equal(check({}, {...v,isLive:true}).videoId,v.videoId);
assert.equal(check(on,{...v,channelId:'other'}),null);
assert.equal(check(on,v,false),null);
assert.equal(check({isLiveNow:false}),null);
assert.equal(check({...on,endTimestamp:'2020-01-01'}),null);
console.log('PASS official live eligibility');

const src=require('fs').readFileSync(__dirname+'/player.js','utf8');
const load=src.slice(src.indexOf('async function loadCatalog('),src.indexOf('function rotate('));
const rows=n=>[{kind:'live',number:1,videoId:String(n),checked:new Date(n*1000).toISOString()}];
async function checkFeeds(values,current,winner){
 const ctx={location:{hostname:'giannisfanourakis.github.io'},catalog:rows(current),AbortController,setTimeout,clearTimeout,remoteCatalog:'remote',validCatalog:x=>x,fetch:async()=>{
  const n=values.shift();if(!n)throw Error('offline');return {ok:true,json:async()=>rows(n)}
 }};
 const result=await require('vm').runInNewContext(load+';loadCatalog(true)',ctx);
 assert.equal(result[0].videoId,String(winner));
}
Promise.all([checkFeeds([1,2,3],0,3),checkFeeds([1,4,3],0,4),checkFeeds([2,0,0],5,5),checkFeeds([1,0,0],0,1)]).then(()=>console.log('PASS newest feed wins, offline fallback, no stale rollback'));
