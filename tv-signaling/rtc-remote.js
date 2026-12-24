/* Android local WebView engine. Only the native app supplies the input code. */
(()=>{
 let link=null,requested='',hello=null,ready=false,seq=0,lastState=0,lastAlive=0,reconnectTimer=null,delay=3000,mode='',bridgeEpoch=0;
 const emit=m=>{try{KonandaiNative.event(JSON.stringify({...m,epoch:bridgeEpoch}))}catch{}};
 const stop=()=>{clearTimeout(reconnectTimer);link?.stop();link=null;ready=false;hello=null;lastState=lastAlive=0;seq=0};
 function start(kind,value){stop();mode=kind;requested=value;
  const x=new KonandaiRtc.Link('remote',{
   signal:m=>{if(link===x)emit({type:'status',status:'waiting'})},
   match:m=>{if(link===x){emit({type:'match',verify:m.resume?'':m.verify})}},
   open:()=>{if(link===x)emit({type:'status',status:'negotiating'})},
   message:m=>{if(link!==x)return;
    if(m.type==='hello'&&!hello&&m.protocol===1&&/^[a-f0-9]{64}$/.test(m.key)&&/^[a-f0-9]{32}$/.test(m.id)&&(kind==='join'||m.key===requested)){hello={key:m.key,id:m.id};x.send({type:'hello-ack',protocol:1,heartbeat:true,maxChannels:19});return}
    if(!hello||m.type!=='state'||!Number.isSafeInteger(m.ack)||m.ack<0||m.ack>seq||!Number.isInteger(m.channel)||m.channel<1||!Array.isArray(m.channels)||![16,17,19].includes(m.channels.length)||m.channel>m.channels.length||!Number.isFinite(m.volume)||m.volume<0||m.volume>100)return;
    if(!ready){ready=true;x.ready();delay=3000;mode='resume';requested=hello.key;emit({type:'paired',key:hello.key,id:hello.id})}
    lastState=Date.now();if(lastState-lastAlive>=2500&&x.send({type:'alive'}))lastAlive=lastState;emit({type:'state',data:{name:'Konandai TV',ack:m.ack,channel:m.channel,channels:m.channels.map(v=>String(v).slice(0,120)),volume:Math.round(m.volume),muted:m.muted===true,standby:m.standby===true,playing:m.playing===true,guide:m.guide===true}});
   },
   error:reason=>{if(link!==x)return;const quick=ready||reason==='expired';stop();emit({type:'disconnected',reason});if(mode==='resume'&&/^[a-f0-9]{64}$/.test(requested)){reconnectTimer=setTimeout(()=>start('resume',requested),quick?500:delay);delay=quick?3000:Math.min(delay*2,15000)}}
  });link=x;emit({type:'status',status:'connecting'});x.start(kind==='join'?{type:'join',code:value}:{type:'resume',role:'remote',key:value});
 }
 window.remoteStart=(kind,value,epoch=0)=>{if((kind==='join'&&/^\d{4}$/.test(value))||(kind==='resume'&&/^[a-f0-9]{64}$/.test(value))){bridgeEpoch=epoch;delay=3000;start(kind,value)}};
 window.remoteStop=()=>{mode='';requested='';stop()};
 window.remoteCommand=m=>{if(!ready||!link||!Number.isSafeInteger(m.id)||m.id<=seq)return;seq=m.id;link.send({type:'command',id:m.id,action:m.action,channel:m.channel})};
 window.addEventListener('online',()=>{if(mode==='resume'&&!ready&&!link?.matched){delay=3000;start('resume',requested)}});
 setInterval(()=>{if(ready&&Date.now()-lastState>7000)link?.fail('disconnected')},1000);
 emit({type:'engine-ready'});
})();