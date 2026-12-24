'use strict';
// Two independent remote engines using real Chromium WebRTC and deployed signalling.
// Exercise a legacy pairing, adding another remote, both acknowledgements, cancellation,
// independent reconnection, persistence after TV restart and per-remote revocation.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const previous=process.argv.includes('--from-17')?17:10;
const tvDir=path.resolve(__dirname,'../tv'),oldDir=path.join(tvDir,'releases',String(previous));
const origin='https://giannisfanourakis.github.io',base=origin+'/hobby-app-releases/tv/releases/'+previous+'/',phoneUrl='https://appassets.androidplatform.net/rtc.html';
const engine=fs.readFileSync(path.join(__dirname,'rtc-core.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'rtc-remote.js'),'utf8');
const errors=[],wait={timeout:75000};let candidate=false;
async function phone(browser){const ctx=await browser.newContext({locale:'en-US',serviceWorkers:'block'});await ctx.route(phoneUrl,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><script>window.events=[];window.KonandaiNative={event(s){events.push(JSON.parse(s))}};</script><script>'+engine+'</script>'}));const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(phoneUrl);await p.waitForFunction(()=>events.some(e=>e.type==='engine-ready'));return p}
async function tvPage(ctx){const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'index.html');await p.waitForFunction(count=>catalog.length===count,candidate?19:previous===17?17:16);return p}
async function open(p){await p.evaluate(()=>revealControls());await p.locator('#publicPairOpen').click()}
async function pair(p,q,add=false){await open(p);if(add)await p.locator('#publicPairAdd').click();await p.waitForFunction(()=>/^\d{4}$/.test(document.querySelector('#publicPairCode').textContent),{},wait);const pin=await p.locator('#publicPairCode').textContent();await q.evaluate(pin=>remoteStart('join',pin),pin);await q.waitForFunction(()=>events.some(e=>e.type==='match'&&/^\d{4}$/.test(e.verify)),{},wait);const verify=await q.evaluate(()=>events.find(e=>e.type==='match').verify);await p.waitForFunction(v=>document.querySelector('#publicPairCode').textContent===v&&[...document.querySelectorAll('#publicPairDialog button')].some(b=>b.textContent==='Allow remote'&&!b.hidden),verify,wait);assert.equal(await q.evaluate(()=>events.some(e=>e.type==='paired')),false);await p.getByRole('button',{name:'Allow remote',exact:true}).click();await q.waitForFunction(()=>events.some(e=>e.type==='paired')&&events.some(e=>e.type==='state'),{},wait);return q.evaluate(()=>{const e=events.find(e=>e.type==='paired');return {id:e.id,key:e.key}})}
async function count(q,n){await q.waitForFunction(n=>events.filter(e=>e.type==='paired').length>=n,n,wait)}
async function state(q,expected){await q.waitForFunction(x=>{const s=events.filter(e=>e.type==='state').at(-1)?.data;return s&&Object.entries(x).every(([k,v])=>s[k]===v)},expected,wait)}
async function command(q,id,action,channel){await q.evaluate(m=>remoteCommand(m),{id,action,channel})}
(async()=>{let b;try{
 b=await chromium.launch({channel:'msedge',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 const ctx=await b.newContext({locale:'en-US',serviceWorkers:'block'});
 await ctx.addInitScript(()=>{if(localStorage.getItem('konandai.web.standby')===null)localStorage.setItem('konandai.web.standby','true')});
 await ctx.route('https://raw.githubusercontent.com/**',r=>r.abort());
 await ctx.route(base+'**',r=>{const f=path.join(candidate?tvDir:oldDir,new URL(r.request().url()).pathname.split('/').pop());return fs.existsSync(f)?r.fulfill({path:f}):r.abort()});
 await ctx.route(origin+'/hobby-app-releases/tv/latest.json**',r=>r.fulfill({json:{version:previous}}));
 let p=await tvPage(ctx);const q=await phone(b),z=await phone(b);
 const a=await pair(p,q);assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('konandai.rtc.pair.v1')).id),a.id);
 assert.equal(await q.evaluate(()=>events.filter(e=>e.type==='state').at(-1).data.channels.length),16);
 console.log('PASS 16 channels from release '+previous);
 await p.close();candidate=true;p=await tvPage(ctx);await count(q,2);await state(q,{ack:0});assert.equal(await q.evaluate(()=>events.filter(e=>e.type==='state').at(-1).data.channels.length),19);console.log('PASS existing remote reconnects after upgrade without new PIN');
 const c=await pair(p,z,true);assert.notEqual(c.id,a.id);assert.notEqual(c.key,a.key);await p.waitForFunction(()=>document.querySelector('#publicPairOpen').textContent==='2 remotes connected',{},wait);
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('konandai.rtc.pairs.v2')).length),2);
 console.log('PASS second remote paired while original remained connected');
 await p.evaluate(()=>{runControl('channel',19);runControl('up');if(selected!==1)throw Error('wrap up');runControl('down');if(selected!==19)throw Error('wrap down');runControl('channel',3);numberTune('1');numberTune('7');if(selected!==17||document.querySelectorAll('#channels .channel').length!==19)throw Error('guide or keyboard');});await command(q,1,'channel',18);await state(q,{ack:1,channel:18});await state(z,{ack:0,channel:18});
 await command(z,1,'channel',19);await state(z,{ack:1,channel:19});await state(q,{ack:1,channel:19});assert.equal(await p.evaluate(()=>catalog[16].title),'世界と暮らし');
 await command(q,2,'standby');await state(q,{ack:2,standby:true});await state(z,{ack:1,standby:true});
 console.log('PASS CH18/19 guide, wrap, keyboard, dual remote selection and standby');
 await open(p);await p.locator('#publicPairAdd').click();await p.waitForFunction(()=>/^\d{4}$/.test(document.querySelector('#publicPairCode').textContent),{},wait);
 await p.locator('#publicPairDialog .guideHead button').click();await command(z,2,'volumeDown');await state(z,{ack:2});await state(q,{ack:2});
 console.log('PASS cancelling a third pairing leaves both remote connections working');
 await z.evaluate(()=>remoteStop());await p.waitForFunction(()=>document.querySelector('#publicPairOpen').textContent==='Remote connected',{},wait);
 await command(q,3,'volumeUp');await state(q,{ack:3});
 await z.evaluate(key=>remoteStart('resume',key),c.key);await count(z,2);await state(z,{ack:0});await p.waitForFunction(()=>document.querySelector('#publicPairOpen').textContent==='2 remotes connected',{},wait);
 console.log('PASS independent remote disconnect/reconnect');
 await p.close();p=await tvPage(ctx);await count(q,3);await count(z,3);await state(q,{ack:0});await state(z,{ack:0});await p.waitForFunction(()=>document.querySelector('#publicPairOpen').textContent==='2 remotes connected',{},wait);
 await command(q,1,'mute');await state(q,{ack:1});await state(z,{ack:0});
 console.log('PASS TV restart restores both pairings and independent command sequences');
 // Leave both open without commands for multiple heartbeat deadlines.
 await p.waitForTimeout(33000);
 assert.equal(await q.evaluate(()=>events.filter(e=>e.type==='paired').length),3);
 assert.equal(await z.evaluate(()=>events.filter(e=>e.type==='paired').length),3);
 await command(q,2,'volumeUp');await state(q,{ack:2});
 console.log('PASS idle remotes remain responsive without button presses');
 // Simulate a silent outbound failure without closing the browser or data channel.
 await z.evaluate(()=>{const send=RTCDataChannel.prototype.send;let blocked=null;
  RTCDataChannel.prototype.send=function(data){if(!blocked&&JSON.parse(data).type==='alive')blocked=this;if(blocked!==this)return send.call(this,data)}});
 await count(z,4);await state(z,{ack:0});await command(z,1,'volumeDown');await state(z,{ack:1});
 assert.equal(await q.evaluate(()=>events.filter(e=>e.type==='paired').length),3);
 await command(q,3,'volumeUp');await state(q,{ack:3});
 console.log('PASS silent outbound loss repaired without re-pairing or interrupting the other remote');
 await open(p);await p.getByRole('button',{name:'Forget Remote 2',exact:true}).click();await p.waitForFunction(()=>document.querySelector('#publicPairOpen').textContent==='Remote connected',{},wait);
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('konandai.rtc.pairs.v2')).length),1);
 await z.evaluate(()=>remoteStop());await p.locator('#publicPairDialog .guideHead button').click();await command(q,4,'volumeDown');await state(q,{ack:4});
 console.log('PASS removing one remote preserves the other');
 assert.deepEqual(errors,[]);await q.evaluate(()=>remoteStop());await p.close();console.log('PASS all multiple-remote regressions');
 }finally{await b?.close()}})().catch(e=>{console.error(e);process.exitCode=1});
