'use strict';
const $=id=>document.getElementById(id);
const remoteCatalog='https://raw.githubusercontent.com/GiannisFanourakis/hobby-app-releases/main/tv/channels.json';
const ID=/^[A-Za-z0-9_-]{11}$/;
const NHK='https://masterpl.hls.nhkworld.jp/hls/wp/live/master.m3u8';
const EPOCH=Date.UTC(2026,11,14,15);
let catalog=[],selected=1,run=0,yt=null,video=null,hls=null,api=null,timer=null,playing=false,muted=false,started=false,slot=null,blocked=false;
try{selected=Math.min(16,Math.max(1,Number(localStorage.getItem('konandai.web.channel'))||1));muted=localStorage.getItem('konandai.web.muted')==='true';}catch{}
const state=()=>catalog.find(c=>c.number===selected);
function setStatus(s){$('status').textContent=s;}
function notice(s){$('notice').textContent=s;}
function showStart(text){$('empty').hidden=false;setStatus(text);$('watch').hidden=false;}
function showMedia(){ $('empty').hidden=true;$('watch').hidden=true;}
function setPlaying(value){playing=value;$('pause').textContent=value?'一時停止':'再生';document.body.dataset.playback=value?'playing':'paused';}
function persist(){try{localStorage.setItem('konandai.web.channel',String(selected));localStorage.setItem('konandai.web.muted',String(muted));}catch{}}
function validCatalog(data){if(data?.schema!==1||!Array.isArray(data.channels)||data.channels.length!==16)throw Error('catalogue');for(let i=0;i<16;i++){const c=data.channels[i];if(c.number!==i+1||typeof c.title!=='string'||!['hls','live','recorded'].includes(c.kind))throw Error('channel');if(c.kind==='hls'&&c.source!==NHK)throw Error('HLS');if(c.kind==='live'&&c.videoId&&!ID.test(c.videoId))throw Error('video');if(c.kind==='recorded'&&(!Array.isArray(c.programmes)||c.programmes.some(x=>!ID.test(x.id)||!Number.isFinite(x.seconds)||x.seconds<=0||typeof x.title!=='string')))throw Error('programme');}return data.channels;}
async function loadCatalog(refresh=false){
 const sources=refresh?[remoteCatalog,'channels.json']:['channels.json',remoteCatalog];
 for(const url of sources){try{const controller=new AbortController();const stop=setTimeout(()=>controller.abort(),8000);let r;try{r=await fetch(url,{cache:'no-store',signal:controller.signal});}finally{clearTimeout(stop)}if(!r.ok)continue;const list=validCatalog(await r.json());return list;}catch{}}
 throw Error('catalogue unavailable');
}
function rotate(c,at=Date.now()){const list=c.programmes||[],sum=list.reduce((s,x)=>s+x.seconds,0);if(!sum)return null;let t=((at-EPOCH-(c.number-2)*3600000)/1000%sum+sum)%sum;for(let i=0;i<list.length;i++){const x=list[i];if(t<x.seconds)return {item:x,offset:t,next:list[(i+1)%list.length]};t-=x.seconds;}return null;}
function renderChannels(){const div=$('channels');div.replaceChildren();for(const c of catalog){const b=document.createElement('button');b.className='channel';b.dataset.channel=c.number;b.setAttribute('aria-current',String(c.number===selected));const n=document.createElement('strong');n.textContent=String(c.number).padStart(2,'0');const t=document.createElement('span');t.textContent=c.title;b.append(n,t);b.addEventListener('click',()=>tune(c.number,true));div.append(b);}}
function renderTitle(){const c=state();if(!c)return;$('number').textContent=String(c.number).padStart(2,'0');$('station').textContent=c.title;$('mode').textContent=c.kind==='recorded'?'録画':'ライブ';$('programme').textContent=slot?.item.title||c.programmeTitle||'';for(const b of $('channels').children)b.setAttribute('aria-current',String(Number(b.dataset.channel)===selected));const a=$('official');let url=c.kind==='live'&&c.videoId?'https://www.youtube.com/watch?v='+c.videoId:slot?'https://www.youtube.com/watch?v='+slot.item.id:c.source;try{const u=new URL(url);if(u.protocol==='https:'&&['www.youtube.com','masterpl.hls.nhkworld.jp'].includes(u.hostname)){a.href=url;a.hidden=false;}else a.hidden=true;}catch{a.hidden=true;}}
function dispose(){clearTimeout(timer);timer=null;if(yt){try{yt.destroy()}catch{}yt=null;}if(hls){hls.destroy();hls=null;}if(video){video.pause();video.removeAttribute('src');video.load();video=null;}$('videoSlot').replaceChildren();setPlaying(false);}
function error(id,message){if(id!==run)return;dispose();showStart(message);notice('再接続するか、公式サイトでご覧ください。');}
function loadYT(){if(window.YT?.Player)return Promise.resolve();if(api)return api;api=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';const timeout=setTimeout(()=>{api=null;s.remove();reject(Error('YouTube API timeout'));},15000);window.onYouTubeIframeAPIReady=()=>{clearTimeout(timeout);resolve();};s.onerror=()=>{clearTimeout(timeout);api=null;s.remove();reject(Error('YouTube API'));};document.head.append(s);});return api;}
function armEnd(id,c){clearTimeout(timer);if(!slot||id!==run)return;const remaining=Math.max(1,slot.item.seconds-(yt?.getCurrentTime?.()||slot.offset));timer=setTimeout(()=>{if(id===run&&playing)tune(c.number,true);},remaining*1000+1200);}
async function playYT(c,id){const vid=slot?.item.id||c.videoId;if(!ID.test(vid||'')){error(id,'現在視聴できる番組がありません。');return;}
 try{await loadYT();if(id!==run)return;const host=document.createElement('div');$('videoSlot').append(host);showMedia();yt=new YT.Player(host,{videoId:vid,playerVars:{autoplay:1,playsinline:1,controls:1,rel:0,origin:location.origin,start:slot?Math.floor(slot.offset):0},events:{
 onReady:e=>{if(id!==run)return;if(muted)e.target.mute();else e.target.unMute();e.target.playVideo();},
 onAutoplayBlocked:()=>{if(id!==run)return;blocked=true;setPlaying(false);notice('動画内の再生ボタンを押してください。');},
 onStateChange:e=>{if(id!==run)return;if(e.data===YT.PlayerState.PLAYING){blocked=false;setPlaying(true);notice('');armEnd(id,c);}else if(e.data===YT.PlayerState.PAUSED){clearTimeout(timer);setPlaying(false);}else if(e.data===YT.PlayerState.ENDED){clearTimeout(timer);setPlaying(false);if(c.kind==='recorded'){tune(c.number,true);}else{notice('ライブ配信が終了しました。更新して再接続してください。');}}},
 onError:e=>error(id,'この番組は現在埋め込み再生できません。')
 }});yt.getIframe?.()?.setAttribute('allow','autoplay; encrypted-media; fullscreen; picture-in-picture');notice('再生が始まらない場合は、動画内の再生ボタンを押してください。');
 }catch{error(id,'動画に接続できません。');}}
function playHLS(c,id){const v=document.createElement('video');v.playsInline=true;v.setAttribute('playsinline','');v.controls=true;v.muted=muted;video=v;$('videoSlot').append(v);showMedia();v.onplaying=()=>{if(id===run){setPlaying(true);notice('');}};v.onpause=()=>{if(id===run)setPlaying(false);};v.onerror=()=>error(id,'NHKの配信に接続できません。');
 const play=()=>v.play().catch(()=>{if(id===run)notice('動画内の再生ボタンを押してください。');});
 if(v.canPlayType('application/vnd.apple.mpegurl')){v.src=c.source;play();}else if(window.Hls?.isSupported()){hls=new Hls({liveSyncDurationCount:3});hls.on(Hls.Events.MANIFEST_PARSED,play);hls.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal)error(id,'NHKの配信に接続できません。');});hls.loadSource(c.source);hls.attachMedia(v);}else error(id,'このブラウザはHLSに対応していません。');
}
function tune(n,autoplay){if(!catalog.length)return;const id=++run;dispose();selected=((n-1+16)%16)+1;persist();const c=state();slot=c.kind==='recorded'?rotate(c):null;renderTitle();notice('');blocked=false;started=autoplay;document.body.dataset.channel=String(selected);if(!autoplay){showStart('視聴するにはボタンを押してください。');return;}showStart('接続中…');$('watch').hidden=true;if(c.kind==='hls')playHLS(c,id);else playYT(c,id);}
function playToggle(){if(!started||(!yt&&!video)){tune(selected,true);return;}if(playing){if(video)video.pause();else yt?.pauseVideo?.();}else{if(video)video.play().catch(()=>notice('再生ボタンを押してください。'));else yt?.playVideo?.();}}
$('watch').onclick=()=>tune(selected,true);$('previous').onclick=()=>tune(selected-1,true);$('next').onclick=()=>tune(selected+1,true);$('pause').onclick=playToggle;$('retry').onclick=()=>tune(selected,true);
$('mute').onclick=()=>{muted=!muted;persist();$('mute').textContent=muted?'消音解除':'消音';if(video){video.muted=muted;if(video.muted!==muted)notice('音量は端末で調整してください。');}if(yt){try{muted?yt.mute():yt.unMute();}catch{}notice('音量は端末で調整してください。');}};
$('full').onclick=async()=>{try{if(document.fullscreenElement){await document.exitFullscreen();return;}if($('screen').requestFullscreen){await $('screen').requestFullscreen();return;}if(video?.webkitEnterFullscreen){video.webkitEnterFullscreen();return;}}catch{}notice('動画内の全画面ボタンを使用してください。');};
$('refresh').onclick=async()=>{try{catalog=await loadCatalog(true);renderChannels();renderTitle();notice('チャンネル情報を更新しました。');}catch{notice('更新できませんでした。現在のチャンネル情報を使用します。');}};
function clock(){$('clock').textContent=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date())+' JST';}clock();setInterval(clock,30000);
document.addEventListener('keydown',e=>{if(e.target instanceof HTMLButtonElement||e.target instanceof HTMLInputElement)return;if(e.key==='ArrowRight')tune(selected+1,true);if(e.key==='ArrowLeft')tune(selected-1,true);});
(async()=>{try{catalog=await loadCatalog(true);renderChannels();$('mute').textContent=muted?'消音解除':'消音';tune(selected,false);}catch{showStart('チャンネル情報を読み込めません。ページを再読み込みしてください。');$('watch').hidden=true;}})();