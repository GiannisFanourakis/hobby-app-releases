'use strict';
let osdTimer,controlsTimer,noticeTimer,edgeStart=null;
const panel=$('controls'),guide=$('guide'),toggle=$('menuToggle');
function showOsd(){if(!state()||standby)return;clearTimeout(osdTimer);$('osd').classList.add('visible');osdTimer=setTimeout(()=>$('osd').classList.remove('visible'),3500);}
function hideControls(){clearTimeout(controlsTimer);panel.hidden=true;toggle.setAttribute('aria-expanded','false');}
function revealControls(){panel.hidden=false;toggle.setAttribute('aria-expanded','true');showOsd();clearTimeout(controlsTimer);controlsTimer=setTimeout(hideControls,6500);}

const limitControl=$('limit');
for(let n=30;n<=100;n+=10)limitControl.add(new Option(n+'%',n));
limitControl.value=preferences.limit;
limitControl.onchange=()=>{
 preferences.limit=Number(limitControl.value);
 volume=Math.min(volume,preferences.limit);
 savePreferences();persist();applyAudio();hideVolume();
};
$('cc').checked=preferences.cc;
$('cc').onchange=()=>{preferences.cc=$('cc').checked;savePreferences()};
function starLabel(){
 $('star').textContent=(preferences.stars.includes(selected)?'\u2605 ':'\u2606 ')+selected+' '+(state()?.title||'')+'  \u304a\u6c17\u306b\u5165\u308a';
 $('star').setAttribute('aria-pressed',String(preferences.stars.includes(selected)));
}
$('star').onclick=()=>{
 preferences.stars=preferences.stars.includes(selected)?preferences.stars.filter(n=>n!==selected):[...preferences.stars,selected];
 savePreferences();starLabel();
};
function fillGuide(){
 const container=$('channels');
 const ordered=[...container.children].sort((a,b)=>Number(preferences.stars.includes(+b.dataset.channel))-Number(preferences.stars.includes(+a.dataset.channel))||a.dataset.channel-b.dataset.channel);
 container.append(...ordered);
for(const b of $('channels').children){const c=catalog.find(x=>x.number===Number(b.dataset.channel));if(!c)continue;const line=b.querySelector('span');if(!line)continue;let detail=line.querySelector('small');if(!detail){detail=document.createElement('small');line.append(detail);}const fav=preferences.stars.includes(c.number);
 b.style.order=fav?'-1':'0';
 b.querySelector('strong').textContent=(fav?'\u2605':'')+String(c.number).padStart(2,'0');
 const r=c.number===selected&&slot?slot:c.kind==='recorded'?healthySlot(scheduled(c),rotate(c)):null;
 let after=line.querySelector('.upNext');
 if(!after){after=document.createElement('small');after.className='upNext';line.append(after)}
 const next=r?.next&&healthySlot(c.number===selected?playableList(c):scheduled(c),{item:r.next})?.item;
 after.textContent=next&&next.id!==r.item.id?'\u6b21  '+next.title:'';
 after.hidden=!after.textContent;
detail.textContent=r?.item.title||c.programmeTitle||(c.kind==='hls'?'ライブ放送':'ライブ');}}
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
function openSettings(){starLabel();if(guide.open)guide.close();hideControls();$('settingsDialog').showModal();$('settingsClose').focus();}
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

/* Shared WebRTC rendezvous client. Only SDP is sent to the signalling service. */
const KonandaiRtc=(()=>{
 const SIGNAL='wss://konandai-tv-signal-2026.gian-fanourakis.workers.dev/signal';
 const randomHex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
 class Link{
  constructor(role,events){this.role=role;this.e=events;this.closed=true;}
  start(message){this.stop();this.closed=false;this.ws=new WebSocket(SIGNAL);const s=this.ws;this.initial=message;
   this.timeout=setTimeout(()=>this.fail('signalling-timeout'),15000);
   s.onopen=()=>{if(this.ws!==s||this.closed)return;clearTimeout(this.timeout);this.signal(message);this.lastSignal=Date.now();this.heartbeat=setInterval(()=>{if(this.ws!==s||this.closed)return;if(Date.now()-this.lastSignal>35000){this.fail('signalling-timeout');return}try{if(s.readyState===1)s.send('ping')}catch{this.fail('signalling-failed')}},15000)};
   s.onmessage=ev=>{if(this.ws!==s||this.closed)return;this.lastSignal=Date.now();if(ev.data==='pong')return;this.receive(ev.data).catch(()=>this.fail('negotiation-failed'))};
   s.onerror=()=>{if(this.ws===s&&!this.opened)this.fail('signalling-failed')};
   s.onclose=()=>{if(this.ws===s&&!this.opened){this.ws=null;clearInterval(this.heartbeat);if(!this.pc||!this.negotiated)this.fail('peer-left')}};
  }
  signal(m){if(this.ws?.readyState!==1)throw Error('signalling closed');this.ws.send(JSON.stringify(m))}
  async receive(raw){if(typeof raw!=='string'||raw.length>65536)return;const m=JSON.parse(raw);
   if(m.type==='error'){this.fail(m.code||'signalling-failed');return}
   if(m.type==='code'||m.type==='waiting'){this.e.signal?.(m);return}
   if(m.type==='matched'){this.matched=true;if(m.resume)this.timer();this.e.match?.(m);return}
   if(m.type==='offer'&&this.role==='remote'&&this.matched&&!this.pc){this.timer();const p=this.makePeer();await p.setRemoteDescription({type:'offer',sdp:m.sdp});await p.setLocalDescription(await p.createAnswer());await this.gather(p);if(this.closed||this.pc!==p)return;this.signal({type:'answer',sdp:p.localDescription.sdp});this.negotiated=true;return}
   if(m.type==='answer'&&this.role==='tv'&&this.pc&&!this.negotiated){await this.pc.setRemoteDescription({type:'answer',sdp:m.sdp});this.negotiated=true;}
  }
  timer(){clearTimeout(this.timeout);this.timeout=setTimeout(()=>this.fail('direct-connection-failed'),40000)}
  makePeer(){const p=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]});this.pc=p;
   p.onconnectionstatechange=()=>{if(this.pc!==p||this.closed)return;clearTimeout(this.disconnect);if(p.connectionState==='failed'||p.connectionState==='closed')this.fail('direct-connection-failed');else if(p.connectionState==='disconnected')this.disconnect=setTimeout(()=>this.fail('disconnected'),8000)};
   p.ondatachannel=e=>{if(this.role==='remote'&&e.channel.label==='konandai-control-v1'&&!this.dc)this.bind(e.channel);else e.channel.close()};
   return p;
  }
  gather(p){if(p.iceGatheringState==='complete')return Promise.resolve();return new Promise(resolve=>{let done=false;const finish=()=>{if(done)return;done=true;clearTimeout(t);p.removeEventListener('icegatheringstatechange',check);resolve()};const check=()=>{if(p.iceGatheringState==='complete')finish()};const t=setTimeout(finish,12000);p.addEventListener('icegatheringstatechange',check);check()})}
  async offer(){if(this.closed||this.role!=='tv'||!this.matched||this.pc)return;try{this.timer();const p=this.makePeer();this.bind(p.createDataChannel('konandai-control-v1',{ordered:true}));await p.setLocalDescription(await p.createOffer());await this.gather(p);if(this.closed||this.pc!==p)return;this.signal({type:'offer',sdp:p.localDescription.sdp})}catch{this.fail('negotiation-failed')}}
  reject(){try{this.signal({type:'reject'})}catch{}this.stop()}
  bind(dc){this.dc=dc;dc.onopen=()=>{if(this.dc!==dc||this.closed)return;this.opened=true;clearTimeout(this.timeout);clearInterval(this.heartbeat);const ws=this.ws;this.ws=null;try{ws?.close()}catch{}this.timeout=setTimeout(()=>this.fail("handshake-timeout"),12000);this.e.open?.()};
   dc.onmessage=ev=>{if(this.dc!==dc||this.closed||typeof ev.data!=='string'||ev.data.length>8192)return;try{const m=JSON.parse(ev.data);if(m&&typeof m==='object'&&!Array.isArray(m))this.e.message?.(m)}catch{}};
   dc.onclose=()=>{if(this.dc===dc&&!this.closed)this.fail('disconnected')};dc.onerror=()=>{if(this.dc===dc&&!this.closed)this.fail('disconnected')};
  }
  ready(){if(this.opened)clearTimeout(this.timeout)}
  send(m){if(this.closed||this.dc?.readyState!=='open'||this.dc.bufferedAmount>32768)return false;try{const s=JSON.stringify(m);if(s.length>8192)return false;this.dc.send(s);return true}catch{return false}}
  fail(reason){if(this.closed)return;this.stop();this.e.error?.(reason)}
  stop(){this.closed=true;this.opened=false;this.matched=false;this.negotiated=false;clearTimeout(this.timeout);clearTimeout(this.disconnect);clearInterval(this.heartbeat);const s=this.ws,p=this.pc,d=this.dc;this.ws=this.pc=this.dc=null;try{s?.close()}catch{}try{d?.close()}catch{}try{p?.close()}catch{}}
 }
 return {Link,randomHex};
})();
/* PWA-first pairing over authenticated WebRTC Data Channels. */
(()=>{
 if(location.origin!=='https://giannisfanourakis.github.io')return;
 const ja=(navigator.language||'').startsWith('ja'),el=(navigator.language||'').startsWith('el'),tr=(en,jp,gr)=>ja?jp:el?gr:en;
 const words={
  title:tr('Pair remote','リモコン接続','Σύζευξη τηλεχειριστηρίου'),
  connected:tr('Remote connected','リモコン接続済み','Τηλεχειριστήριο συνδεδεμένο'),
  connectedCount:n=>tr(n+' remotes connected',n+' 台のリモコン接続中',n+' τηλεχειριστήρια συνδεδεμένα'),
  remote:n=>tr('Remote '+n,'リモコン '+n,'Τηλεχειριστήριο '+n),
  online:tr('Connected','接続中','Συνδεδεμένο'),offline:tr('Disconnected','未接続','Αποσυνδεδεμένο'),
  paired:tr('Paired remotes','登録済みリモコン','Συζευγμένα τηλεχειριστήρια'),
  add:tr('Add remote','リモコンを追加','Προσθήκη τηλεχειριστηρίου'),
  hint:tr('Open Konandai Remote, tap Add TV and enter this code.','スマートフォンのKonandai Remoteでテレビを追加し、この番号を入力してください。','Ανοίξτε το Konandai Remote, επιλέξτε Προσθήκη TV και εισαγάγετε τον κωδικό.'),
  retry:tr('New code','新しい番号','Νέος κωδικός'),close:tr('Close','閉じる','Κλείσιμο'),
  waiting:tr('Waiting for your phone…','スマートフォンを待っています…','Αναμονή για το κινητό…'),
  connecting:tr('Connecting…','接続中…','Σύνδεση…'),
  approve:tr('Allow remote','接続を許可','Να επιτραπεί'),reject:tr('Reject','拒否','Απόρριψη'),
  verify:tr('Check that this number matches the number on your phone, then allow the connection.','スマートフォンに表示された番号と一致することを確認し、接続を許可してください。','Ελέγξτε ότι ο αριθμός είναι ίδιος στο κινητό και επιτρέψτε τη σύνδεση.'),
  expired:tr('Pairing ended. Select Add remote to try again.','接続が終了しました。リモコンを追加して再試行してください。','Η σύζευξη έληξε. Επιλέξτε Προσθήκη τηλεχειριστηρίου.'),
  failed:tr('Direct connection failed. Check that both devices are on the same Wi-Fi and try again.','直接接続できません。同じWi-Fiに接続して再試行してください。','Η απευθείας σύνδεση απέτυχε. Ελέγξτε το ίδιο Wi-Fi και δοκιμάστε ξανά.'),
  forget:tr('Forget','解除','Κατάργηση'),other:tr('Close the other Konandai TV window before pairing.','別のテレビ画面を閉じてください。','Κλείστε το άλλο παράθυρο Konandai TV.')
 };
 const legacyKey='konandai.rtc.pair.v1',key='konandai.rtc.pairs.v2',lease='konandai.rtc.owner.v1',owner=KonandaiRtc.randomHex(16),actions=new Set(['channel','up','down','volumeUp','volumeDown','mute','standby','wake','guide','back','retry','playPause','info']);
 const records=new Map();let pending=null,owned=false;
 const valid=p=>/^[a-f0-9]{64}$/.test(p?.key)&&/^[a-f0-9]{32}$/.test(p?.id);
 const session=(pair,initial=false)=>({pair,initial,link:null,accepted:false,ready:false,ack:0,next:0,delay:3000});
 function readPairs(){try{const list=localStorage.getItem(key);const data=list===null?[JSON.parse(localStorage.getItem(legacyKey)||'null')]:JSON.parse(list);return Array.isArray(data)?data.filter(valid):[]}catch{return []}}
 function loadPairs(){records.clear();const keys=new Set();for(const p of readPairs()){if(records.has(p.id)||keys.has(p.key))continue;keys.add(p.key);records.set(p.id,session({key:p.key,id:p.id}));}}
 function persist(){const list=[...records.values()].map(s=>s.pair);try{localStorage.setItem(key,JSON.stringify(list));if(list.length)localStorage.setItem(legacyKey,JSON.stringify(list[0]));else localStorage.removeItem(legacyKey);localStorage.removeItem('konandai.public.remote')}catch{}}
 const button=document.createElement('button');button.id='publicPairOpen';button.textContent=words.title;$('controls').append(button);
 const dialog=document.createElement('dialog');dialog.id='publicPairDialog';dialog.setAttribute('aria-labelledby','publicPairTitle');
 const header=document.createElement('div');header.className='guideHead';const title=document.createElement('h2');title.id='publicPairTitle';title.textContent=words.title;const close=document.createElement('button');close.textContent=words.close;header.append(title,close);
 const hint=document.createElement('p'),digits=document.createElement('strong');digits.id='publicPairCode';digits.setAttribute('aria-live','polite');const status=document.createElement('p');status.setAttribute('role','status');
 const retry=document.createElement('button');retry.id='publicPairAdd';
 const approve=document.createElement('button');approve.textContent=words.approve;const reject=document.createElement('button');reject.textContent=words.reject;
 const listTitle=document.createElement('h3');listTitle.textContent=words.paired;const list=document.createElement('div');list.id='publicPairList';
 dialog.append(header,hint,digits,status,approve,reject,retry,listTitle,list);$('tv').append(dialog);
 function render(message='',code='',confirmation=false){status.textContent=message;digits.textContent=code;hint.textContent=confirmation?words.verify:code?words.hint:'';approve.hidden=reject.hidden=!confirmation;retry.hidden=confirmation;retry.textContent=pending?words.retry:words.add}
 function refresh(){const count=[...records.values()].filter(s=>s.ready).length;button.textContent=count===1?words.connected:count>1?words.connectedCount(count):words.title;listTitle.hidden=!records.size;list.hidden=!records.size;list.replaceChildren();let n=0;
  for(const s of records.values()){const row=document.createElement('div');row.className='publicPairRow';const label=document.createElement('span');label.textContent=words.remote(++n)+' · '+(s.ready?words.online:words.offline);const forget=document.createElement('button');forget.textContent=words.forget;forget.setAttribute('aria-label',words.forget+' '+words.remote(n));forget.onclick=()=>{if(!owns())return;const current=records.get(s.pair.id);if(!current)return;stop(current);records.delete(s.pair.id);persist();refresh()};row.append(label,forget);list.append(row)}
 }
 function stop(s){const x=s.link;s.link=null;s.ready=s.accepted=false;s.ack=0;x?.stop()}
 function cancelPending(){if(!pending)return;const s=pending;pending=null;stop(s)}
 function stopAll(){cancelPending();for(const s of records.values())stop(s);refresh()}
 function owns(){if(document.hidden)return false;try{const v=JSON.parse(localStorage.getItem(lease)||'null');if(v&&v.owner!==owner&&v.until>Date.now()){if(owned){owned=false;stopAll()}return false}localStorage.setItem(lease,JSON.stringify({owner,until:Date.now()+15000}))}catch{}if(!owned){owned=true;loadPairs();refresh()}return true}
 function release(){owned=false;try{if(JSON.parse(localStorage.getItem(lease)||'null')?.owner===owner)localStorage.removeItem(lease)}catch{}}
 function current(s,x){return s.link===x&&(pending===s||records.get(s.pair.id)===s)}
 function state(s){if(!s.ready||!s.link||!Array.isArray(catalog)||catalog.length!==19)return;s.link.send({type:'state',name:'Konandai TV',ack:s.ack,channel:Math.min(selected,s.maxChannels),channels:catalog.slice(0,s.maxChannels).map(c=>String(selected>s.maxChannels&&c.number===s.maxChannels?selected+' '+catalog[selected-1].title:c.title).slice(0,120)),volume,muted:actualMute(),standby,playing,guide:$('guide').open})}
 function broadcast(){for(const s of records.values())state(s)}
 function failed(s,reason){const quick=s.ready||reason==='expired';stop(s);if(pending===s){pending=null;render(['direct-connection-failed','negotiation-failed'].includes(reason)?words.failed:words.expired)}else{s.next=Date.now()+(quick?0:s.delay);s.delay=quick?3000:Math.min(15000,s.delay*2)}refresh()}
 function start(s){stop(s);
  const x=new KonandaiRtc.Link('tv',{
   signal:m=>{if(current(s,x)&&pending===s&&m.type==='code')render(words.waiting,m.code)},
   match:m=>{if(!current(s,x)||!owns()||!current(s,x))return;if(m.resume&&!s.initial){s.accepted=true;x.offer()}else if(pending===s&&s.initial){render(words.verify,m.verify,true)}},
   open:()=>{if(!current(s,x)||!s.accepted||!owns()||!current(s,x)){x.stop();return}x.send({type:'hello',protocol:1,key:s.pair.key,id:s.pair.id})},
   message:m=>{if(!current(s,x)||!s.accepted||!owns()||!current(s,x))return;
    if(m.type==='hello-ack'&&!s.ready&&m.protocol===1){s.maxChannels=m.maxChannels>=19?19:m.maxChannels>=17?17:16;s.ready=true;s.heartbeat=m.heartbeat===true;s.seen=Date.now();x.ready();s.delay=3000;
     if(pending===s){pending=null;s.initial=false;records.set(s.pair.id,s);persist();render();if(dialog.open)dialog.close()}
     refresh();broadcast();return}
    if(s.ready&&m.type==='alive'){s.seen=Date.now();return}
    if(!s.ready||m.type!=='command'||!Number.isSafeInteger(m.id)||m.id<=s.ack||m.id>1000000000||!actions.has(m.action)||(m.action==='channel'&&(!Number.isInteger(m.channel)||m.channel<1||m.channel>s.maxChannels)))return;
    runControl(m.action,m.channel);s.ack=m.id;broadcast();
   },error:reason=>{if(current(s,x))failed(s,reason)}
  });s.link=x;x.start(s.initial?{type:'create'}:{type:'resume',role:'tv',key:s.pair.key});
 }
 function add(){if(!owns()){render(words.other);return}cancelPending();pending=session({key:KonandaiRtc.randomHex(32),id:KonandaiRtc.randomHex(16)},true);render(words.connecting);start(pending)}
 button.onclick=()=>{hideControls();if(!dialog.open)dialog.showModal();if(!owns()){render(words.other);return}refresh();if(pending)return;if(!records.size){add();return}render()};
 retry.onclick=add;approve.onclick=()=>{if(owns()&&pending?.link&&!pending.accepted){pending.accepted=true;render(words.connecting);pending.link.offer()}};
 reject.onclick=()=>{pending?.link?.reject();cancelPending();render(words.expired);refresh()};
 close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{if(!dialog.open){cancelPending();render();refresh()}});
 function tick(){if(document.hidden||(!records.size&&!pending)||!owns())return;const now=Date.now();for(const s of records.values()){if(s.ready&&s.heartbeat&&now-s.seen>15000)s.link.fail('remote-timeout');if(!s.link&&now>=s.next)start(s)}broadcast()}
 window.addEventListener('pagehide',()=>{stopAll();release()});document.addEventListener('visibilitychange',()=>{if(document.hidden){stopAll();release()}else{tick();if(dialog.open)render()}});
 window.addEventListener('online',()=>{for(const s of records.values()){if(!s.ready&&!s.accepted){stop(s);s.next=0;s.delay=3000}}tick()});
 loadPairs();render();refresh();setInterval(tick,850);tick();
})();
// Installed browsers can fall back to standalone even with display: fullscreen.
(function launchFullscreen(){
  if(typeof matchMedia !== 'function' ||
     !(matchMedia('(display-mode: standalone)').matches || navigator.standalone) ||
     matchMedia('(display-mode: fullscreen)').matches) return;
  const tv=$('tv');
  const request=tv.requestFullscreen || tv.webkitRequestFullscreen;
  if(!request || document.fullscreenEnabled===false) return;
  const listeners=new AbortController();
  const options={capture:true,signal:listeners.signal};
  function stop(){listeners.abort();}
  function attempt(event){
    if(document.fullscreenElement || document.webkitFullscreenElement ||
       matchMedia('(display-mode: fullscreen)').matches) return stop();
    if(event){
      if(!event.isTrusted || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if(event.target?.closest?.('#full') || ['Escape','F11','f','F'].includes(event.key)) return stop();
      if(event.target?.closest?.('dialog,input,textarea,select,a') ||
         (event.type==='keydown' && !/^(Enter| |ArrowUp|ArrowDown|ChannelUp|ChannelDown|PageUp|PageDown|[0-9])$/.test(event.key))) return;
      stop();
    }
    try{request.call(tv)?.then(stop)?.catch(()=>{});}catch{}
  }
  document.addEventListener('fullscreenchange',stop,options);
  document.addEventListener('webkitfullscreenchange',stop,options);
  document.addEventListener('click',attempt,options);
  document.addEventListener('keydown',attempt,options);
  // Only try without a gesture when the browser grants automatic fullscreen.
  navigator.permissions?.query({name:'fullscreen',allowWithoutGesture:true})
    .then(p=>{if(p.state==='granted' && !listeners.signal.aborted) attempt();})
    .catch(()=>{});
})();
