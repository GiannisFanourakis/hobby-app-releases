'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');const root=__dirname,cat=JSON.parse(fs.readFileSync(path.join(root,'channels.json'),'utf8'));
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),p=path.resolve(root,u.pathname==='/'?'index.html':'.'+u.pathname);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'})[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);});
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;b=await chromium.launch({channel:'msedge',headless:true,args:['--autoplay-policy=no-user-gesture-required']});const nums=[18,19,17,2,8,10,14,15,16],reports=[];let cursor=0;
await Promise.all(Array.from({length:3},async()=>{while(cursor<nums.length){const n=nums[cursor++];const page=await b.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));const report={channel:n,pass:false};try{
 await page.addInitScript(()=>{localStorage.setItem('konandai.web.standby','true');localStorage.setItem('konandai.web.muted','true');});
 await page.route('https://raw.githubusercontent.com/GiannisFanourakis/hobby-app-releases/main/tv/channels.json',r=>r.fulfill({json:cat}));
 await page.goto(origin);await page.waitForFunction(()=>catalog.length===19&&standby);
 if(n===16){await page.evaluate(()=>{tune(16,true);error(run,'Test: live broadcast ended');});await page.waitForFunction(()=>fallbackActive&&ytRequest&&slot&&yt?.getPlayerState?.()===1&&yt.getVideoData()?.video_id===slot.item.id&&yt.getCurrentTime()>.5,{},{timeout:35000});assert.equal(await page.evaluate(()=>document.getElementById('mode').textContent),'録画');report.fallbackStarted=true;}
 else if(n>=18){
  await page.keyboard.press('1');await page.keyboard.press(String(n-10));
  await page.waitForFunction(n=>selected===n&&playing&&yt?.getCurrentTime?.()>0,n,{timeout:35000});
  assert.equal(await page.evaluate(()=>state().title),n===18?'大相撲':'プロ野球');
  assert.equal(await page.locator('#channels .channel').count(),19);
 }else await page.evaluate(n=>tune(n,true),n);
 // Tune to the final entry, still using the real YouTube player and production callbacks.
 const expected=await page.evaluate(n=>{const c=state(),list=playableList(c);if(!list.length)throw Error('missing catalogue');const last=list.at(-1),first=list[0];const id=++run;dispose(true);slot={item:last,offset:0,next:first};renderTitle();playYT(c,id);return {first:first.id,last:last.id,run:id}},n);
 await page.waitForFunction(x=>yt?.getPlayerState?.()===1&&yt.getVideoData()?.video_id===x.last&&yt.getCurrentTime()>0,expected,{timeout:35000});
 await page.evaluate(()=>{yt.seekTo(Math.max(0,yt.getDuration()-2),true);yt.playVideo();});
 await page.waitForFunction(x=>run>x.run&&slot?.item.id===x.first&&yt?.getVideoData?.()?.video_id===x.first&&yt.getPlayerState()===1&&yt.getCurrentTime()>.5,expected,{timeout:40000});
 assert.deepEqual(errors,[]);report.pass=true;report.first=expected.first;report.last=expected.last;report.mode=await page.evaluate(()=>document.getElementById('mode').textContent);
 }catch(e){report.error=String(e).slice(0,250);try{report.status=await page.evaluate(()=>({selected,run,slot:slot?.item?.id,playing,fallbackActive,status:document.body.dataset.playback,video:yt?.getVideoData?.()?.video_id,position:yt?.getCurrentTime?.(),state:yt?.getPlayerState?.()}));}catch{}}finally{await page.close();reports.push(report);console.log(JSON.stringify(report));}
 }}));console.log('PASS',reports.filter(r=>r.pass).length,'/9 actual embedded end-of-rotation transitions');if(reports.some(r=>!r.pass))process.exitCode=1;
 }finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
