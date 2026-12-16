/* PWA-first pairing over authenticated WebRTC Data Channels. */
(()=>{
 if(location.origin!=='https://giannisfanourakis.github.io')return;
 const ja=(navigator.language||'').startsWith('ja'),el=(navigator.language||'').startsWith('el'),tr=(en,jp,gr)=>ja?jp:el?gr:en;
 const words={title:tr('Pair remote','リモコン接続','Σύζευξη τηλεχειριστηρίου'),connected:tr('Remote connected','リモコン接続済み','Τηλεχειριστήριο συνδεδεμένο'),hint:tr('Open Konandai Remote, tap Add TV and enter this code.','スマートフォンのKonandai Remoteでテレビを追加し、この番号を入力してください。','Ανοίξτε το Konandai Remote, επιλέξτε Προσθήκη TV και εισαγάγετε τον κωδικό.'),retry:tr('New code','新しい番号','Νέος κωδικός'),close:tr('Close','閉じる','Κλείσιμο'),waiting:tr('Waiting for your phone…','スマートフォンを待っています…','Αναμονή για το κινητό…'),connecting:tr('Connecting…','接続中…','Σύνδεση…'),approve:tr('Allow remote','接続を許可','Να επιτραπεί'),reject:tr('Reject','拒否','Απόρριψη'),verify:tr('Check that this number matches the number on your phone, then allow the connection.','スマートフォンに表示された番号と一致することを確認し、接続を許可してください。','Ελέγξτε ότι ο αριθμός είναι ίδιος στο κινητό και επιτρέψτε τη σύνδεση.'),expired:tr('Pairing ended. Select New code to try again.','接続が終了しました。新しい番号を表示してください。','Η σύζευξη έληξε. Επιλέξτε Νέος κωδικός.'),failed:tr('Direct connection failed. Check that both devices are on the same Wi-Fi and try again.','直接接続できません。同じWi-Fiに接続して再試行してください。','Η απευθείας σύνδεση απέτυχε. Ελέγξτε το ίδιο Wi-Fi και δοκιμάστε ξανά.'),lost:tr('Remote disconnected. Open the remote app to reconnect.','接続が切れました。リモコンアプリを開いてください。','Αποσύνδεση. Ανοίξτε το τηλεχειριστήριο για επανασύνδεση.'),forget:tr('Forget paired remote','接続を解除','Κατάργηση σύζευξης'),other:tr('Close the other Konandai TV window before pairing.','別のテレビ画面を閉じてください。','Κλείστε το άλλο παράθυρο Konandai TV.')};
 const key='konandai.rtc.pair.v1',lease='konandai.rtc.owner.v1',owner=KonandaiRtc.randomHex(16),actions=new Set(['channel','up','down','volumeUp','volumeDown','mute','standby','wake','guide','back','retry','playPause','info']);
 let saved=null;try{const x=JSON.parse(localStorage.getItem(key)||'null');if(/^[a-f0-9]{64}$/.test(x?.key)&&/^[a-f0-9]{32}$/.test(x?.id))saved=x}catch{}
 const button=document.createElement('button');button.id='publicPairOpen';button.textContent=words.title;$('controls').append(button);
 const dialog=document.createElement('dialog');dialog.id='publicPairDialog';dialog.setAttribute('aria-labelledby','publicPairTitle');
 const header=document.createElement('div');header.className='guideHead';const title=document.createElement('h2');title.id='publicPairTitle';title.textContent=words.title;const close=document.createElement('button');close.textContent=words.close;header.append(title,close);
 const hint=document.createElement('p'),digits=document.createElement('strong');digits.id='publicPairCode';digits.setAttribute('aria-live','polite');const status=document.createElement('p');status.setAttribute('role','status');
 const retry=document.createElement('button');retry.textContent=words.retry;const approve=document.createElement('button');approve.textContent=words.approve;const reject=document.createElement('button');reject.textContent=words.reject;const forget=document.createElement('button');forget.textContent=words.forget;dialog.append(header,hint,digits,status,approve,reject,retry,forget);$('tv').append(dialog);
 let link=null,initial=false,live=false,accepted=false,ready=false,ack=0,pair=null,next=0,delay=3000;
 function owns(){if(document.hidden)return false;try{const x=JSON.parse(localStorage.getItem(lease)||'null');if(x&&x.owner!==owner&&x.until>Date.now())return false;localStorage.setItem(lease,JSON.stringify({owner,until:Date.now()+15000}));return true}catch{return true}}
 function release(){try{if(JSON.parse(localStorage.getItem(lease)||'null')?.owner===owner)localStorage.removeItem(lease)}catch{}}
 function render(message,code='',confirmation=false){status.textContent=message;digits.textContent=code;hint.textContent=confirmation?words.verify:code?words.hint:'';approve.hidden=reject.hidden=!confirmation;retry.hidden=confirmation;forget.hidden=!saved}
 function save(p){saved=p;try{localStorage.setItem(key,JSON.stringify(p));localStorage.removeItem('konandai.public.remote')}catch{}}
 function stop(){link?.stop();link=null;live=ready=accepted=false;ack=0;button.textContent=words.title}
 function failed(reason){stop();if(initial){render(['direct-connection-failed','negotiation-failed'].includes(reason)?words.failed:words.expired);initial=false}else{next=Date.now()+delay;delay=Math.min(30000,delay*2);render(words.lost)}}
 function state(){if(!ready||!link||!Array.isArray(catalog)||catalog.length!==16)return;link.send({type:'state',name:'Konandai TV',ack,channel:selected,channels:catalog.map(c=>String(c.title).slice(0,120)),volume,muted:actualMute(),standby,playing,guide:$('guide').open})}
 function start(isNew){if(!owns()){render(words.other);return}stop();initial=isNew;accepted=false;pair=isNew?{key:KonandaiRtc.randomHex(32),id:KonandaiRtc.randomHex(16)}:saved;ack=0;
  if(!pair)return;render(isNew?words.connecting:words.lost);
  const x=new KonandaiRtc.Link('tv',{
   signal:m=>{if(link!==x)return;if(m.type==='code')render(words.waiting,m.code)},
   match:m=>{if(link!==x)return;if(m.resume&&!initial){accepted=true;x.offer()}else if(initial){render(words.verify,m.verify,true)}},
   open:()=>{if(link!==x||!accepted){x.stop();return}live=true;x.send({type:'hello',protocol:1,key:pair.key,id:pair.id});},
   message:m=>{if(link!==x||!accepted)return;
    if(m.type==='hello-ack'&&!ready&&m.protocol===1){ready=true;x.ready();save(pair);initial=false;delay=3000;button.textContent=words.connected;render(words.connected);dialog.close();state();return}
    if(!ready||!owns()||m.type!=='command'||!Number.isSafeInteger(m.id)||m.id<=ack||m.id>1000000000||!actions.has(m.action)||(m.action==='channel'&&(!Number.isInteger(m.channel)||m.channel<1||m.channel>16)))return;
    runControl(m.action,m.channel);ack=m.id;state();
   },error:reason=>{if(link===x)failed(reason)}
  });link=x;x.start(isNew?{type:'create'}:{type:'resume',role:'tv',key:pair.key});
 }
 button.onclick=()=>{hideControls();if(!dialog.open)dialog.showModal();if(live&&ready){render(words.connected);return}if(initial&&link)return;if(saved){render(words.lost);if(!link)start(false)}else start(true)};
 retry.onclick=()=>start(true);approve.onclick=()=>{if(initial&&link&&!accepted){accepted=true;render(words.connecting);link.offer()}};
 reject.onclick=()=>{link?.reject();stop();initial=false;render(words.expired);next=Date.now()+3000};
 forget.onclick=()=>{stop();initial=false;saved=null;try{localStorage.removeItem(key)}catch{}render(words.expired)};
 close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{if(initial&&!ready){stop();initial=false;next=Date.now()+3000}});
 function tick(){if(document.hidden||(!link&&!saved&&!initial))return;if(!owns()){if(link)stop();return}if(!link&&saved&&!initial&&Date.now()>=next)start(false);if(ready)state()}
 window.addEventListener('pagehide',()=>{stop();release()});document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();initial=false;release()}else{next=0;tick()}});
 setInterval(tick,850);tick();
})();