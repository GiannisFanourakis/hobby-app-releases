'use strict';
const fs=require('node:fs');
function extract(html,channel){
 const match=html.match(/(?:var\s+)?ytInitialPlayerResponse\s*=\s*(\{.+?\});\s*(?:<\/script>|var |(?:\(function))/s);
 if(!match)return null;
 const data=JSON.parse(match[1]),v=data.videoDetails,live=data.microformat?.playerMicroformatRenderer?.liveBroadcastDetails;
 if(!channel.youtubeChannelId||v?.channelId!==channel.youtubeChannelId||!/^[-\w]{11}$/.test(v.videoId)||v.isPrivate||(live?.isLiveNow!==true&&v.isLive!==true)||Date.parse(live?.endTimestamp)<=Date.now()||data.playabilityStatus?.playableInEmbed!==true)return null;
 return {videoId:v.videoId,programmeTitle:String(v.title||'').slice(0,250)};
}
async function refresh(cat){
 let count=0;
 const queue=cat.channels.filter(c=>c.kind==='live');
 async function worker(){
  while(queue.length){
   const c=queue.shift();
   if(!/^https:\/\/www\.youtube\.com\/@[\w.-]+\/live$/.test(c.source))continue;
   try{
    const r=await fetch(c.source,{signal:AbortSignal.timeout(12000)});
    if(!r.ok)throw Error('HTTP '+r.status);
    const item=extract(await r.text(),c);
    if(!item)throw Error('no confirmed broadcast');
    Object.assign(c,item,{checked:new Date().toISOString()});
    count++;console.log('Live',c.number,c.videoId);
   }catch(e){console.warn('::warning::Channel '+c.number+' retained previous ID. '+e.message.slice(0,60))}
  }
 }
 await Promise.all([worker(),worker(),worker()]);
 return count;
}
module.exports={extract,refresh};
if(require.main===module){
 const cat=require('./channels.json');
 refresh(cat).then(n=>{
  console.log('Confirmed live pages',n);
  if(n&&!process.argv.includes('--dry-run'))fs.writeFileSync(__dirname+'/channels.json',JSON.stringify(cat,null,2)+'\n');
  if(!n)process.exitCode=2;
 });
}
