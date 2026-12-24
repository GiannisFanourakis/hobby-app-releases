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