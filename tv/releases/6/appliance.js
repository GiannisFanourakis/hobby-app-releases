'use strict';
let osdTimer,controlsTimer,noticeTimer,edgeStart=null;
const panel=$('controls'),guide=$('guide'),toggle=$('menuToggle');
function showOsd(){if(!state()||standby)return;clearTimeout(osdTimer);$('osd').classList.add('visible');osdTimer=setTimeout(()=>$('osd').classList.remove('visible'),3500);}
function hideControls(){clearTimeout(controlsTimer);panel.hidden=true;toggle.setAttribute('aria-expanded','false');}
function revealControls(){panel.hidden=false;toggle.setAttribute('aria-expanded','true');showOsd();clearTimeout(controlsTimer);controlsTimer=setTimeout(hideControls,6500);}
function fillGuide(){for(const b of $('channels').children){const c=catalog.find(x=>x.number===Number(b.dataset.channel));if(!c)continue;const line=b.querySelector('span');if(!line)continue;let detail=line.querySelector('small');if(!detail){detail=document.createElement('small');line.append(detail);}const r=c.kind==='recorded'?(c.number===selected&&slot?slot:rotate(c)):null;detail.textContent=r?.item.title||c.programmeTitle||(c.kind==='hls'?'ライブ放送':'ライブ');}}
function openGuide(){if(standby)return;fillGuide();hideControls();guide.showModal();const active=guide.querySelector('[aria-current=true]');active?.focus({preventScroll:true});active?.scrollIntoView({block:'nearest'});}
toggle.onclick=()=>panel.hidden?revealControls():hideControls();
$('guideOpen').onclick=openGuide;$('guideClose').onclick=()=>guide.close();
guide.addEventListener('click',e=>{if(e.target===guide){const r=guide.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)guide.close();}else if(e.target.closest('.channel'))guide.close();});
panel.addEventListener('pointerdown',()=>{clearTimeout(controlsTimer);controlsTimer=setTimeout(hideControls,6500);});
$('screen').addEventListener('pointerup',e=>{if(e.target instanceof HTMLVideoElement||e.target===$('screen')||e.target===$('videoSlot'))revealControls();});
for(const edge of [$('gestureLeft'),$('gestureRight')]){
 edge.addEventListener('pointerdown',e=>{edgeStart={x:e.clientX,y:e.clientY,id:e.pointerId};edge.setPointerCapture?.(e.pointerId);});
 edge.addEventListener('pointercancel',()=>edgeStart=null);
 edge.addEventListener('pointerup',e=>{if(!edgeStart||e.pointerId!==edgeStart.id)return;const dy=e.clientY-edgeStart.y,dx=e.clientX-edgeStart.x;edgeStart=null;if(Math.max(Math.abs(dy),Math.abs(dx))>35){runControl(Math.abs(dy)>Math.abs(dx)?(dy<0?'up':'down'):(dx<0?'up':'down'));hideControls();}else revealControls();});
}
function openSettings(){if(guide.open)guide.close();hideControls();$('settingsDialog').showModal();$('settingsClose').focus();}
$('settingsClose').onclick=()=>$('settingsDialog').close();
$('settingsOpen').onclick=()=>runControl('settings');
$('guideOpen').onclick=()=>runControl('guide');
$('power').onclick=()=>runControl('power');
$('back').onclick=()=>runControl('back');
$('volumeUp').onclick=()=>runControl('volumeUp');
$('volumeDown').onclick=()=>runControl('volumeDown');
$('info').onclick=()=>runControl('info');
function handleKey(e){if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.target?.closest?.('input,textarea,select,[contenteditable=true]'))return;if(document.querySelector('#publicPairDialog[open]'))return;const key=e.key,k=key.toLowerCase();if(e.repeat&&!['AudioVolumeUp','AudioVolumeDown','+','=','-','ArrowUp','ArrowDown','ChannelUp','ChannelDown','PageUp','PageDown'].includes(key))return;
 const fire=(action,value)=>{e.preventDefault();runControl(action,value);};
 if(['Power','Standby'].includes(key)||k==='p'){fire('power');return;}
 if($('settingsDialog').open)return;
 if(guide.open){if(k==='g'||key==='Guide'||key==='Escape'){e.preventDefault();guide.close();return;}if(key==='ArrowUp'||key==='ArrowDown'){e.preventDefault();const buttons=[...$('channels').children];const i=buttons.indexOf(document.activeElement);buttons[((i<0?selected-1:i)+(key==='ArrowDown'?1:buttons.length-1))%buttons.length]?.focus();}return;}
 if(standby&&!(/^[0-9]$/.test(key)||['ArrowUp','ArrowDown','ChannelUp','ChannelDown','PageUp','PageDown','Backspace','LastChannel'].includes(key)))return;
 if(/^[0-9]$/.test(key)){e.preventDefault();numberTune(key);return;}
 if(['ArrowUp','ChannelUp','PageUp'].includes(key)){fire('up');return;}
 if(['ArrowDown','ChannelDown','PageDown'].includes(key)){fire('down');return;}
 if(['AudioVolumeUp','+','='].includes(key)){fire('volumeUp');return;}
 if(['AudioVolumeDown','-'].includes(key)){fire('volumeDown');return;}
 if(key==='AudioVolumeMute'||k==='m'){fire('mute');return;}
 if(['Backspace','LastChannel'].includes(key)){fire('back');return;}
 if(k==='g'||key==='Guide'||key==='ArrowLeft'||key==='ArrowRight'){fire('guide');return;}
 if(k==='i'||key==='Info'){fire('info');return;}
 if(k==='f'){fire('fullscreen');return;}
 if(key==='F2'){fire('settings');return;}
 if(key==='MediaPlayPause'||((key==='Enter'||key===' ')&&!e.target?.closest?.('button,a,summary'))){fire('playPause');return;}
 if(key==='Escape')hideControls();
}
document.addEventListener('keydown',handleKey);

new MutationObserver(showOsd).observe(document.body,{attributes:true,attributeFilter:['data-channel']});
new MutationObserver(()=>{showOsd();if(guide.open)fillGuide();}).observe($('programme'),{childList:true});
new MutationObserver(()=>{clearTimeout(noticeTimer);$('notice').hidden=!$('notice').textContent;if(!$('notice').hidden)noticeTimer=setTimeout(()=>$('notice').hidden=true,7500);}).observe($('notice'),{childList:true});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&started)showOsd();});

/* Shared television interface: adapt idle controls to pointer capability, not device type. */
(()=>{
 if(!window.matchMedia('(hover: hover) and (pointer: fine)').matches)return;
 const root=document.documentElement;
 const wake=document.createElement('div');wake.id='cursorWake';wake.setAttribute('aria-hidden','true');wake.hidden=true;
 $('screen').append(wake);
 let idleTimer;
 function hide(){if(!$('controls').hidden||document.querySelector('dialog[open]')){schedule();return;}if(document.hasFocus()&&document.activeElement instanceof HTMLIFrameElement){document.body.tabIndex=-1;document.body.focus({preventScroll:true});}root.classList.add('cursor-idle');wake.hidden=false;}
 function schedule(){clearTimeout(idleTimer);idleTimer=setTimeout(hide,2000);}
 function activity(){root.classList.remove('cursor-idle');wake.hidden=true;schedule();}
 for(const event of ['pointermove','pointerdown','wheel'])document.addEventListener(event,activity,{capture:true,passive:true});
 document.addEventListener('keydown',()=>{if(!document.querySelector('dialog[open]')&&$('controls').hidden)hide();else activity();},true);
 new MutationObserver(records=>{if(!records.some(r=>r.target.id==='controls'||r.target instanceof HTMLDialogElement))return;if(!$('controls').hidden||document.querySelector('dialog[open]'))activity();else schedule();}).observe($('tv'),{subtree:true,attributes:true,attributeFilter:['hidden','open']});
 schedule();
})();
/* Public viewer pairing: direct LAN access with explicit browser permission, no cloud relay. */
(()=>{
 if(location.origin!=='https://giannisfanourakis.github.io')return;
 const ja=(navigator.language||'').startsWith('ja'),tr=(en,jp)=>ja?jp:en;
 const words={title:tr('Pair remote','リモコン接続'),hint:tr('On your phone, open Konandai Remote > Add TV > Open on another screen. Enter the local address displayed there. Allow local network access if your browser asks.','スマートフォンのKonandai Remoteでテレビを追加し、別の画面で開くを選択してください。表示されたアドレスを入力し、ブラウザのローカルネットワークアクセスを許可してください。'),address:tr('Phone address','スマートフォンのアドレス'),connect:tr('Show pairing code','接続コードを表示'),fallback:tr('Open local TV instead','ローカルテレビを開く'),close:tr('Close','閉じる'),invalid:tr('Enter a private Wi-Fi IPv4 address or the exact local TV link.','Wi-FiのプライベートIPアドレスを入力してください。'),waiting:tr('Enter this code on your phone within 60 seconds.','60秒以内にスマートフォンでこの番号を入力してください。'),failed:tr('Could not connect. Check Wi-Fi, start the phone’s TV service and allow local network access. If this browser cannot connect, use Open local TV instead.','接続できません。Wi-Fiとスマートフォンのサービス、ローカルネットワークの許可を確認してください。接続できない場合はローカルテレビを開いてください。'),connected:tr('Remote connected','リモコン接続済み'),expired:tr('Code expired. Request a new code.','接続コードの有効期限が切れました。'),connecting:tr('Connecting…','接続中…')};
 function parse(raw){const m=String(raw).trim().match(/^(?:http:\/\/)?(\d{1,3}(?:\.\d{1,3}){3})(?::44724)?\/?$/);if(!m)return '';const n=m[1].split('.').map(Number);if(n.some(v=>v>255)||!(n[0]===10||n[0]===192&&n[1]===168||n[0]===172&&n[1]>=16&&n[1]<=31))return '';return 'http://'+n.join('.')+':44724';}
 const button=document.createElement('button');button.id='publicPairOpen';button.textContent=words.title;$('controls').append(button);
 const dialog=document.createElement('dialog');dialog.id='publicPairDialog';dialog.setAttribute('aria-labelledby','publicPairTitle');
 const header=document.createElement('div');header.className='guideHead';const title=document.createElement('h2');title.id='publicPairTitle';title.textContent=words.title;const close=document.createElement('button');close.textContent=words.close;header.append(title,close);
 const hint=document.createElement('p');hint.textContent=words.hint;const label=document.createElement('label');label.textContent=words.address;const input=document.createElement('input');input.type='text';input.inputMode='url';input.placeholder='192.168.1.100';input.autocomplete='off';input.id='publicPairAddress';label.htmlFor=input.id;
 const go=document.createElement('button');go.textContent=words.connect;const fallback=document.createElement('button');fallback.textContent=words.fallback;const status=document.createElement('p');status.setAttribute('role','status');const code=document.createElement('strong');code.id='publicPairCode';code.setAttribute('aria-live','polite');const forget=document.createElement('button');forget.textContent=tr('Forget paired remote','接続を解除');forget.onclick=()=>{if(busy)return;reset();releaseScreen();message(tr('Pairing removed from this screen.','この画面の接続を解除しました。'));};dialog.append(header,hint,label,input,go,status,code,forget,fallback);$('tv').append(dialog);
 let base='',token='',ack=0,pendingUntil=0,paired=false,busy=false;const storageKey='konandai.public.remote',leaseKey='konandai.public.remote.owner',owner=crypto.randomUUID();
 try{const x=JSON.parse(localStorage.getItem(storageKey)||sessionStorage.getItem(storageKey)||'null');if(x&&parse(x.base)===x.base&&/^[a-f0-9]{48}$/.test(x.token)){base=x.base;token=x.token;ack=Number.isSafeInteger(x.ack)&&x.ack>=0?x.ack:0;pendingUntil=Number(x.pendingUntil)||0;paired=x.paired===true;input.value=base;}}catch{}
 function persist(){try{if(token){const value=JSON.stringify({base,token,ack,pendingUntil,paired});sessionStorage.setItem(storageKey,value);if(paired)localStorage.setItem(storageKey,value);}else{sessionStorage.removeItem(storageKey);const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(!saved||!base||saved.base===base)localStorage.removeItem(storageKey);}}catch{}}
function ownsScreen(){if(document.hidden)return false;try{const lease=JSON.parse(localStorage.getItem(leaseKey)||'null'),now=Date.now();if(lease&&lease.owner!==owner&&lease.until>now)return false;localStorage.setItem(leaseKey,JSON.stringify({owner,until:now+12000}));return JSON.parse(localStorage.getItem(leaseKey)||'null')?.owner===owner;}catch{return true;}}
function releaseScreen(){try{if(JSON.parse(localStorage.getItem(leaseKey)||'null')?.owner===owner)localStorage.removeItem(leaseKey);}catch{}}
if(paired&&token){try{if(!localStorage.getItem(storageKey))persist();}catch{}}window.addEventListener('pagehide',releaseScreen);document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseScreen();});
 function message(s,digits=''){status.textContent=s;code.textContent=digits;}
 function reset(){const previous=token;token='';ack=0;paired=false;pendingUntil=0;try{sessionStorage.removeItem(storageKey);const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved?.token===previous)localStorage.removeItem(storageKey);}catch{}button.textContent=words.title;}
 async function call(route,data,key=''){const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);try{const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json','X-Konandai-Token':key},body:JSON.stringify(data),mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',targetAddressSpace:'local',signal:c.signal});return r;}finally{clearTimeout(t)}}
 button.onclick=()=>{if(!$('controls').hidden){$('controls').hidden=true;$('menuToggle').setAttribute('aria-expanded','false');}if(!dialog.open)dialog.showModal();input.focus();if(paired)message(words.connected);};
 close.onclick=()=>dialog.close();
 fallback.onclick=()=>{const dest=parse(input.value);if(!dest){message(words.invalid);return;}location.assign(dest+'/');};
 go.onclick=async()=>{if(busy)return;if(!ownsScreen()){message(tr('Another Konandai window is connected. Close it first.','別のテレビ画面が接続中です。その画面を閉じてください。'));return;}const dest=parse(input.value);if(!dest){message(words.invalid);return;}busy=true;go.disabled=true;reset();base=dest;message(words.connecting);try{const r=await call('/local/pair',{});if(!r.ok)throw Error('pair');const p=await r.json();if(!/^[a-f0-9]{48}$/.test(p.token)||!/^\d{4}$/.test(p.code))throw Error('pair');token=p.token;pendingUntil=Date.now()+60000;persist();message(words.waiting,p.code);}catch{reset();message(words.failed);}finally{busy=false;go.disabled=false;}};
 async function tick(){if(busy||!token||typeof catalog==='undefined'||catalog.length!==16||!ownsScreen())return;try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(paired&&saved?.token===token&&Number.isSafeInteger(saved.ack))ack=Math.max(ack,saved.ack);else if(paired&&saved?.token!==token){token='';paired=false;sessionStorage.removeItem(storageKey);button.textContent=words.title;releaseScreen();return;}}catch{}if(!paired&&Date.now()>pendingUntil){reset();message(words.expired);return;}busy=true;try{const r=await call('/local/tick',{release:0,ready:true,screenName:/iPad/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'iPad':/Android/.test(navigator.userAgent)?'Android tablet':'Computer',ack,channel:selected,channels:catalog.map(c=>c.title),volume,muted:actualMute(),standby,playing,guide:$('guide').open},token);if(r.status===401){reset();message(words.expired);return;}if(!r.ok)throw Error('tick');const x=await r.json();if(!x.paired)return;const first=!paired;paired=true;button.textContent=words.connected;for(const c of x.commands||[]){if(!Number.isSafeInteger(c.id)||c.id<=ack)continue;runControl(c.action,c.channel);ack=c.id;}persist();if(first){message(words.connected);dialog.close();}}catch{if(paired){button.textContent=words.title;message(words.failed);}}finally{busy=false;}}
 async function guardedTick(){if(!token||document.hidden)return;if(navigator.locks){try{await navigator.locks.request('konandai-public-remote-tick',{ifAvailable:true},async lock=>{if(lock)await tick();});return;}catch{}}await tick();}
 setInterval(guardedTick,850);guardedTick();
})();