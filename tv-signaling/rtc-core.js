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