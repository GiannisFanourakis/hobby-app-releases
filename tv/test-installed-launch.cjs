'use strict';
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const latest=require('./latest.json').version;
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1);
 if(name==='setup')return res.writeHead(200,{'Content-Type':'text/html'}).end('<title>Setup</title>');
 const file=path.resolve(__dirname,name);
 if(!file.startsWith(__dirname+path.sep)||!fs.existsSync(file))return res.writeHead(404).end();
 res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.html')?'text/html':'application/octet-stream');
 fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let b;
 try{
  b=await chromium.launch({channel:'msedge'});
  const p=await b.newPage();
  const base='http://127.0.0.1:'+server.address().port+'/';
  await p.goto(base+'setup');
  await p.evaluate(async()=>{
   localStorage.setItem('konandai.web.standby','true');
   await navigator.serviceWorker.register('/sw.js');
   await navigator.serviceWorker.ready;
   await caches.open('konandai-webtv-shell-v1-999');
  });
  await p.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  await p.context().setOffline(true);
  await p.goto(base+'releases/17/index.html');
  assert.equal(p.url(),base+'releases/'+latest+'/index.html');
  await p.waitForFunction(()=>typeof catalog!=='undefined'&&catalog.length===19);
  assert.deepEqual(await p.evaluate(()=>catalog.slice(-2).map(c=>c.title)),['大相撲','プロ野球']);
  console.log('PASS older installed URL opens latest verified release offline, ignores partial cache, 19 channels');
 }finally{await b?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
