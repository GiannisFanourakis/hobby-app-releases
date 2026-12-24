'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const source=fs.readFileSync(__dirname+'/appliance.js','utf8');
const launch=source.slice(source.indexOf('(function launchFullscreen'));
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
  for(const mode of ['standalone','browser','granted','manual']){
   const page=await browser.newPage();
   await page.route('http://localhost/test',r=>r.fulfill({contentType:'text/html',body:'<main id="tv"><button id="watch">TV</button><button id="full">Full</button></main>'}));
   await page.goto('http://localhost/test');
   await page.evaluate(mode=>{
    window.$=id=>document.getElementById(id);
    window.matchMedia=q=>({matches:mode!=='browser'&&q.includes('standalone')});
    window.calls=0;
    const native=tv.requestFullscreen.bind(tv);
    tv.requestFullscreen=()=>{calls++;return mode==='granted'?Promise.resolve():native()};
    navigator.permissions.query=async()=>({state:mode==='granted'?'granted':'prompt'});
   },mode);
   await page.addScriptTag({content:launch});
   if(mode==='manual')await page.click('#full');
   if(mode==='granted')assert.equal(await page.evaluate(()=>calls),1);
   if(mode==='standalone'){
    await page.keyboard.press('ArrowUp');
    await page.waitForFunction(()=>document.fullscreenElement?.id==='tv',null,{timeout:3000});
    await page.evaluate(()=>document.exitFullscreen());
   }
   await page.click('#watch');
   assert.equal(await page.evaluate(()=>calls),['manual','browser'].includes(mode)?0:1);
   await page.close();
   console.log(mode,'passed');
  }
 }finally{await browser.close()}
})();
