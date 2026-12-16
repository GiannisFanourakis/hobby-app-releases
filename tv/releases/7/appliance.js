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

/* PWA-first pairing. The phone rendezvous name is derived from the displayed code. */
(()=>{
 if(location.origin!=='https://giannisfanourakis.github.io')return;
 const ja=(navigator.language||'').startsWith('ja'),el=(navigator.language||'').startsWith('el'),tr=(en,jp,gr)=>ja?jp:el?gr:en;
 const words={title:tr('Pair remote','リモコン接続','Σύζευξη τηλεχειριστηρίου'),connected:tr('Remote connected','リモコン接続済み','Τηλεχειριστήριο συνδεδεμένο'),hint:tr('Open Konandai Remote on your phone, tap Add TV and enter this code.','スマートフォンのKonandai Remoteでテレビを追加し、この番号を入力してください。','Ανοίξτε το Konandai Remote στο κινητό, επιλέξτε Προσθήκη TV και εισαγάγετε τον κωδικό.'),allow:tr('Use the same Wi-Fi and allow local network access if asked.','同じWi-Fiに接続し、ローカルネットワークアクセスを許可してください。','Χρησιμοποιήστε το ίδιο Wi-Fi και επιτρέψτε την πρόσβαση στο τοπικό δίκτυο.'),retry:tr('New code','新しい番号','Νέος κωδικός'),close:tr('Close','閉じる','Κλείσιμο'),expired:tr('Code expired. Select New code to try again.','番号の有効期限が切れました。新しい番号を表示してください。','Ο κωδικός έληξε. Επιλέξτε Νέος κωδικός.'),denied:tr('Local network access is blocked. Allow it in the browser app permissions, then try again.','ローカルネットワークアクセスが拒否されました。ブラウザで許可してください。','Η πρόσβαση στο τοπικό δίκτυο έχει αποκλειστεί. Επιτρέψτε την στις ρυθμίσεις του browser.'),forget:tr('Forget paired remote','接続を解除','Κατάργηση σύζευξης'),waiting:tr('Waiting for your phone…','スマートフォンを待っています…','Αναμονή για το κινητό…'),lost:tr('Remote disconnected. Check Wi-Fi and open the remote app.','接続が切れました。Wi-Fiとリモコンアプリを確認してください。','Αποσύνδεση. Ελέγξτε το Wi-Fi και ανοίξτε το τηλεχειριστήριο.')};
 const storageKey='konandai.public.remote',leaseKey='konandai.public.remote.owner',owner=crypto.randomUUID();
 function validBase(b){return /^http:\/\/konandai-\d{4}\.local:44724$/.test(b)||/^http:\/\/(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}):44724$/.test(b);}
 const button=document.createElement('button');button.id='publicPairOpen';button.textContent=words.title;$('controls').append(button);
 const dialog=document.createElement('dialog');dialog.id='publicPairDialog';dialog.setAttribute('aria-labelledby','publicPairTitle');
 const header=document.createElement('div');header.className='guideHead';const title=document.createElement('h2');title.id='publicPairTitle';title.textContent=words.title;const close=document.createElement('button');close.textContent=words.close;header.append(title,close);
 const hint=document.createElement('p');hint.textContent=words.hint;const digits=document.createElement('strong');digits.id='publicPairCode';digits.setAttribute('aria-live','polite');const status=document.createElement('p');status.setAttribute('role','status');const note=document.createElement('p');note.textContent=words.allow;const retry=document.createElement('button');retry.textContent=words.retry;const forget=document.createElement('button');forget.textContent=words.forget;forget.hidden=true;dialog.append(header,hint,digits,status,note,retry,forget);$('tv').append(dialog);
 let base='',token='',ack=0,paired=false,busy=false,pin='',nonce='',expires=0,epoch=0,live=false;
 try{const x=JSON.parse(localStorage.getItem(storageKey)||'null');if(x?.paired===true&&validBase(x.base)&&/^[a-f0-9]{48}$/.test(x.token)){base=x.base;token=x.token;ack=Number.isSafeInteger(x.ack)&&x.ack>=0?x.ack:0;paired=true;}}catch{}
 function persist(){try{if(token&&paired)localStorage.setItem(storageKey,JSON.stringify({base,token,ack,paired:true}));}catch{}}
 function ownsScreen(){if(document.hidden)return false;try{const lease=JSON.parse(localStorage.getItem(leaseKey)||'null'),now=Date.now();if(lease&&lease.owner!==owner&&lease.until>now)return false;localStorage.setItem(leaseKey,JSON.stringify({owner,until:now+12000}));return JSON.parse(localStorage.getItem(leaseKey)||'null')?.owner===owner;}catch{return true;}}
 function releaseScreen(){try{if(JSON.parse(localStorage.getItem(leaseKey)||'null')?.owner===owner)localStorage.removeItem(leaseKey);}catch{}}
 function reset(){const old=token;epoch++;token='';ack=0;paired=false;live=false;pin='';expires=0;try{if(JSON.parse(localStorage.getItem(storageKey)||'null')?.token===old)localStorage.removeItem(storageKey);sessionStorage.removeItem(storageKey);}catch{}button.textContent=words.title;forget.hidden=true;releaseScreen();}
 window.addEventListener('pagehide',releaseScreen);document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseScreen();});
 async function call(host,route,data,key='',timeout=3500){const c=new AbortController(),t=setTimeout(()=>c.abort(),timeout);try{return await fetch(host+route,{method:'POST',headers:{'Content-Type':'application/json','X-Konandai-Token':key},body:JSON.stringify(data),mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',targetAddressSpace:'local',signal:c.signal});}finally{clearTimeout(t)}}
 function code(){let n;const a=new Uint16Array(1);do{crypto.getRandomValues(a);n=a[0];}while(n>=60000);return String(n%10000).padStart(4,'0');}
 function newCode(){if(busy)return;reset();pin=code();nonce=Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');base='http://konandai-'+pin+'.local:44724';expires=Date.now()+90000;digits.textContent=pin;hint.hidden=false;note.hidden=false;status.textContent=words.waiting;retry.hidden=false;forget.hidden=true;guardedTick();}
 button.onclick=()=>{hideControls();if(!dialog.open)dialog.showModal();if(paired){digits.textContent='';hint.hidden=true;note.hidden=true;status.textContent=live?words.connected:words.lost;forget.hidden=false;retry.hidden=false;}else if(!pin||Date.now()>=expires)newCode();};
 close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{if(!paired){epoch++;pin='';expires=0;releaseScreen();}});
 retry.onclick=newCode;forget.onclick=()=>{if(!busy){reset();dialog.close();}};
 async function tick(){if(busy||document.hidden||(!paired&&(!pin||!dialog.open))||!ownsScreen())return;const generation=epoch;busy=true;try{
 if(!paired){if(Date.now()>=expires){pin='';digits.textContent='';status.textContent=words.expired;return;}const r=await call(base,'/local/code-pair',{code:pin,nonce},'',4000);if(generation!==epoch)return;if(!r.ok)return;const x=await r.json();if(generation!==epoch||!/^[a-f0-9]{48}$/.test(x.token))return;token=x.token;ack=0;paired=true;persist();digits.textContent='';status.textContent=words.connected;forget.hidden=false;}
 if(typeof catalog==='undefined'||catalog.length!==16)return;const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved?.token!==token){reset();return;}if(Number.isSafeInteger(saved.ack))ack=Math.max(ack,saved.ack);
 const r=await call(base,'/local/tick',{release:0,ready:true,screenName:/iPad/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'iPad':/Android/.test(navigator.userAgent)?'Android tablet':'Computer',ack,channel:selected,channels:catalog.map(c=>c.title),volume,muted:actualMute(),standby,playing,guide:$('guide').open},token);if(generation!==epoch)return;if(r.status===401){reset();status.textContent=words.lost;return;}if(!r.ok)throw Error('tick');const x=await r.json();if(generation!==epoch||!x.paired)return;const first=!live;live=true;button.textContent=words.connected;for(const c of x.commands||[]){if(!Number.isSafeInteger(c.id)||c.id<=ack)continue;runControl(c.action,c.channel);ack=c.id;}persist();if(first&&dialog.open){status.textContent=words.connected;dialog.close();}
 }catch{if(generation!==epoch)return;if(paired){live=false;button.textContent=words.title;status.textContent=words.lost;}else{try{const permission=await navigator.permissions.query({name:'local-network'});if(permission.state==='denied')status.textContent=words.denied;}catch{}}}finally{busy=false;}}
 async function guardedTick(){if(busy||document.hidden||(!paired&&!pin))return;if(navigator.locks){try{await navigator.locks.request('konandai-public-remote-tick',{ifAvailable:true},async lock=>{if(lock)await tick();});return;}catch{}}await tick();}
 setInterval(guardedTick,1000);guardedTick();
})();