'use strict';
// Host-owned watchdog, independent of the downloadable bundle.
// Only observes the active version. A failed trial is rolled back by the host.
(()=>{const current=Number(document.querySelector('meta[name=konandai-release]')?.content)||0;let busy=false;
 async function poll(){if(busy)return;busy=true;try{const c=new AbortController(),t=setTimeout(()=>c.abort(),2000);let r;try{r=await fetch('/__webtv_release',{cache:'no-store',signal:c.signal});}finally{clearTimeout(t)}if(!r.ok)return;const x=await r.json();if(Number.isSafeInteger(x.version)&&x.version>=0&&x.version!==current){location.replace('/?release='+x.version);}}catch{}finally{busy=false;}}
 setInterval(poll,2000);poll();
})();