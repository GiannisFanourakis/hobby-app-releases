'use strict';
const fs=require('node:fs'),path=require('node:path');
const file=path.join(__dirname,'channels.json');
const key=process.env.YOUTUBE_DATA_API_KEY;
const {mergeArchive,limitFor,isProgrammeTitle,knownInvalidIds}=require('./archive-policy.cjs');
const idOK=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{11}$/.test(x);
const channelOK=x=>typeof x==='string'&&/^UC[A-Za-z0-9_-]{22}$/.test(x);
const threeHours=3*3600000;
const dayMs=24*3600000;
async function request(endpoint,params){const url=new URL('https://www.googleapis.com/youtube/v3/'+endpoint);for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));url.searchParams.set('key',key);let response;try{response=await fetch(url,{signal:AbortSignal.timeout(15000)});}catch{throw Error(endpoint+' connection failure');}if(!response.ok)throw Error(endpoint+' HTTP '+response.status);return response.json();}
function validLive(v){return v&&idOK(v.id)&&v.snippet?.liveBroadcastContent==='live'&&v.status?.embeddable===true&&v.status?.privacyStatus==='public'&&!v.liveStreamingDetails?.actualEndTime;}
function isoSeconds(s){const m=/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s||'');return m?(Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0)):0;}
async function resolveChannel(c,call){if(channelOK(c.youtubeChannelId))return c.youtubeChannelId;const r=await call('channels',{part:'id,contentDetails',forHandle:'@'+c.handle,maxResults:1});const id=r.items?.[0]?.id;if(!channelOK(id))throw Error('handle unavailable');c.youtubeChannelId=id;return id;}
async function refreshLive(catalog,call,now=Date.now()){
 const channels=catalog.channels.filter(c=>c.kind==='live');
 const ids=channels.map(c=>c.videoId).filter(idOK);
 const liveById=new Map();if(ids.length){const r=await call('videos',{part:'snippet,status,liveStreamingDetails',id:ids.join(',')});for(const v of r.items||[])liveById.set(v.id,v);}
 let checked=0,searched=0;for(const c of channels){try{
 const current=liveById.get(c.videoId);if(validLive(current)&&(!c.youtubeChannelId||c.youtubeChannelId===current.snippet.channelId)){if(channelOK(current.snippet.channelId))c.youtubeChannelId=current.snippet.channelId;c.programmeTitle=current.snippet.title;c.checked=new Date(now).toISOString();checked++;continue;}
 const last=Date.parse(c.searchAttemptAt||'');if(Number.isFinite(last)&&now-last<threeHours){console.log('Channel '+c.number+': search cooldown');continue;}
 const channelId=await resolveChannel(c,call);c.searchAttemptAt=new Date(now).toISOString();searched++;
 const r=await call('search',{part:'snippet',channelId,eventType:'live',type:'video',videoEmbeddable:'true',maxResults:5,order:'date'});
 const candidates=(r.items||[]).map(x=>x.id?.videoId).filter(idOK);if(!candidates.length){console.log('Channel '+c.number+': no public live result; retaining prior ID');continue;}
 const videos=await call('videos',{part:'snippet,status,liveStreamingDetails',id:candidates.join(',')});
 const v=(videos.items||[]).find(x=>validLive(x)&&x.snippet.channelId===channelId);if(!v){console.log('Channel '+c.number+': no embeddable live result; retaining prior ID');continue;}c.videoId=v.id;c.programmeTitle=v.snippet.title;c.checked=new Date(now).toISOString();checked++;
 }catch(e){console.log('Channel '+c.number+': '+e.message+'; retaining prior ID');}}
 return {checked,searched};
}
const bsSources={
 bstbsOfficial:[
 ['https://www.youtube.com/@BSTBS6/videos',250,x=>x.seconds>=240&&/レトロぶらり旅|Retro Stroll/i.test(x.title)],
 ['https://www.youtube.com/playlist?list=PLgnsmqQq_8mlKGCHA0KCHnQAJOiM1hhQd',60,x=>x.seconds>=180&&/人生の金言/.test(x.title)]
 ],
 BSAsahi:[
 ['https://www.youtube.com/channel/UCQ7n0a3oNWimyA0bJhitX8w/videos',60,x=>x.seconds>=300],
 ['https://www.youtube.com/@uchidanshari/videos',20,x=>x.seconds>=1200],
 ['https://www.youtube.com/@BSAsahi/videos',250,x=>x.seconds>=1000&&/トップの源流/.test(x.title)],
 ['https://www.youtube.com/channel/UCzo6bfsIf9Oo3P9_xLFJaNA/videos',20,x=>x.seconds>=175&&x.seconds<=200]
 ]};
const filters={tokyomxnews9813:x=>x.seconds>=120,tvknewslink:x=>x.seconds>=120,toei_jidaigeki:x=>x.seconds>=1200&&/(?:第\s*\d+\s*話\s*\[公式\]|\bEpisode\s*\d+\b|Kutsukake Tokijiro.*\bPart\s*\d+)/iu.test(String(x.title).normalize('NFKC'))};
const unique=rows=>[...new Map(rows.map(x=>[x.id,x])).values()];
function weave(groups){const rows=[];for(let i=0;i<Math.max(0,...groups.map(g=>g.length));i++)for(const g of groups)if(g[i])rows.push(g[i]);return unique(rows);}
async function archive(url,limit,filter,call){
 const u=new URL(url);let playlist=u.searchParams.get('list');
 if(!playlist){const parts=u.pathname.split('/').filter(Boolean);const q=parts[0]?.startsWith('@')?{forHandle:parts[0]}:parts[0]==='channel'&&channelOK(parts[1])?{id:parts[1]}:null;if(!q)throw Error('unsupported archive source');
 const r=await call('channels',{part:'contentDetails',...q,maxResults:1});playlist=r.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;}
 if(typeof playlist!=='string'||!playlist)throw Error('uploads unavailable');
 let next,ids=[];do{const r=await call('playlistItems',{part:'contentDetails',playlistId:playlist,maxResults:Math.min(50,limit-ids.length),...(next?{pageToken:next}:{})});ids.push(...(r.items||[]).map(x=>x.contentDetails?.videoId).filter(idOK));next=r.nextPageToken;}while(next&&ids.length<limit);
 const all=[];for(let i=0;i<ids.length;i+=50){const r=await call('videos',{part:'snippet,status,contentDetails',id:ids.slice(i,i+50).join(',')});for(const x of r.items||[]){const item={id:x.id,title:String(x.snippet?.title||'').slice(0,250),seconds:isoSeconds(x.contentDetails?.duration),...(x.snippet?.defaultAudioLanguage?{defaultAudioLanguage:x.snippet.defaultAudioLanguage}:{})};if(idOK(item.id)&&item.seconds>0&&x.status?.embeddable===true&&['public','unlisted'].includes(x.status?.privacyStatus)&&!['live','upcoming'].includes(x.snippet?.liveBroadcastContent)&&isProgrammeTitle(item.title)&&filter(item))all.push(item);}}
 return unique(all);
}
async function invalidPrevious(rows,call){const invalid=[];const ids=(rows||[]).map(x=>x.id).filter(idOK);for(let i=0;i<ids.length;i+=50){const r=await call('videos',{part:'status',id:ids.slice(i,i+50).join(',')});for(const v of r.items||[]){if(idOK(v.id)&&(v.status?.embeddable===false||(v.status?.privacyStatus&&!['public','unlisted'].includes(v.status.privacyStatus))))invalid.push(v.id);}}return invalid;}
async function refreshArchives(catalog,call,now=Date.now()){const exclusions=knownInvalidIds(now);let checked=0;for(const c of catalog.channels.filter(x=>(x.kind==='recorded'&&x.handle)||x.number===16)){
 if(now-Date.parse((c.number===16?c.fallbackChecked:c.checked)||'')<6*3600000)continue;const last=Date.parse(c.archiveAttemptAt||'');if(Number.isFinite(last)&&now-last<6*3600000)continue;c.archiveAttemptAt=new Date(now).toISOString();
 try{let rows;if(bsSources[c.handle]){const groups=[];for(const [url,limit,filter] of bsSources[c.handle])groups.push(await archive(url,limit,filter,call));rows=weave(groups);}else{rows=(await archive(c.number===16?'https://www.youtube.com/@tokyomxnews9813/videos':c.source,Math.max(150,limitFor(c.handle)),filters[c.handle]||(()=>false),call)).slice(0,limitFor(c.handle));}
 rows=rows.filter(x=>!exclusions.includes(x.id));if(rows.length<2){console.log('Archive '+c.number+': no sufficient programmes; retained existing catalogue');continue;}const old=c.number===16?c.fallbackProgrammes:c.programmes;const invalidIds=[...exclusions,...await invalidPrevious(old,call)];if(c.number===16){c.fallbackProgrammes=mergeArchive(c.handle,c.fallbackProgrammes,rows,{invalidIds});c.fallbackChecked=new Date(now).toISOString();}else{c.programmes=mergeArchive(c.handle,c.programmes,rows,{invalidIds});c.checked=new Date(now).toISOString();}checked++;
 }catch(e){console.log('Archive '+c.number+': '+e.message+'; retained existing catalogue');}}
 return checked;}
async function main(){if(!key){console.log('YouTube Data API credential not configured');process.exitCode=2;return;}const catalog=JSON.parse(fs.readFileSync(file,'utf8'));const old=JSON.stringify(catalog);const result=await refreshLive(catalog,request);const archives=await refreshArchives(catalog,request);await require('./world.cjs').discover(catalog,archive,request);for(const c of catalog.channels){if(c.programmes){const kept=require('./archive-policy.cjs').withoutExpired(c.programmes);if(kept.length)c.programmes=kept}}if(JSON.stringify(catalog)!==old)fs.writeFileSync(file,JSON.stringify(catalog,null,2)+'\n');console.log('Verified live '+result.checked+'/9, search requests '+result.searched+', archives refreshed '+archives);if(!result.checked&&!archives)process.exitCode=2;}
module.exports={refreshLive,refreshArchives,archive,isoSeconds,validLive};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});