'use strict';
// On the public HTTPS host, navigate to immutable releases only while in standby.
(()=>{if(location.hostname!=='giannisfanourakis.github.io')return;
 const root='/hobby-app-releases/tv/',current=Number(document.querySelector('meta[name=konandai-release]')?.content)||0;
 const files=['index.html','player.js','appliance.js','style.css','channels.json','hls.light.min.js','LICENSE-hls.js.txt','icon.png','icon.svg','manifest.webmanifest','release-client.js'];
 let next=null,busy=false,last=0,retryAt=0;
 const safe=()=>!document.hidden&&typeof standby!=='undefined'&&standby&&!document.querySelector('dialog[open]');
 async function request(url,cache='no-store'){const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);try{const r=await fetch(url,{cache,signal:c.signal,redirect:'error'});if(!r.ok)throw Error('HTTP '+r.status);return new Uint8Array(await r.arrayBuffer());}finally{clearTimeout(t);}}
 function valid(m){return m?.schema===1&&m.minHost===1&&Number.isSafeInteger(m.version)&&m.version>current&&m.version<=1000000000&&Array.isArray(m.files)&&m.files.length===files.length&&new Set(m.files.map(f=>f.name)).size===files.length&&m.files.every(f=>files.includes(f.name)&&Number.isSafeInteger(f.size)&&f.size>0&&f.size<=1000000&&/^[a-f0-9]{64}$/.test(f.sha256));}
 async function tick(){if(document.hidden||busy)return;busy=true;try{if(Date.now()-last>=1800000){last=Date.now();try{const m=JSON.parse(new TextDecoder().decode(await request(root+'latest.json?minute='+Math.floor(Date.now()/60000))));if(valid(m))next=m;}catch{}}
 if(!next||!safe()||Date.now()<retryAt||!crypto.subtle)return;retryAt=Date.now()+60000;const target=root+'releases/'+next.version+'/';
 for(const f of next.files){if(!safe())return;const suffix=['player.js','appliance.js','style.css','release-client.js'].includes(f.name)?'?v='+next.version:'';const b=await request(target+f.name+suffix,'force-cache');if(b.length!==f.size)throw Error('Size');const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(actual!==f.sha256)throw Error('Checksum');if(f.name==='index.html'&&!new TextDecoder().decode(b).includes('<meta name="konandai-release" content="'+next.version+'">'))throw Error('Entry');}
 if(safe())location.replace(target+'index.html');
 }catch{}finally{busy=false;}}
 setInterval(tick,5000);window.addEventListener('online',()=>{last=0;tick()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});tick();
})();