'use strict';
// Public PWA only. Cache verified UI bundles, never streams, LAN traffic or pairing data.
const ROOT=new URL('./',self.location.href).href, PREFIX='konandai-webtv-shell-v1-';
const FILES=['index.html','player.js','appliance.js','style.css','channels.json','hls.light.min.js','LICENSE-hls.js.txt','icon.png','icon.svg','manifest.webmanifest','release-client.js'];
const versioned=new Set(['player.js','appliance.js','style.css','release-client.js']);
const cacheName=v=>PREFIX+v, url=(v,f)=>ROOT+'releases/'+v+'/'+f+(versioned.has(f)?'?v='+v:'');
let work=null;
function valid(m){return m?.schema===1&&m.minHost===1&&Number.isSafeInteger(m.version)&&m.version>=6&&m.version<=1000000000&&Array.isArray(m.files)&&m.files.length===FILES.length&&new Set(m.files.map(f=>f.name)).size===FILES.length&&m.files.every(f=>FILES.includes(f.name)&&Number.isSafeInteger(f.size)&&f.size>0&&f.size<=1000000&&/^[a-f0-9]{64}$/.test(f.sha256));}
async function request(u,max){const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);try{const r=await fetch(u,{cache:'no-store',redirect:'error',signal:c.signal});if(!r.ok||!r.body)throw Error('HTTP '+r.status);const reader=r.body.getReader(),chunks=[];let total=0;try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>max)throw Error('Size');chunks.push(value);}const b=new Uint8Array(total);let at=0;for(const x of chunks){b.set(x,at);at+=x.length;}return {bytes:b,headers:r.headers};}finally{await reader.cancel().catch(()=>{});}}finally{clearTimeout(t);}}
async function stage(){if(work)return work;work=(async()=>{const {bytes}=await request(ROOT+'latest.json?minute='+Math.floor(Date.now()/60000),16384);const m=JSON.parse(new TextDecoder().decode(bytes));if(!valid(m))throw Error('Manifest');const name=cacheName(m.version),cache=await caches.open(name),marker=ROOT+'__offline_ready/'+m.version;
 if(await cache.match(marker))return m.version;
 try{for(const f of m.files){const u=url(m.version,f.name),{bytes:b,headers}=await request(u,f.size);if(b.length!==f.size)throw Error('Size '+f.name);const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(hash!==f.sha256)throw Error('Checksum '+f.name);if(f.name==='index.html'&&!new TextDecoder().decode(b).includes('<meta name="konandai-release" content="'+m.version+'">'))throw Error('Entry');await cache.put(u,new Response(b,{headers:{'Content-Type':headers.get('Content-Type')||'application/octet-stream','X-Content-Type-Options':'nosniff'}}));}
 await cache.put(marker,new Response('ready'));return m.version;
 }catch(e){await caches.delete(name);throw e;}
 })().finally(()=>{work=null;});return work;}
async function versions(){const found=[];for(const n of await caches.keys()){if(!n.startsWith(PREFIX))continue;const v=Number(n.slice(PREFIX.length));if(Number.isSafeInteger(v)&&v>=6&&(await (await caches.open(n)).match(ROOT+'__offline_ready/'+v)))found.push(v);}return found.sort((a,b)=>b-a);}
async function prune(){const vs=await versions(),keep=new Set(vs.slice(0,3));for(const c of await self.clients.matchAll({type:'window',includeUncontrolled:true})){if(!c.url.startsWith(ROOT))continue;const m=c.url.slice(ROOT.length).match(/^releases\/(\d+)\//);if(m)keep.add(Number(m[1]));}for(const v of vs)if(!keep.has(v))await caches.delete(cacheName(v));}
self.addEventListener('install',e=>e.waitUntil(stage().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{await self.clients.claim();await prune();})()));
self.addEventListener('message',e=>{if(e.data?.type!=='stage-webtv'||!e.source?.url?.startsWith(ROOT))return;e.waitUntil((async()=>{try{const v=await stage();await prune();e.ports[0]?.postMessage({ok:true,version:v});}catch{e.ports[0]?.postMessage({ok:false});}})());});
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET'||!r.url.startsWith(ROOT))return;
 const relative=u.pathname.slice(new URL(ROOT).pathname.length);
 const m=relative.match(/^releases\/(\d+)\/([^/]*)$/);
 if(r.mode==='navigate'&&(relative===''||relative==='index.html'||m&&(!m[2]||m[2]==='index.html'))){e.respondWith((async()=>{
  // An installed shortcut may point at an older release. Only promote a fully
  // verified bundle on navigation, never interrupt a playing TV window.
  if(m){
   const v=Number(m[1]),cacheNameForVersion=cacheName(v);
   const [latest]=await versions();
   if(latest>v)return Response.redirect(url(latest,'index.html'),302);
   if(await caches.match(ROOT+'__offline_ready/'+v,{cacheName:cacheNameForVersion})){const b=await caches.match(url(v,'index.html'),{cacheName:cacheNameForVersion});if(b)return b;}}
 try{const response=await fetch(r,{cache:'no-cache'});if(response.ok)return response;}catch{}
 const vs=await versions();if(vs.length)return Response.redirect(url(vs[0],'index.html'),302);return new Response('Konandai TV needs an internet connection for its first launch.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});})());return;}
 if(!m||!FILES.includes(m[2]))return;const v=Number(m[1]);if(!Number.isSafeInteger(v))return;
 e.respondWith((async()=>{const name=cacheName(v);if(await caches.match(ROOT+'__offline_ready/'+v,{cacheName:name})){const cached=await caches.match(url(v,m[2]),{cacheName:name});if(cached)return cached;}return fetch(r);})());
});
