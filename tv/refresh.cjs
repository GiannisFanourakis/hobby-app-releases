'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process');
const root=__dirname, file=path.join(root,'channels.json');
const {mergeArchive,limitFor,isProgrammeTitle,knownInvalidIds}=require('./archive-policy.cjs');
const exclusions=knownInvalidIds();
const catalog=JSON.parse(fs.readFileSync(file,'utf8'));
const idOK=x=>/^[A-Za-z0-9_-]{11}$/.test(x);
const publicOK=x=>!x.availability||['public','unlisted'].includes(x.availability);
const clipOK=x=>idOK(x.id)&&Number.isFinite(x.duration)&&x.duration>0&&publicOK(x)&&!exclusions.includes(x.id)&&isProgrammeTitle(x.title)&&!['is_live','is_upcoming'].includes(x.live_status);
const seriesFilter={
 toei_jidaigeki:x=>x.duration>=1200&&/(?:第\s*\d+\s*話\s*\[公式\]|\bEpisode\s*\d+\b|Kutsukake Tokijiro.*\bPart\s*\d+)/iu.test(String(x.title).normalize('NFKC')),
 tvknewslink:x=>x.duration>=120
};
function query(url,live,limit=60){return new Promise(ok=>execFile('yt-dlp',['--ignore-config','--skip-download',...(live?['--no-playlist']:['--flat-playlist','--playlist-end',String(limit)]),'--socket-timeout','8','--retries','0','--extractor-retries','0','--print','%(.{id,title,duration,availability,live_status})j',url],{timeout:30000,maxBuffer:1048576,windowsHide:true},(err,out)=>{if(err)return ok(null);ok(out.split(/\r?\n/).flatMap(l=>{try{return [JSON.parse(l)]}catch{return []}}));}))}
function programme(x){return {id:x.id,title:String(x.title||'').slice(0,250),seconds:Math.round(x.duration)}}
const bsSources={
 bstbsOfficial:[
 ['https://www.youtube.com/@BSTBS6/videos',250,x=>x.duration>=240&&/レトロぶらり旅|Retro Stroll/i.test(x.title)],
 ['https://www.youtube.com/playlist?list=PLgnsmqQq_8mlKGCHA0KCHnQAJOiM1hhQd',60,x=>x.duration>=180&&/人生の金言/.test(x.title)]
 ],
 BSAsahi:[
 ['https://www.youtube.com/channel/UCQ7n0a3oNWimyA0bJhitX8w/videos',60,x=>x.duration>=300],
 ['https://www.youtube.com/@uchidanshari/videos',20,x=>x.duration>=1200],
 ['https://www.youtube.com/@BSAsahi/videos',250,x=>x.duration>=1000&&/トップの源流/.test(x.title)],
 ['https://www.youtube.com/channel/UCzo6bfsIf9Oo3P9_xLFJaNA/videos',20,x=>x.duration>=175&&x.duration<=200]
 ]};
const unique=rows=>[...new Map(rows.map(x=>[x.id,x])).values()];
function weave(groups){const rows=[];for(let i=0;i<Math.max(0,...groups.map(g=>g.length));i++)for(const g of groups)if(g[i])rows.push(g[i]);return unique(rows);}
async function refresh(c){
 if(c.kind==='hls'||!c.handle)return false;
 const now=Date.now();if(c.kind==='recorded'&&c.checked&&now-Date.parse(c.checked)<6*3600000&&!process.argv.includes('--all'))return false;
 if(c.kind==='live'){
  if(c.number===16&&(!c.fallbackChecked||now-Date.parse(c.fallbackChecked)>=6*3600000||process.argv.includes('--all'))){const archive=await query('https://www.youtube.com/@tokyomxnews9813/videos',false,150);const fresh=unique((archive||[]).filter(x=>clipOK(x)&&x.duration>=120&&!['is_live','is_upcoming'].includes(x.live_status)).map(programme));if(fresh.length>=2){c.fallbackProgrammes=mergeArchive(c.handle,c.fallbackProgrammes,fresh,{invalidIds:exclusions});c.fallbackChecked=new Date().toISOString();}}
  const rows=await query(c.source,true);const x=rows?.find(x=>idOK(x.id)&&x.live_status==='is_live'&&publicOK(x));
  if(!x){console.log(c.number+' live unavailable or resolver blocked; retained last verified ID');return c.number===16&&Boolean(c.fallbackChecked&&Date.parse(c.fallbackChecked)>=now);}
  c.videoId=x.id;c.programmeTitle=String(x.title||'').slice(0,250);c.checked=new Date().toISOString();return true;
 }
 if(bsSources[c.handle]){
  const groups=[];let failures=0;
  for(const [url,limit,filter] of bsSources[c.handle]){const rows=await query(url,false,limit);if(rows===null){failures++;groups.push([]);continue;}groups.push(rows.filter(x=>clipOK(x)&&filter(x)).map(programme));}
  const fresh=weave(groups);if(failures||fresh.length<2){console.log(c.number+' incomplete archive refresh; kept last verified catalogue');return false;}
  c.programmes=mergeArchive(c.handle,c.programmes,fresh,{invalidIds:exclusions});c.checked=new Date().toISOString();return true;
 }
 const rows=await query(c.source,false,Math.max(150,limitFor(c.handle)));if(!rows)return false;
 const fresh=unique(rows.filter(x=>clipOK(x)&&seriesFilter[c.handle]?.(x)).map(programme)).slice(0,limitFor(c.handle));
 if(fresh.length<2)return false;
 c.programmes=mergeArchive(c.handle,c.programmes,fresh,{invalidIds:exclusions});c.checked=new Date().toISOString();return true;
}
(async()=>{let changed=0;const jobs=catalog.channels.filter(c=>c.kind==='live'||c.handle);for(let i=0;i<jobs.length;i+=3){const rs=await Promise.all(jobs.slice(i,i+3).map(refresh));changed+=rs.filter(Boolean).length;}
for(const c of catalog.channels){if(!c.programmes)continue;const kept=require('./archive-policy.cjs').withoutExpired(c.programmes);if(kept.length&&kept.length<c.programmes.length){c.programmes=kept;changed++}}
if(changed){fs.writeFileSync(file,JSON.stringify(catalog,null,2)+'\n');}
for(const c of catalog.channels)console.log(JSON.stringify({n:c.number,kind:c.kind,id:c.videoId||null,count:c.programmes?.length||0,checked:c.checked||null}));
console.log('Refreshed '+changed+' sources');const world=require('node:child_process').spawnSync(process.execPath,[path.join(root,'world.cjs')],{stdio:'inherit',timeout:230000});if(world.status!==0)console.warn('World refresh unavailable; retained previous mix');if(!changed)process.exitCode=2;
})().catch(e=>{console.error(e.message);process.exitCode=1;});