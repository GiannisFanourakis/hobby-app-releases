// Konandai: rendezvous only. No media or control commands are relayed.
const ORIGINS=new Set(['https://giannisfanourakis.github.io','https://appassets.androidplatform.net']);
const MAX=64*1024, TTL=120000, RESUME=600000;
const pin=()=>{const a=new Uint16Array(1);do{crypto.getRandomValues(a)}while(a[0]>=60000);return String(a[0]%10000).padStart(4,'0')};
const get=s=>s.deserializeAttachment()||{};
const put=(s,a)=>s.serializeAttachment(a);
const send=(s,m)=>{try{s.send(JSON.stringify(m))}catch{}};
const close=(s,reason)=>{try{s.close(1000,reason)}catch{}};
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(u.pathname==='/health'&&req.method==='GET')return Response.json({service:'konandai-signal',version:1,relay:false},{headers:{'Cache-Control':'no-store'}});
 if(u.pathname!=='/signal'||req.method!=='GET'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('Not found',{status:404});
 if(!ORIGINS.has(req.headers.get('Origin')))return new Response('Origin denied',{status:403});
 const ip=req.headers.get('CF-Connecting-IP')||'unknown';if(!(await env.CONNECT_LIMIT.limit({key:ip})).success)return new Response('Try again later',{status:429});
 return env.PAIR_ROOMS.get(env.PAIR_ROOMS.idFromName('household-rendezvous-v1')).fetch(req);
}};
export class PairRooms {
 constructor(ctx,env){this.ctx=ctx;this.env=env}
 sockets(){return this.ctx.getWebSockets().filter(s=>s.readyState===1)}
 async fetch(req){
  if(this.sockets().length>=100)return new Response('Busy',{status:503});
  const p=new WebSocketPair();this.ctx.acceptWebSocket(p[1]);put(p[1],{deadline:Date.now()+15000,role:null,count:0,tries:0});
  this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'));
  if(!(await this.ctx.storage.getAlarm()))await this.ctx.storage.setAlarm(Date.now()+30000);
  return new Response(null,{status:101,webSocket:p[0]});
 }
 peer(s,a){return a.session&&this.sockets().find(t=>{if(t===s)return false;const b=get(t);return b.session===a.session&&b.role!==a.role&&b.deadline>Date.now()})}
 match(tv,remote,resume){const a=get(tv),b=get(remote),session=crypto.randomUUID(),verify=pin(),deadline=Date.now()+TTL;put(tv,{...a,session,deadline,stage:'matched'});put(remote,{...b,session,deadline,stage:'matched'});send(tv,{type:'matched',verify,resume});send(remote,{type:'matched',verify,resume})}
 async webSocketMessage(s,raw){
  const a=get(s),now=Date.now();if(typeof raw!=='string'||raw.length>MAX||a.deadline<=now||a.count>=24){close(s,'expired');return}
  let m;try{m=JSON.parse(raw)}catch{close(s,'invalid');return}
  if(!m||typeof m!=='object'||Array.isArray(m)){close(s,'invalid');return}
  a.count++;put(s,a);
  if(!a.role){
   if(m.type==='create'){
    let code;for(let i=0;i<30;i++){const c=pin();if(!this.sockets().some(t=>{const b=get(t);return b.group==='p:'+c&&b.deadline>now})){code=c;break}}
    if(!code){send(s,{type:'error',code:'busy'});close(s,'busy');return}
    put(s,{...a,role:'tv',group:'p:'+code,deadline:now+TTL,stage:'waiting'});send(s,{type:'code',code,expires:TTL});return
   }
   if(m.type==='join'&&/^\d{4}$/.test(m.code||'')){
    const tv=this.sockets().find(t=>{const b=get(t);return b.role==='tv'&&b.group==='p:'+m.code&&b.stage==='waiting'&&b.deadline>now});
    if(!tv){send(s,{type:'error',code:'not-found'});close(s,'not-found');return}
    put(s,{...a,role:'remote',group:'p:'+m.code,deadline:now+TTL,stage:'waiting'});this.match(tv,s,false);return
   }
   if(m.type==='resume'&&/^[a-f0-9]{64}$/.test(m.key||'')&&['tv','remote'].includes(m.role)){
    const group='r:'+m.key,other=this.sockets().find(t=>{const b=get(t);return b.group===group&&b.role!==m.role&&b.stage==='waiting'&&b.deadline>now});
    if(this.sockets().some(t=>{const b=get(t);return t!==s&&b.group===group&&b.role===m.role&&b.deadline>now})){send(s,{type:'error',code:'in-use'});close(s,'in-use');return}
    put(s,{...a,role:m.role,group,deadline:now+RESUME,stage:'waiting'});send(s,{type:'waiting'});if(other){this.match(m.role==='tv'?s:other,m.role==='tv'?other:s,true)}return
   }
   close(s,'invalid');return
  }
  const p=this.peer(s,a);if(!p){close(s,'peer unavailable');return}
  const b=get(p);
  if(m.type==='offer'&&a.role==='tv'&&a.stage==='matched'&&b.stage==='matched'&&typeof m.sdp==='string'&&m.sdp.length<=MAX-256&&m.sdp.startsWith('v=0')){
   put(s,{...a,stage:'offered'});put(p,{...b,stage:'offered'});send(p,{type:'offer',sdp:m.sdp});return
  }
  if(m.type==='answer'&&a.role==='remote'&&a.stage==='offered'&&b.stage==='offered'&&typeof m.sdp==='string'&&m.sdp.length<=MAX-256&&m.sdp.startsWith('v=0')){
   put(s,{...a,stage:'answered'});put(p,{...b,stage:'answered'});send(p,{type:'answer',sdp:m.sdp});return
  }
  if(m.type==='reject'&&a.role==='tv'&&a.stage==='matched'){send(p,{type:'error',code:'rejected'});close(p,'rejected');close(s,'rejected');return}
  close(s,'invalid message');
 }
 webSocketClose(s,code,reason){const a=get(s),p=this.peer(s,a);if(p&&a.stage!=='answered'){send(p,{type:'error',code:'peer-left'});close(p,'peer left')}try{s.close(code,reason)}catch{}}
 webSocketError(s){this.webSocketClose(s,1011,"socket error")}
 async alarm(){const now=Date.now();let keep=false;for(const s of this.sockets()){if(get(s).deadline<=now){send(s,{type:'error',code:'expired'});close(s,'expired')}else keep=true}if(keep)await this.ctx.storage.setAlarm(now+30000)}
}