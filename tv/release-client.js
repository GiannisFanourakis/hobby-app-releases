'use strict';
// Public HTTPS page: move only at standby to an immutable same-origin release.
(()=>{if(location.hostname!=='giannisfanourakis.github.io')return;
 const root='/hobby-app-releases/tv/',current=Number(document.querySelector('meta[name=konandai-release]')?.content)||0;
 let next=0,checking=false,last=0;
 async function check(){if(checking)return;checking=true;try{const r=await fetch(root+'latest.json?minute='+Math.floor(Date.now()/60000),{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)return;const m=await r.json();if(m.schema!==1||!Number.isSafeInteger(m.version)||m.version<=current||m.version>1000000000||m.minHost!==1)return;next=m.version;}catch{}finally{checking=false;last=Date.now();}}
 async function tick(){if(document.hidden)return;if(Date.now()-last>=1800000)await check();if(!next||typeof standby==='undefined'||!standby)return;const target=root+'releases/'+next+'/';try{const r=await fetch(target+'index.html',{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)return;const text=await r.text();if(!text.includes('<meta name="konandai-release" content="'+next+'">')||!standby)return;location.replace(target);}catch{}}
 setInterval(tick,5000);window.addEventListener('online',()=>{last=0;tick()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});tick();
})();