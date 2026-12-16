'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(require('node:path').join(__dirname,'player.js'),'utf8').split('// Screen wake lock:')[1].split('// End screen wake lock.')[0];
const script='// Screen wake lock:'+src;
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
function harness(supported=true){
 const doc=new EventTarget(),win=new EventTarget();doc.visibilityState='visible';let requests=0,mode='ok',next=null,timers=new Map(),seq=0;const locks=[];
 class Lock extends EventTarget{constructor(){super();this.released=false;}async release(){if(!this.released){this.released=true;this.dispatchEvent(new Event('release'));}}}
 const nav=supported?{wakeLock:{request:async type=>{assert.equal(type,'screen');requests++;if(mode==='reject')throw Error('denied');if(mode==='pending')return new Promise(r=>next=()=>{const l=new Lock();locks.push(l);r(l)});const l=new Lock();locks.push(l);return l;}}}:{};
 vm.runInNewContext(script,{document:doc,window:win,navigator:nav,setTimeout:f=>{timers.set(++seq,f);return seq},clearTimeout:id=>timers.delete(id)});
 return {doc,win,locks,timers,get requests(){return requests},mode:m=>mode=m,resolve:()=>next(),event:(t,n)=>t.dispatchEvent(new Event(n)),tick:()=>{const f=[...timers.values()];timers.clear();f.forEach(x=>x())}};
}
(async()=>{
 const h=harness();await flush();assert.equal(h.requests,1);assert.equal(h.locks[0].released,false);console.log('PASS foreground acquires screen lock independently of playback/standby');
 h.event(h.doc,'pointerdown');await flush();assert.equal(h.requests,1);
 h.doc.visibilityState='hidden';h.event(h.doc,'visibilitychange');await flush();assert.equal(h.locks[0].released,true);assert.equal(h.timers.size,0);
 h.doc.visibilityState='visible';h.event(h.doc,'visibilitychange');await flush();assert.equal(h.requests,2);console.log('PASS hidden releases; foreground reacquires');
 await h.locks[1].release();assert.equal(h.timers.size,1);h.tick();await flush();assert.equal(h.requests,3);console.log('PASS OS revocation retries once');
 h.event(h.win,'pagehide');await flush();assert.equal(h.locks[2].released,true);h.event(h.win,'pageshow');await flush();assert.equal(h.requests,4);console.log('PASS page lifecycle');
 await h.locks[3].release();h.mode('reject');h.tick();await flush();assert.equal(h.timers.size,1);h.mode('ok');h.tick();await flush();assert.equal(h.locks.at(-1).released,false);console.log('PASS denial retries without breaking app');
 await h.locks.at(-1).release();h.mode('pending');h.tick();h.doc.visibilityState='hidden';h.event(h.doc,'visibilitychange');h.resolve();await flush();assert.equal(h.locks.at(-1).released,true);assert.equal(h.timers.size,0);console.log('PASS late lock is released after backgrounding');
 const u=harness(false);await flush();assert.equal(u.requests,0);console.log('PASS unsupported browser no-op');
})().catch(e=>{console.error(e);process.exitCode=1;});
