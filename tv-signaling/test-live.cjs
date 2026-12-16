// Real deployed rendezvous and real WebRTC data channel; no mocked transport.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE);
const root=process.argv[2],signalDir=process.argv[3],tvOrigin='https://giannisfanourakis.github.io',tvUrl=tvOrigin+'/hobby-app-releases/tv/releases/8/index.html',phoneUrl='https://appassets.androidplatform.net/rtc.html';
const engine=fs.readFileSync(path.join(signalDir,'rtc-core.js'),'utf8')+'\n'+fs.readFileSync(path.join(signalDir,'rtc-remote.js'),'utf8');
(async()=>{
 const health=await(await fetch('https://konandai-tv-signal-2026.gian-fanourakis.workers.dev/health')).json();assert.deepEqual(health,{service:'konandai-signal',version:1,relay:false});
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 let second=browser;try{
 const tv=await browser.newContext({locale:'en-US',serviceWorkers:'block'}),remote=await second.newContext({locale:'en-US',serviceWorkers:'block'});
 await tv.route(tvOrigin+'/hobby-app-releases/tv/releases/8/**',async r=>{const f=path.join(root,new URL(r.request().url()).pathname.split('/').pop());return fs.existsSync(f)?r.fulfill({path:f}):r.abort()});
 await remote.route(phoneUrl,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><script>window.events=[];window.KonandaiNative={event(s){events.push(JSON.parse(s))}};</script><script>'+engine+'</script>'}));
 const p=await tv.newPage(),q=await remote.newPage();let tvSockets=0,phoneSockets=0,tvClosed=0,phoneClosed=0;
 p.on('websocket',s=>{if(s.url().includes('konandai-tv-signal')){tvSockets++;s.on('close',()=>tvClosed++)}});q.on('websocket',s=>{if(s.url().includes('konandai-tv-signal')){phoneSockets++;s.on('close',()=>phoneClosed++)}});
 await Promise.all([p.goto(tvUrl),q.goto(phoneUrl)]);await p.waitForFunction(()=>typeof catalog!=='undefined'&&catalog.length===16);await q.waitForFunction(()=>events.some(e=>e.type==='engine-ready'));
 await p.evaluate(()=>revealControls());await p.locator('#publicPairOpen').click();await p.waitForFunction(()=>/^\d{4}$/.test(document.querySelector('#publicPairCode').textContent),{},{timeout:20000});const code=await p.locator('#publicPairCode').textContent();console.log('PASS real signalling server created expiring PIN');
 await q.evaluate(code=>remoteStart('join',code),code);await q.waitForFunction(()=>events.some(e=>e.type==='match'&&/^\d{4}$/.test(e.verify)),{},{timeout:20000});const verify=await q.evaluate(()=>events.find(e=>e.type==='match').verify);
 await p.waitForFunction(v=>document.querySelector('#publicPairCode').textContent===v&&[...document.querySelectorAll('#publicPairDialog button')].some(b=>b.textContent==='Allow remote'&&!b.hidden),verify);
 assert.equal(await q.evaluate(()=>events.some(e=>e.type==='paired')),false);console.log('PASS approval required before first connection; both screens show matching verification code');
 await p.getByRole('button',{name:'Allow remote',exact:true}).click();
 await q.waitForFunction(()=>events.some(e=>e.type==='paired')&&events.some(e=>e.type==='state'),{},{timeout:50000});
 const pair=await q.evaluate(()=>events.find(e=>e.type==='paired'));assert.match(pair.key,/^[a-f0-9]{64}$/);assert.match(pair.id,/^[a-f0-9]{32}$/);
 await p.waitForFunction(()=>document.querySelector('#publicPairOpen').textContent==='Remote connected'&&!document.querySelector('#publicPairDialog').open);
 for(let i=0;i<20&&(tvClosed!==tvSockets||phoneClosed!==phoneSockets);i++)await p.waitForTimeout(500);assert.equal(tvClosed,tvSockets,"TV signalling closed");assert.equal(phoneClosed,phoneSockets,"Phone signalling closed");console.log('PASS real encrypted WebRTC channel; signalling sockets closed after connection');
 await q.evaluate(()=>remoteCommand({id:1,action:'channel',channel:4}));await p.waitForFunction(()=>selected===4);await q.waitForFunction(()=>events.some(e=>e.type==='state'&&e.data.ack===1&&e.data.channel===4));
 await q.evaluate(()=>remoteCommand({id:2,action:'standby'}));await q.waitForFunction(()=>events.some(e=>e.type==='state'&&e.data.ack===2&&e.data.standby));
 await q.evaluate(()=>remoteCommand({id:3,action:'wake'}));await q.waitForFunction(()=>events.some(e=>e.type==='state'&&e.data.ack===3&&!e.data.standby));console.log('PASS real channel switch, standby/wake and acknowledged state over direct data channel');
 await q.evaluate(()=>remoteStop());await q.close();const z=await remote.newPage();await z.goto(phoneUrl);await z.waitForFunction(()=>events.some(e=>e.type==='engine-ready'));await z.evaluate(k=>remoteStart('resume',k),pair.key);
 await z.waitForFunction(()=>events.some(e=>e.type==='paired')&&events.some(e=>e.type==='state'),{},{timeout:65000});assert.equal(await z.evaluate(()=>events.find(e=>e.type==='paired').id),pair.id);
 await z.evaluate(()=>remoteCommand({id:1,action:'channel',channel:8}));await p.waitForFunction(()=>selected===8);await z.waitForFunction(()=>events.some(e=>e.type==='state'&&e.data.ack===1&&e.data.channel===8));console.log('PASS remote reopen, saved pairing and new command sequence');
 await p.close();const p2=await tv.newPage();await p2.goto(tvUrl);await p2.waitForFunction(()=>document.querySelector('#publicPairOpen')?.textContent==='Remote connected',{},{timeout:65000});await z.waitForFunction(()=>events.filter(e=>e.type==='paired').length>=2,{},{timeout:65000});assert.equal(await z.evaluate(()=>events.filter(e=>e.type==='paired').at(-1).id),pair.id);console.log('PASS PWA window reopen restores same paired remote');
 await z.evaluate(()=>remoteStop());await p2.close();await z.close();
 }finally{if(second!==browser)await second.close();await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
