'use strict';
// Run with PLAYWRIGHT_MODULE or the local Playwright install. All playback requests
// are blocked in this test so exercises cannot interrupt an installed television.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=process.env.TV_TEST_ROOT||__dirname;
const now=Date.parse('2026-12-27T15:40:00Z');
const prefix='http://localhost/';
const fixture={schema:1,entries:[{title:'テスト番組',start:now-600000,end:now+600000},{title:'次のニュース',start:now+600000,end:now+1200000}]};
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
 try {
  const page=await browser.newPage({timezoneId:'America/New_York',viewport:{width:1366,height:768}});
  const errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
  await page.addInitScript(t=>{
   localStorage.setItem('konandai.web.standby','true');
   localStorage.setItem('konandai.preferences',JSON.stringify({stars:[17,2]}));
   Date.now=()=>t;
  },now);
  await page.route('**/*',r=>{
   const url=new URL(r.request().url()),file=path.join(root,path.basename(url.pathname));
   if(!url.href.startsWith(prefix))return r.abort();
   if(url.pathname==='/nhk-guide.json')return r.fulfill({json:fixture});
   if(fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file});
   return r.abort();
  });
  page.setDefaultTimeout(4500);
  await page.goto(prefix+'index.html');
  await page.waitForFunction(()=>typeof catalog!=='undefined'&&catalog.length===19&&standby);
  await page.evaluate(()=>{tune(2,false);openGuide()});
  await page.waitForFunction(()=>guideState.nhk.length===2);
  const text=sel=>page.locator(sel).first().textContent();
  const press=key=>page.keyboard.press(key);
  const cmd=action=>page.evaluate(a=>runControl(a),action);
  assert.match(await text('#clock'),/ギリシャ.*12\/27.*17:40.*日本.*12\/28.*00:40/);
  assert.equal(await text('#clock'),await text('#guideClock'));
  assert.equal(await page.locator('#channels button').count(),19);
  assert.equal(await page.locator('#channels button').first().getAttribute('data-channel'),'2');
  assert.equal(await page.locator('#guideDates button').count(),7);
  assert.equal(await page.locator('#guideRows article.onNow').count(),1);
  assert.ok(await page.locator('#guideRows .zone0').count()>=3);
  assert.equal(await page.locator('#guideRows .zone0').count(),await page.locator('#guideRows .zone1').count());
  console.log('PASS dual calendar clocks and active guide, 19 stations');
  for(const [width,height] of [[1366,768],[390,844],[768,1024],[1024,768],[844,390],[1920,1080],[320,568]]){
   await page.setViewportSize({width,height});
   await page.evaluate(()=>focusStation());
   if(process.env.GUIDE_SHOTS)await page.screenshot({path:path.join(process.env.GUIDE_SHOTS,'guide-'+width+'.png')});
   const issues=await page.evaluate(()=>{
    const problems=[];
    for(const n of document.querySelectorAll('#guide,#guideRows,.guideEntry,#guideTools,#guide .guideHead,.dualClock,.guideStationRow,.guideTime')){
     if(n.clientWidth+2<n.scrollWidth)problems.push([n.id||n.className,n.clientWidth,n.scrollWidth]);
    }
    const a=$('guideHelp').getBoundingClientRect(),b=$('guideOther').getBoundingClientRect();
    if(a.height&&$('guideHelp').lastElementChild.getBoundingClientRect().right>b.x)problems.push('hints overlap');
    if($('guideRows').clientHeight<90)problems.push('insufficient space');
    return problems;
   });
   assert.deepEqual(issues,[],width+'px '+JSON.stringify(issues.slice(0,3)));
  }
  console.log('PASS television, iPad and phone layouts');
  await page.setViewportSize({width:1280,height:720});
  await cmd('up');assert.equal(await page.evaluate(()=>guideState.number),17);
  await cmd('info');assert.ok(await page.evaluate(()=>listings.scrollTop>0||guideState.date>guideState.today));
  await cmd('back');
  await cmd('down');assert.deepEqual(await page.evaluate(()=>[selected,guideState.number,guide.open]),[2,2,true]);
  await page.locator('#guideDates button').nth(1).click();
  assert.match(await text('#guideDay'),/12\/28/);
  await press(']');assert.match(await text('#guideDay'),/12\/29/);
  await page.click('#guideTonight');assert.ok(await page.evaluate(()=>guideState.today===guideState.date));
  await press('Home');
  await page.click('[data-channel="1"].channel');assert.equal(await text('.onNow h4'),'テスト番組');
  assert.equal(await text('#guideRows article:nth-child(2) h4'),'次のニュース');
  await page.click('[data-channel="3"].channel');
  assert.equal(await page.locator('#guideRows article').count(),0);
  assert.ok(await page.locator('#guideRows .otherShow').count()>0);
  await page.click('[data-channel="18"].channel');await page.locator('#guideDates button').nth(6).click();
  assert.ok(await page.evaluate(()=>guideState.rows.length>400&&guideState.rendered<=64));
  await page.evaluate(()=>listings.scrollTop=listings.scrollHeight);
  await page.waitForFunction(()=>guideState.rendered>32);
  await press('Escape');assert.equal(await page.evaluate(()=>selected===2&&!guide.open),true);
  await press('g');await press('ArrowDown');await press('ArrowRight');await press('ArrowLeft');
  assert.equal(await page.evaluate(()=>guideState.number),17);
  await page.evaluate(()=>{window.playYT=()=>{};window.playHLS=()=>{}});
  await cmd('playPause');assert.deepEqual(await page.evaluate(()=>[selected,guide.open]),[17,false]);
  await cmd('guide');await page.evaluate(()=>runControl('channel',9));
  assert.deepEqual(await page.evaluate(()=>[selected,guide.open]),[9,false]);
  await cmd('guide');await press('ArrowDown');await press('Enter');
  assert.deepEqual(await page.evaluate(()=>[selected,guide.open]),[10,false]);
  await cmd('guide');await cmd('standby');assert.ok(await page.evaluate(()=>standby&&!guide.open));
  console.log('PASS remote, keyboard, touch, live feed, NHK, sports, day selection and standby');
  const results=await page.evaluate(()=>{
   const {civil,athens,day}=tvTime;
   const winter=Date.UTC(2026,11,31,16,30),summer=Date.UTC(2027,5,1,16,30);
   const hours=d=>(athens(d+day)-athens(d))/3600000;
   const c=catalog[16],span=c.programmes.reduce((a,b)=>a+b.seconds*1000,0);
   const wrap=Date.UTC(2026,11,18,4)+span;
   const world=guideProjection(c,wrap-60000,wrap+3600000);
   const matches=world.every(r=>rotate(c,r.start+5).item.id===r.item.id);
   const top=catalog[1],t=Date.now(),a=guideProjection(top,t,t+36000000);
   recordHealth(2,a[1].item.id,150);recordHealth(2,a[1].item.id,100);
   const b=guideProjection(top,t,t+36000000);
   return [civil(winter).time,civil(winter,1).date,civil(winter,1).time,civil(summer).time,civil(summer,1).time,hours(Date.UTC(2027,2,28)),hours(Date.UTC(2027,9,31)),matches,world.length>=2,b[1].item.id===a[2].item.id,b[1].start===b[0].end];
  });
  assert.deepEqual(results,['18:30','1/1','01:30','19:30','01:30',23,25,true,true,true,true]);
  assert.deepEqual(errors,[]);
  console.log('PASS Athens DST, JST New Year rollover, programme health, channel 17 rotation boundary');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
