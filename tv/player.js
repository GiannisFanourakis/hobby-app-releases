'use strict';
const $=id=>document.getElementById(id);
const remoteCatalog='https://raw.githubusercontent.com/GiannisFanourakis/hobby-app-releases/main/tv/channels.json';
const ID=/^[A-Za-z0-9_-]{11}$/;
const NHK='https://masterpl.hls.nhkworld.jp/hls/wp/live/master.m3u8';
const EPOCH=Date.UTC(2026,11,14,15);
let catalog=[],selected=1,run=0,yt=null,video=null,hls=null,api=null,timer=null,playing=false,muted=false,started=false,slot=null,blocked=false,attempted=new Set(),playbackTimer=null,recoveryTimer=null,stalledSince=0,lastPosition=null,recoveryAttempts=0,explicitPause=false;
try{selected=Math.min(19,Math.max(1,Number(localStorage.getItem('konandai.web.channel'))||1));muted=localStorage.getItem('konandai.web.muted')==='true';}catch{}
const state=()=>catalog.find(c=>c.number===selected);
let fallbackActive=false,fallbackRetryAt=0;
const playableList=c=>fallbackActive&&c?.number===16?c.fallbackProgrammes||[]:c?.kind==="recorded"?(c.number===17&&c.activeOrder||c.programmes||[]):[];
const isRecorded=c=>c?.kind==="recorded"||(fallbackActive&&c?.number===16);
let previousChannel=selected,standby=false,volume=100,digitTimer=null,pendingDigit='',volumeTimer;let recoveryRun=-1,goodSince=0;
try{const v=localStorage.getItem('konandai.web.volume');if(v!==null&&Number.isFinite(Number(v)))volume=Math.max(0,Math.min(100,Number(v)));}catch{}
const boot=window.__konandaiBoot;let restoreStandby=false;try{restoreStandby=localStorage.getItem('konandai.web.standby')==='true';}catch{}if(boot){selected=boot.channel;previousChannel=selected;volume=boot.volume;muted=boot.muted;restoreStandby=boot.standby;}

let preferences={limit:100,cc:false,stars:[]};
try{
 const saved=JSON.parse(localStorage.getItem('konandai.preferences'));
 if(saved){
  if([30,40,50,60,70,80,90,100].includes(saved.limit))preferences.limit=saved.limit;
  preferences.cc=saved.cc===true;
  if(Array.isArray(saved.stars))preferences.stars=saved.stars.filter(Number.isInteger);
 }
}catch{}
function savePreferences(){try{localStorage.setItem('konandai.preferences',JSON.stringify(preferences))}catch{}}
volume=Math.min(volume,preferences.limit);
function applyAudio(){if(video){try{video.volume=volume/100;video.muted=actualMute();}catch{}}if(yt&&ytReady){try{yt.setVolume(volume);actualMute()?yt.mute():yt.unMute();}catch{}}}
function syncMuteBadge(){const badge=$('muteBadge');badge.hidden=standby||!actualMute()||!$('volumeOsd').hidden;}
function hideVolume(){clearTimeout(volumeTimer);$('volumeOsd').hidden=true;syncMuteBadge();}
function audio(delta,toggleMute=false){if(standby)return;if(toggleMute){muted=autoMuted?false:!muted;}else{volume=Math.max(0,Math.min(preferences.limit,volume+delta));muted=false;}setAutoMuted(false);persist();applyAudio();$('mute').textContent=muted?'消音解除':'消音';$('volumeLabel').textContent=muted?'消音':'音量';$('volumeLevel').textContent=muted?'—':String(volume);$('volumeOsd').classList.toggle('muted',muted);$('volumeMeter').value=muted?0:volume;document.body.dataset.volume=String(volume);document.body.dataset.muted=String(muted);$('volumeOsd').hidden=false;syncMuteBadge();clearTimeout(volumeTimer);volumeTimer=setTimeout(hideVolume,3000);if(video&&Math.abs(video.volume-volume/100)>.01)notice('音量は端末で調整してください。');}
function power(){if(!catalog.length)return;if(!standby){standby=true;$('enableSound').hidden=true;++run;persist();clearTimeout(digitTimer);pendingDigit='';dispose();$('empty').hidden=true;$('notice').hidden=true;hideVolume();$('osd').classList.remove('visible');if($('guide').open)$('guide').close();if($('settingsDialog').open)$('settingsDialog').close();hideControls();document.body.dataset.standby='true';$('power').textContent='電源オン';}else{standby=false;document.body.dataset.standby='false';$('power').textContent='電源オフ';tune(selected,true);}}
function userTune(n){clearTimeout(digitTimer);pendingDigit='';tune(n,true);}
function numberTune(digit){clearTimeout(digitTimer);if(pendingDigit){const n=Number(pendingDigit+digit);pendingDigit='';if(n>=1&&n<=catalog.length)userTune(n);return;}if(digit==='1'){pendingDigit='1';digitTimer=setTimeout(()=>{pendingDigit='';userTune(1);},650);return;}if(digit==='0')userTune(previousChannel);else userTune(Number(digit));}
function runControl(action,value){if($('guide').open&&guideCommand(action))return;switch(action){case 'channel':userTune(value);break;case 'up':userTune(selected+1);break;case 'down':userTune(selected-1);break;case 'back':userTune(previousChannel);break;case 'volumeUp':audio(10);break;case 'volumeDown':audio(-10);break;case 'mute':audio(0,true);break;case 'power':power();break;case 'standby':if(!standby)power();break;case 'wake':if(standby)power();break;case 'playPause':if(!standby)playToggle();break;case 'retry':if(!standby)userTune(selected);break;case 'guide':if(!standby){if($('guide').open)$('guide').close();else openGuide();}break;case 'info':if(!standby)showOsd();break;case 'fullscreen':if(!standby)$('full').click();break;case 'settings':if(!standby)openSettings();break;}}

function setStatus(s){$('status').textContent=s;}
function notice(s){$('notice').textContent=s;}
function showStart(text){$('empty').hidden=false;setStatus(text);$('watch').hidden=false;}
function showMedia(){ $('empty').hidden=true;$('watch').hidden=true;}
function setPlaying(value){playing=value;if(value){try{localStorage.setItem('konandai.web.watched','true');}catch{}}$('pause').textContent=value?'一時停止':'再生';document.body.dataset.playback=value?'playing':'paused';}
function persist(){try{localStorage.setItem('konandai.web.channel',String(selected));localStorage.setItem('konandai.web.muted',String(muted));localStorage.setItem('konandai.web.volume',String(volume));localStorage.setItem('konandai.web.standby',String(standby));}catch{}}
function validProgrammes(list,max=1000){return Array.isArray(list)&&list.length>0&&list.length<=max&&new Set(list.map(x=>x?.id)).size===list.length&&list.every(x=>x&&typeof x.id==='string'&&ID.test(x.id)&&Number.isFinite(x.seconds)&&x.seconds>0&&typeof x.title==='string');}
// Older receivers require exactly 17 base channels. Validate the extension here.
function validCatalog(data){
 if(!Array.isArray(data?.channels)||data.channels.length!==17||!Array.isArray(data.sports)||data.sports.length!==2)throw Error('catalogue');
 data={...data,channels:data.channels.concat(data.sports)};
 if(data?.schema!==1||!Array.isArray(data.channels)||data.channels.length!==19)throw Error('catalogue');for(let i=0;i<19;i++){const c=data.channels[i];if(c.number!==i+1||typeof c.title!=='string'||!['hls','live','recorded'].includes(c.kind))throw Error('channel');if(c.kind==='hls'&&c.source!==NHK)throw Error('HLS');if(c.kind==='live'&&c.videoId&&!ID.test(c.videoId))throw Error('video');if(c.kind==='recorded'&&!validProgrammes(c.programmes,c.number===17?1400:1000))throw Error('programme');if(c.fallbackProgrammes!==undefined&&(c.number!==16||!validProgrammes(c.fallbackProgrammes)))throw Error('fallback');}return data.channels;}
async function loadCatalog(refresh=false){
 const minute='?minute='+Math.floor(Date.now()/60000);
 const urls=['channels.json'];
 if(refresh){
  urls.push(remoteCatalog+minute);
  if(location.hostname==='giannisfanourakis.github.io')urls.push('/hobby-app-releases/tv/channels.json'+minute);
 }
 const results=await Promise.all(urls.map(async url=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3500);
  try{
   const r=await fetch(url,{cache:'no-store',signal:controller.signal});
   if(r.ok)return validCatalog(await r.json());
  }catch{}finally{clearTimeout(timer)}
 }));
 const list=results[2]||results[1]||results[0];
 if(!list)throw Error('catalogue unavailable');
 // A cached catalogue can lag behind the bundled tournament.
 for(const rows of [...results,catalog]){
  const sumo=rows?.[17];
  if(sumo?.tournament && sumo.tournament>(list[17].tournament||''))list[17]=sumo;
 }
 for(const c of list.filter(x=>x.kind==='live')){
  for(const rows of [...results,catalog]){
   const src=rows?.[c.number-1];
   if(src?.kind==='live'&&src.videoId&&Date.parse(src.checked)>(Date.parse(c.checked)||0))
    Object.assign(c,{videoId:src.videoId,programmeTitle:src.programmeTitle,checked:src.checked});
  }
 }
 return list;
}
function rotate(c,at=Date.now()){const list=scheduled(c,at),sum=list.reduce((s,x)=>s+x.seconds,0);if(!sum)return null;let t=((at-(c.number===17?Date.UTC(2026,11,18,4):EPOCH+(c.number-2)*3600000))/1000%sum+sum)%sum;for(let i=0;i<list.length;i++){const x=list[i];if(t<x.seconds)return {item:x,offset:t,next:list[(i+1)%list.length]};t-=x.seconds;}return null;}

const cycles=new WeakMap();
function scheduled(c,at=Date.now()){
 const rows=c.programmes||[];
 if(c.number!==17||rows.length<4)return rows;
 const span=rows.reduce((t,x)=>t+x.seconds*1000,0);
 const epoch=Date.UTC(2026,11,18,4);
 const start=epoch+Math.floor((at-epoch)/span)*span;
 const cached=cycles.get(rows);
 if(cached?.start===start)return cached.list;
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Athens',hour:'2-digit',hourCycle:'h23'});
 const list=[rows[0]];
 let cursor=start+rows[0].seconds*1000;
 // Keep the cycle endpoints fixed and rearrange only nearby programmes.
 for(let i=1;i<rows.length-1;){
  const pool=[];
  let duration=0;
  while(i<rows.length-1&&duration<43200){duration+=rows[i].seconds;pool.push(rows[i++])}
  while(pool.length){
   const h=Number(clock.format(cursor));
   const themes=h<6?['rail','travel']:h<9?['nature','garden']:h<12?['world','greece']:h<15?['food','craft']:h<18?['travel','rail']:h<21?['history','world','nature']:['music','craft','travel'];
   const score=x=>Number(themes.includes(x.topic))*4+Number(h>=18&&h<21&&x.seconds>=1500&&themes.includes(x.topic))*2-Number(x.topic===list.at(-1).topic)*3;
   const best=pool.reduce((a,x,i)=>score(x)>score(pool[a])?i:a,0);
   const [item]=pool.splice(best,1);
   list.push(item);cursor+=item.seconds*1000;
  }
 }
 list.push(rows.at(-1));
 cycles.set(rows,{start,list});
 return list;
}
function renderChannels(){const div=$('channels');div.replaceChildren();for(const c of catalog){const b=document.createElement('button');b.className='channel';b.dataset.channel=c.number;b.setAttribute('aria-current',String(c.number===selected));const n=document.createElement('strong');n.textContent=String(c.number).padStart(2,'0');const t=document.createElement('span');t.textContent=c.title;b.append(n,t);b.addEventListener('click',()=>browseStation(c.number));div.append(b);}}
function renderTitle(){const c=state();if(!c)return;$('number').textContent=String(c.number).padStart(2,'0');$('station').textContent=fallbackActive&&c.number===16?c.title.replace('（ライブ）','（録画）'):c.title;$('mode').textContent=isRecorded(c)?'録画':'ライブ';$('programme').textContent=slot?.item.title||c.programmeTitle||'';for(const b of $('channels').children)b.setAttribute('aria-current',String(Number(b.dataset.channel)===selected));const a=$('official');let url=slot?'https://www.youtube.com/watch?v='+slot.item.id:c.source;try{const u=new URL(url);if(u.protocol==='https:'&&['www.youtube.com','masterpl.hls.nhkworld.jp'].includes(u.hostname)){a.href=url;a.hidden=false;}else a.hidden=true;}catch{a.hidden=true;}}
function dispose(keepYT=false){clearTimeout(timer);clearTimeout(playbackTimer);clearTimeout(recoveryTimer);timer=null;playbackTimer=null;recoveryTimer=null;lastPosition=null;stalledSince=0;goodSince=0;if(yt&&!keepYT){const old=yt;yt=null;ytReady=false;ytRequest=null;try{old.destroy()}catch{}}if(hls){hls.destroy();hls=null;}if(video){video.pause();video.removeAttribute('src');video.load();video=null;}if(!keepYT||!yt)$('videoSlot').replaceChildren();setPlaying(false);}
function recordHealth(channel,videoId,code,at=Date.now()){try{const key='konandai.web.health';let rows=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(rows))rows=[];rows=rows.filter(x=>x&&Number.isFinite(x.at)&&x.at>at-7*86400000);rows.push({channel,videoId,code,at});localStorage.setItem(key,JSON.stringify(rows.slice(-200)));}catch{}}
function unavailableProgramme(videoId,at=Date.now()){try{const rows=JSON.parse(localStorage.getItem('konandai.web.health')||'[]');return rows.filter(x=>x.videoId===videoId&&[100,101,150].includes(x.code)&&x.at>at-86400000).length>=2;}catch{return false;}}
function healthySlot(list,planned){if(!planned||!unavailableProgramme(planned.item.id))return planned;const i=list.findIndex(x=>x.id===planned.item.id);for(let n=1;n<list.length;n++){const j=(i+n)%list.length;if(!unavailableProgramme(list[j].id))return {item:list[j],offset:0,next:list[(j+1)%list.length]};}return planned;}
function error(id,message,skip=false){if(id!==run)return;const c=state();if(navigator.onLine&&!standby&&!explicitPause&&!fallbackActive&&c?.number===16&&c.fallbackProgrammes?.length&&startFallback(c,id))return;if(navigator.onLine&&skip&&isRecorded(c)&&slot&&attempted.size<8){attempted.add(slot.item.id);const list=playableList(c);const i=list.findIndex(x=>x.id===slot.item.id);const next=Array.from({length:list.length},(_,n)=>list[(i+n+1)%list.length]).find(x=>!attempted.has(x.id)&&!unavailableProgramme(x.id))||list.find(x=>!attempted.has(x.id));if(next){const nextId=++run;dispose(true);slot={item:next,offset:0,next:list[(list.indexOf(next)+1)%list.length]};renderTitle();notice('別の公式番組に切り替えています…');showStart('接続中…');$('watch').hidden=true;playYT(c,nextId);return;}}
 dispose();showStart(message);notice('自動的に再接続しています…');scheduleRecovery(id);}
function canRecover(id){return id===run&&started&&!standby&&!explicitPause&&!blocked;}
function scheduleRecovery(id,immediate=false){if(!canRecover(id)||document.hidden)return;clearTimeout(recoveryTimer);const delay=immediate?100:[3000,7000,15000,30000,60000][Math.min(recoveryAttempts++,4)];recoveryTimer=setTimeout(()=>{recoveryTimer=null;if(canRecover(id)&&!document.hidden)recover(id);},delay);}
function loadYT(){if(window.YT?.Player)return Promise.resolve();if(api)return api;api=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';const timeout=setTimeout(()=>{api=null;s.remove();reject(Error('YouTube API timeout'));},15000);window.onYouTubeIframeAPIReady=()=>{clearTimeout(timeout);resolve();};s.onerror=()=>{clearTimeout(timeout);api=null;s.remove();reject(Error('YouTube API'));};document.head.append(s);});return api;}
function armEnd(id,c){clearTimeout(timer);if(!slot||id!==run)return;const remaining=Math.max(1,slot.item.seconds-(yt?.getCurrentTime?.()||slot.offset));timer=setTimeout(()=>{if(id===run&&playing&&yt?.getPlayerState?.()===YT.PlayerState.ENDED)advanceRecorded(c);},remaining*1000+1200);}
let ytReady=false,ytRequest=null,autoMuted=false,mutedRetry=false;
function setAutoMuted(value){autoMuted=value;$('enableSound').hidden=!value||muted;syncMuteBadge();}
function actualMute(){return muted||autoMuted;}
function handleBlocked(id){
 if(id!==run)return;
 if(!mutedRetry&&!muted){mutedRetry=true;setAutoMuted(true);try{if(yt){yt.mute();yt.playVideo();}else if(video){video.muted=true;video.play().catch(()=>{if(id===run){blocked=true;video.controls=true;notice('再生ボタンを押してください。');}});}return;}catch{}}
 blocked=true;setPlaying(false);if(video)video.controls=true;notice('動画内の再生ボタンを押してください。');
}
let frameCC=false;
function startYTRequest(){
 const req=ytRequest;if(!req||req.id!==run||!ytReady||!yt)return;
 try{applyAudio();yt.loadVideoById({videoId:req.vid,startSeconds:req.offset});yt.playVideo();}catch{error(req.id,'動画に接続できません。',true);}
}
function startFallback(c,id){
 if(id!==run||standby||explicitPause||!c.fallbackProgrammes?.length)return false;
 fallbackActive=true;fallbackRetryAt=Date.now()+600000;const nextId=++run;dispose(true);attempted=new Set();
 slot=healthySlot(c.fallbackProgrammes,rotate({...c,programmes:c.fallbackProgrammes}));if(!slot){fallbackActive=false;return false;}
 renderTitle();notice('ライブ配信の再開まで録画ニュースを放送します。');playYT(c,nextId);return true;
}
async function boundaryCatalogue(c,id){
 if(!navigator.onLine)return c;
 try{
  const r=await fetch(remoteCatalog,{cache:'no-store',signal:AbortSignal.timeout(2500)});
  if(!r.ok)return c;
  const fresh=validCatalog(await r.json()).find(x=>x.number===c.number);
  if(id!==run||standby||explicitPause||!fresh||fresh.kind!==c.kind)return c;
  if(c.number===18&&(fresh.tournament||'')<(c.tournament||''))return c;
  if(fallbackActive&&!fresh.fallbackProgrammes?.length)return c;
  catalog=catalog.map(x=>x.number===c.number?fresh:x);return fresh;
 }catch{return c;}
}
async function advanceRecorded(c){
 const list=playableList(c),i=list.findIndex(x=>x.id===slot?.item.id);if(!list.length||standby||explicitPause)return;
 const wrap=i<0||i===list.length-1,checkLive=fallbackActive&&Date.now()>=fallbackRetryAt;const priorLive=c.videoId,priorChecked=c.checked;
 const nextId=++run;dispose(true);attempted=new Set();
 let item=list[(i+1)%list.length],next=list[(i+2)%list.length];
 if((wrap&&[8,9,14,15,16,17,18,19].includes(c.number))||checkLive){
  c=await boundaryCatalogue(c,nextId);
  if(nextId!==run||standby||explicitPause)return;
  if(checkLive){fallbackRetryAt=Date.now()+600000;if(c.videoId&&(c.videoId!==priorLive||Date.parse(c.checked||'')>(Date.parse(priorChecked||'')||0))){tune(c.number,true);return;}}
  if(c.number===17)c.activeOrder=scheduled(c);const fresh=playableList(c);if(fresh.length){const at=wrap?0:Math.max(0,fresh.findIndex(x=>x.id===item.id));item=fresh[at];next=fresh[(at+1)%fresh.length];}
 }
 if(nextId!==run||standby||explicitPause)return;
 slot=healthySlot(playableList(c),{item,offset:0,next});renderTitle();playYT(c,nextId);
}
async function playYT(c,id){
 const vid=slot?.item.id||c.videoId;if(!ID.test(vid||'')){error(id,'現在視聴できる番組がありません。');return;}
 ytRequest={id,vid,offset:slot&&c.number!==19?Math.floor(slot.offset):0};showMedia();
 if(yt&&frameCC!==preferences.cc){const old=yt;yt=null;ytReady=false;try{old.destroy()}catch{}$('videoSlot').replaceChildren()}if(yt&&ytReady){startYTRequest();return;}
 if(yt)return;
 try{await loadYT();if(id!==run||yt)return;
 const frame=document.createElement('iframe');frame.title='YouTube';frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';frame.allowFullscreen=true;
 const url=new URL('https://www.youtube.com/embed/'+vid);for(const [k,v] of Object.entries({...(preferences.cc?{cc_lang_pref:'ja',cc_load_policy:'1'}:{}),enablejsapi:'1',autoplay:'0',playsinline:'1',controls:'1',rel:'0',origin:location.origin}))url.searchParams.set(k,v);
 frameCC=preferences.cc;frame.src=url.href;$('videoSlot').append(frame);
 const instance=new YT.Player(frame,{events:{
 onReady:e=>{if(yt!==e.target)return;ytReady=true;startYTRequest();},
 onAutoplayBlocked:e=>{if(yt!==e.target||!ytRequest||ytRequest.id!==run)return;handleBlocked(run);},
 onStateChange:e=>{if(yt!==e.target||!ytRequest||ytRequest.id!==run)return;const req=ytRequest;const loaded=e.target.getVideoData?.()?.video_id;if(loaded&&loaded!==req.vid)return;
 if(e.data===YT.PlayerState.PLAYING){blocked=false;setPlaying(true);notice('');armEnd(req.id,state());}
 else if(e.data===YT.PlayerState.PAUSED){clearTimeout(timer);setPlaying(false);}
 else if(e.data===YT.PlayerState.ENDED){clearTimeout(timer);setPlaying(false);const current=state();if(isRecorded(current))advanceRecorded(current);else error(req.id,'ライブ配信が終了しました。');}},
 onError:e=>{if(yt!==e.target||!ytRequest||ytRequest.id!==run)return;if(navigator.onLine)recordHealth(selected,ytRequest.vid,e.data);error(run,'この番組は現在埋め込み再生できません。',true);}
 }});yt=instance;
 }catch{error(id,'動画に接続できません。');}
}
function playHLS(c,id){const v=document.createElement('video');v.playsInline=true;v.setAttribute('playsinline','');v.controls=false;v.muted=actualMute();video=v;applyAudio();$('videoSlot').append(v);showMedia();v.onplaying=()=>{if(id===run){blocked=false;v.controls=false;setPlaying(true);notice('');}};v.onpause=()=>{if(id===run)setPlaying(false);};v.onerror=()=>error(id,'NHKの配信に接続できません。');
 const play=()=>v.play().catch(e=>{if(id!==run)return;if(e.name==='NotAllowedError')handleBlocked(id);else error(id,'NHKの配信に接続できません。');});
 if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=c.source;play();}else if(window.Hls?.isSupported()){hls=new Hls({liveSyncDurationCount:3});hls.on(Hls.Events.MANIFEST_PARSED,play);hls.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal)error(id,'NHKの配信に接続できません。');});hls.loadSource(c.source);hls.attachMedia(v);play();}else error(id,'このブラウザはHLSに対応していません。');
}
function tune(n,autoplay,keepRecovery=false){if(!catalog.length)return;if(standby){standby=false;document.body.dataset.standby='false';$('power').textContent='電源オフ';}const id=++run;fallbackActive=false;const target=((n-1+catalog.length)%catalog.length)+1;const next=catalog.find(c=>c.number===target);dispose(next.kind!=='hls'&&Boolean(yt));if(!keepRecovery)recoveryAttempts=0;explicitPause=false;mutedRetry=false;if(target!==selected)previousChannel=selected;selected=target;attempted=new Set();persist();const c=state();const at=Date.now();if(c.number===17)c.activeOrder=scheduled(c,at);slot=c.kind==='recorded'?healthySlot(playableList(c),rotate(c,at)):null;renderTitle();notice('');blocked=false;started=autoplay;document.body.dataset.channel=String(selected);syncMuteBadge();if(!autoplay){showStart('視聴するにはボタンを押してください。');return;}showStart('接続中…');$('watch').hidden=true;if(c.kind==='hls')playHLS(c,id);else playYT(c,id);}
function playToggle(){if(!started||(!yt&&!video)){tune(selected,true);return;}if(playing){explicitPause=true;if(video)video.pause();else yt?.pauseVideo?.();}else{explicitPause=false;blocked=false;stalledSince=0;if(video)video.play().catch(()=>{blocked=true;video.controls=true;notice('再生ボタンを押してください。');});else yt?.playVideo?.();}}
$('watch').onclick=()=>runControl('retry');$('previous').onclick=()=>runControl('down');$('next').onclick=()=>runControl('up');$('pause').onclick=()=>runControl('playPause');$('retry').onclick=()=>runControl('retry');
$('enableSound').onclick=()=>{muted=false;setAutoMuted(false);persist();$('mute').textContent='消音';if(video){video.muted=false;video.play().catch(()=>handleBlocked(run));}if(yt){yt.unMute();yt.playVideo();}};
$('mute').onclick=()=>runControl('mute');
$('full').onclick=async()=>{try{if(document.fullscreenElement){await document.exitFullscreen();return;}if($('tv').requestFullscreen){await $('tv').requestFullscreen();return;}if(video?.webkitEnterFullscreen){video.webkitEnterFullscreen();return;}}catch{}notice('動画内の全画面ボタンを使用してください。');};
$('refresh').onclick=async()=>{try{catalog=await loadCatalog(true);renderChannels();renderTitle();notice('チャンネル情報を更新しました。');}catch{notice('更新できませんでした。現在のチャンネル情報を使用します。');}};

async function updateLiveIds(){
 if(document.hidden||!navigator.onLine||!catalog.length)return;
 const before=run,old=state()?.videoId;
 try{
  const fresh=await loadCatalog(true);
  for(const c of catalog){
   if(c.kind!=='live')continue;
   const source=fresh[c.number-1];
   if(source.kind==='live'&&source.videoId&&Date.parse(source.checked)>Date.parse(c.checked||'1970-01-01')){
    Object.assign(c,{checked:source.checked,programmeTitle:source.programmeTitle,videoId:source.videoId});
   }
  }
  if(run===before&&state()?.kind==='live'&&old!==state().videoId&&!playing&&!fallbackActive&&canRecover(run))tune(selected,true,true);
 }catch{}
}
setInterval(updateLiveIds,300000);
async function recover(id){if(!canRecover(id)||document.hidden||recoveryRun===id)return;if(!navigator.onLine){scheduleRecovery(id);return;}recoveryRun=id;clearTimeout(recoveryTimer);recoveryTimer=null;try{const fresh=await loadCatalog(true);if(!canRecover(id))return;for(const c of catalog)if(c.kind==='live'&&Date.parse(c.checked)>Date.parse(fresh[c.number-1]?.checked))fresh[c.number-1]=c;
 catalog=fresh;renderChannels();}catch{}finally{if(recoveryRun===id)recoveryRun=-1;}if(canRecover(id))tune(selected,true,true);}
setInterval(()=>{if(!canRecover(run)||document.hidden||recoveryRun===run||recoveryTimer){lastPosition=null;stalledSince=0;goodSince=0;return;}let position;try{position=video?.currentTime??yt?.getCurrentTime?.();}catch{}const now=Date.now();if(Number.isFinite(position)&&(lastPosition===null||Math.abs(position-lastPosition)>.2)){if(lastPosition!==null&&position>lastPosition+.2){if(!playing){setPlaying(true);notice('');}if(!goodSince)goodSince=now;if(now-goodSince>20000)recoveryAttempts=0;}lastPosition=position;stalledSince=now;return;}goodSince=0;if(!stalledSince)stalledSince=now;if(now-stalledSince>25000)error(run,'番組を再接続しています…',true);},5000);
window.addEventListener('online',()=>{if(canRecover(run)&&(!playing||recoveryTimer))scheduleRecovery(run,true);});
document.addEventListener('visibilitychange',()=>{lastPosition=null;stalledSince=0;if(!document.hidden&&canRecover(run)&&!playing)scheduleRecovery(run,true);});
// Both clocks and all guide rows use the same instant, independently of the TV's timezone.
const tvTime = (() => {
 const day = 86400000;
 const zones = ['Europe/Athens', 'Asia/Tokyo'].map(timeZone => new Intl.DateTimeFormat('en-GB', {
  timeZone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'
 }));
 function civil(at, zone=0) {
  const d={};
  for(const p of zones[zone].formatToParts(at)) if(p.type!=='literal') d[p.type]=p.value;
  const stamp=Date.UTC(+d.year, +d.month-1, +d.day);
  return {stamp, date:+d.month+'/'+(+d.day), weekday:'日月火水木金土'[new Date(stamp).getUTCDay()],
   time:d.hour+':'+d.minute, minutes:60*Number(d.hour)+Number(d.minute)};
 }
 // Use civil days rather than adding 24h to a timestamp. Midnight and 18:00
 // are unambiguous in Athens, even on the short and long Sundays.
 function athens(stamp,hour=0) {
  const guess=stamp+hour*3600000, local=civil(guess);
  return guess+(stamp-local.stamp)+(hour*60-local.minutes)*60000;
 }
 return {civil,athens,day};
})();
function drawClocks(node, at) {
 const values=['ギリシャ','日本'].map((name,i)=>{
  const d=tvTime.civil(at,i);
  return [name,d.date+'('+d.weekday+')',d.time];
 });
 const key=values.flat().join(' ');
 if(node.dataset.clock===key)return;
 node.dataset.clock=key;
 node.replaceChildren(...values.map(([name,date,time])=>{
  const line=document.createElement('span'), tag=document.createElement('span'),t=document.createElement('strong');
  tag.textContent=name;t.textContent=time;line.append(tag,' '+date+' ',t);return line;
 }));
}
function clock(){
 const at=Date.now();
 drawClocks($('clock'),at);
 if($('guide').open)drawClocks($('guideClock'),at);
}
function tickClock(){clock();setTimeout(tickClock,60010-Date.now()%60000);}
tickClock();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)clock()});
window.addEventListener('pageshow',clock);


(async()=>{try{catalog=await loadCatalog(true);renderChannels();$('mute').textContent=muted?'消音解除':'消音';if(restoreStandby){tune(selected,false);power();}else tune(selected,true);}catch{showStart('チャンネル情報を読み込めません。ページを再読み込みしてください。');$('watch').hidden=true;}})();

// Screen wake lock: keep the visible TV appliance awake, including virtual standby.
// The OS may revoke a lock; retry only while the page is visible.
(()=>{
 if(!navigator.wakeLock||typeof navigator.wakeLock.request!=='function')return;
 let lock=null,pending=false,shown=true,retry=null,epoch=0;
 const visible=()=>shown&&document.visibilityState==='visible';
 const clear=()=>{if(retry!==null){clearTimeout(retry);retry=null;}};
 function schedule(){if(!visible()||retry!==null||pending||lock)return;retry=setTimeout(()=>{retry=null;acquire();},15000);}
 function release(){epoch++;clear();const old=lock;lock=null;if(old)old.release().catch(()=>{});}
 async function acquire(){
  if(!visible()||pending||lock)return;
  clear();pending=true;const ticket=epoch;
  try{
   const next=await navigator.wakeLock.request('screen');
   if(!visible()||ticket!==epoch){await next.release().catch(()=>{});return;}
   if(next.released)return;
   lock=next;
   next.addEventListener('release',()=>{if(lock!==next)return;lock=null;schedule();},{once:true});
  }catch{}finally{pending=false;if(visible()&&!lock)schedule();}
 }
 document.addEventListener('visibilitychange',()=>{if(visible())acquire();else release();});
 window.addEventListener('pagehide',()=>{shown=false;release();});
 window.addEventListener('pageshow',()=>{shown=true;acquire();});
 document.addEventListener('pointerdown',()=>{if(!lock)acquire();},{passive:true});
 acquire();
})();
// End screen wake lock.
