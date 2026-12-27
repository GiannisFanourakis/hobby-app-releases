'use strict';
let osdTimer,controlsTimer,noticeTimer,edgeStart=null;
const panel=$('controls'),guide=$('guide'),toggle=$('menuToggle');
function showOsd(){if(!state()||standby)return;clearTimeout(osdTimer);$('osd').classList.add('visible');osdTimer=setTimeout(()=>$('osd').classList.remove('visible'),3500);}
function hideControls(){clearTimeout(controlsTimer);panel.hidden=true;toggle.setAttribute('aria-expanded','false');}
function revealControls(){panel.hidden=false;toggle.setAttribute('aria-expanded','true');showOsd();clearTimeout(controlsTimer);controlsTimer=setTimeout(hideControls,6500);}

const limitControl=$('limit');
for(let n=30;n<=100;n+=10)limitControl.add(new Option(n+'%',n));
limitControl.value=preferences.limit;
limitControl.onchange=()=>{
 preferences.limit=Number(limitControl.value);
 volume=Math.min(volume,preferences.limit);
 savePreferences();persist();applyAudio();hideVolume();
};
$('cc').checked=preferences.cc;
$('cc').onchange=()=>{preferences.cc=$('cc').checked;savePreferences()};
function starLabel(){
 $('star').textContent=(preferences.stars.includes(selected)?'\u2605 ':'\u2606 ')+selected+' '+(state()?.title||'')+'  \u304a\u6c17\u306b\u5165\u308a';
 $('star').setAttribute('aria-pressed',String(preferences.stars.includes(selected)));
}
$('star').onclick=()=>{
 preferences.stars=preferences.stars.includes(selected)?preferences.stars.filter(n=>n!==selected):[...preferences.stars,selected];
 savePreferences();starLabel();
};
// Display names only. Preserve catalogue titles and IDs for scheduling and playback.
const guideSeriesNames = {
  'abarenbo shogun': '暴れん坊将軍',
  'magistrate ooka eichizen': '大岡越前',
  "the magistrate's justice": '世直し奉行',
  'masked blade': '長七郎江戸日記',
  'shin zatoichi': '新・座頭市',
  'the tales of zatoichi': '座頭市物語',
  'nemuri kyoshiro': '眠狂四郎',
  "shogun iemitsu's secret journey": '将軍家光忍び旅',
  'the bored samurai': '旗本退屈男',
  'fateful mountain pass': '運命峠',
  'zenigata heiji': '銭形平次',
  'blades of the yagyu': '柳生新陰流',
  'the 7 sword fights': '主水之助七番勝負',
  'the veteran trio': '痛快！三匹のご隠居',
  'the life of bangaku': '盤嶽の一生',
  "kanbei's wandering adventures": 'いただき勘兵衛旅を行く',
  'samurai courier': 'さむらい飛脚',
  'hayato is coming': '隼人が来る',
  'wandering wolf': 'さすらいの狼',
  'beast slayer': '破れ新九郎',
  'undercover geisha': '夜桜お染',
  "the silent samurai – kiichi hogan's revenge": '唖侍 鬼一法眼',
  'unified shadows': '影同心',
  'hachobori seven': '八丁堀の七人',
  'the priest of darkness: kochiyama soshun': '痛快！河内山宗俊',
  'the priest of darkness - kochiyama soshun': '痛快！河内山宗俊',
  'please hire me!': '夫婦旅日記 さらば浪人',
  'the 18 shadows': '将軍の隠密！影十八',
  "bloody account of the shogun's guard": '新選組血風録',
  "a samurai's sorrow": '乾いて候',
  'shadow warrior: shogun tokugawa ieyasu': '影武者 徳川家康',
  'samurai detective onihei': '鬼平犯科帳',
  'onihei gaiden': '鬼平外伝',
  'zankuro': '御家人斬九郎',
  'yagyu abaretabi': '柳生あばれ旅',
  'henshin ninja arashi': '変身忍者 嵐',
  "shogun's samurai": '柳生一族の陰謀',
  'surounin daikichi hanayama': '素浪人 花山大吉',
  'youjutsu bugeicho': '妖術武芸帳',
  'the shadow warriors': '服部半蔵 影の軍団',
  'ninja akakage: red shadow': '仮面の忍者 赤影',
  'red swallow: oyuki': '紅つばめお雪',
  'the lethal three !': '三匹が斬る！',
  'tattooed kin-san vs miss ninja thief': '遠山の金さんVS女ねずみ',
  'tattooed kin-san and miss ninja thief': '遠山の金さんVS女ねずみ',
};

const guideSpecialNames = {
  'samurai of hachiman': '八幡鳩九郎',
  'deadly swords in search of hidden gold': '無明剣走る',
  'the silent sword: loyalty and honor': '忠臣蔵　音無しの剣',
  'underground clan destroyer': '闇の傀儡師',
  'furin kazan': '風林火山',
  'kurama tengu': '鞍馬天狗',
  'samurai cat the movie': '劇場版 猫侍',
  'ninja cat the movie': '劇場版 猫忍',
  'the bored samurai': '旗本退屈男',
  '13 assassins': '十三人の刺客',
  'seventeen ninja': '十七人の忍者',
  'a duel tale (hatashiai)': '果し合い',
  'kumokiri nizaemon: the great bandit': '雲霧仁左衛門',
  'tange sazen: the million ryo pot': '丹下左膳 百万両の壺',
  'nohime: the samurai bride': '濃姫',
  'nohime 2: the samurai bride': '濃姫 II',
  "a samurai's sorrow": '乾いて候',
  'the crimson ronin (aka hige)': '赤ひげ',
  'shadow hunters (kage gari)': '影狩り',
  'the notorious bored samurai': '旗本退屈男',
  "sabu and ichi's detective stories": '佐武と市捕物控',
  'shimizu no jirocho: yakuza entrepreneur': '清水次郎長',
};

function guideTitleFor(item) {
  const title = String(item?.title || '').trim();
  if (!title) return '';
  const clean = title.replace(/^(?:【ENGLISH SUB】|Full movie\s*\|)\s*/i, '')
    .replace(/\s*(?:\[公式\]|【(?:KYORAKU PRESENTS／)?公式】)(?:\s*[※📢].*)?$/u, '')
    .replace(/\s*\|\s*\d{4}\s*•[^|]*(?:Subtitles|MULTI-SUB)$/i, '')
    .replace(/\s*\|\s*(?:(?:FREE )?Full Movie|SAMURAI VS NINJA|24[/-]7 SAMURAI-SHINOBI|EN(?:G|GLISH)? SUB(?:TITLE[DS]?)?|MULTI-SUB|(?:samurai )?action (?:movie|drama))\b.*$/i, '')
    .replace(/\s*[[(](?:EN(?:G|GLISH)? SUB|MULTI-SUB|Full Movie)[\])]$/i, '')
    .replace(/第0+(\d+)話/g, '第$1話').replace(/\s{2,}/g, ' ').trim() || title;

  // Normalize only the matching key. Keep unfamiliar names and Japanese typography intact.
  const key = clean.normalize('NFKC').toLowerCase().replace(/’/g, "'")
    .replace(/^the yoshimune ch?ronicle:\s*/, '')
    .replace(/^epic samurai drama: /, '').replace(/ \(series(?:,1984)?\)/, '')
    .replace(/\s*\(\s*episode/, ' episode')
    .replace(/ \| the first two episodes$/, ' ep1-2')
    .replace(/\s*\(starring shinichi sonny chiba\)/, '')
    .replace(/^ninja akakage:red/, 'ninja akakage: red')
    .replace(/: samurai action with a playboy twist/, '')
    .replace(/\s*\|\s*/g, ' ');
  const firTrees = title.match(/^The Fir Trees Remains?\s*\|\s*(\d{4})\b/i);
  if (firTrees) return '樅ノ木は残った（' + firTrees[1] + '年）';
  if (Object.hasOwn(guideSpecialNames, key)) return guideSpecialNames[key];
  const sequel = key.match(/^(.+) (i{1,3}|iv|vi{0,3}|ix)$/);
  if (sequel && Object.hasOwn(guideSpecialNames, sequel[1])) return guideSpecialNames[sequel[1]] + ' ' + sequel[2].toUpperCase();
  const musashi = key.match(/^miyamoto musashi \(1990\) - vol\.(\d+): .*\(pt\.(\d+)\)$/);
  if (musashi) return '宮本武蔵 第' + musashi[1] + '部（' + musashi[2] + '）';
  const part = key.match(/^(kutsukake tokijiro\(hasegawa shin series\)|the kiheitai:) part ([12])$/);
  if (part) return (part[1].startsWith('kutsu') ? '沓掛時次郎' : '奇兵隊') + (part[2] === '1' ? ' 前編' : ' 後編');

  const episode = key.match(/^(.+?)\s+\(?(?:full )?(?:episode|ep?|#|ch\.|第)\s*(\d+)(?:[-–](\d+))?話?\)?(?:\s*•.*)?$/);
  const numbered = key.match(/^(.+?) s(\d+):e(\d+)(?:\s*•.*)?$/);
  if (!episode && !numbered) return clean;
  const stem = numbered ? numbered[1] : episode[1].replace(/\s*\(\d{4}\)/, '');
  const [, name, roman, season] = stem.match(/^(.+?)(?:\s*(iii|ii))?(?: (?:season )?(\d))?$/s);
  if (!Object.hasOwn(guideSeriesNames, name)) return clean;
  const series = numbered?.[2] || season || (roman && roman.length);
  const suffix = series > 1 ? ' 第' + series + 'シリーズ' : '';
  const range = episode?.[3] ? '–' + episode[3] : '';
  return guideSeriesNames[name] + suffix + ' 第' + (numbered?.[3] || episode[2]) + range + '話';
}

// Forecast a continuous viewing session. The guide reads the same order as
// the player without tuning another channel or changing its active playlist.
function guideProjection(c, now, until) {
 const watching=c.number===selected&&slot;
 if(!watching&&c.kind!=='recorded')return [];
 let list=watching&&c.activeOrder || (c.kind==='recorded'?scheduled(c,now):playableList(c));
 if(!list.length)return [];
 const planned=c.kind==='recorded'?rotate(c,now):null;
 const active=watching||healthySlot(list,planned);
 if(!active)return [];
 let i=list.findIndex(p=>p.id===active.item.id);
 let offset=c.number===19?0:active.offset;
 if(watching){
  try{
   const position=yt?.getCurrentTime?.();
   if(Number.isFinite(position)&&position>=0&&(playing||explicitPause)&&yt?.getVideoData?.().video_id===active.item.id)offset=position;
   else if(planned?.item.id===active.item.id&&c.number!==19&&!explicitPause)offset=planned.offset;
  }catch{}
 }
 const maxOffset=active.item.seconds-1;
 let cursor=now-Math.round(Math.min(Math.max(0,offset||0),maxOffset)*1000);
 // Snapshot error history only once even for a week of short sumo clips.
 const errors=new Map();
 try{
  for(const e of JSON.parse(localStorage.getItem('konandai.web.health')||'[]')){
   if(!e||![100,101,150].includes(e.code)||!(e.at>now-86400000))continue;
   const pair=errors.get(e.videoId)||[];
   pair.push(e.at+86400000);errors.set(e.videoId,pair);
  }
 }catch{}
 const rows=[];
 let item=active.item,skipped=0;
 while(cursor<until && rows.length<16000){
  const end=cursor+item.seconds*1000;
  if(rows.length&&skipped<list.length-1&&errors.get(item.id)?.filter(t=>t>cursor).length>=2){
   skipped++;
  }else{
   if(!(end>cursor))break;
   rows.push({item,start:cursor,end});
   cursor=end;skipped=0;
  }
  if(++i>=list.length){
   if(c.number===17)list=scheduled(c,cursor);
   i=0;
  }
  item=list[i];
 }
 return rows;
}

// The public service carries data only. Local hosts can use GitHub's raw mirror.
// A missing or stale feed never delays tuning or invents a live programme.
async function loadNhkGuide(){
 const g=guideState, now=Date.now();
 if(g.loading||now<g.fetched)return;
 g.loading=true;g.fetched=now+300000;
 const root='/hobby-app-releases/tv/';
 const file='nhk-guide.json?hour='+Math.floor(now/3600000);
 const sources=[location.hostname==='giannisfanourakis.github.io'?root+file:file,remoteCatalog.replace('channels.json',file)];
 for(const src of sources){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),5000);
  try{
   const r=await fetch(src,{signal:ctrl.signal,credentials:'omit',cache:'no-cache'});
   if(!r.ok)continue;
   const data=await r.json(),rows=data?.entries;
   if(data?.schema!==1||!Array.isArray(rows)||!rows.length||rows.length>3000)continue;
   if(!rows.every(({start,end,title},i)=>Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&end>start&&
    end-start<=86400000&&typeof title==='string'&&title.trim()&&title.length<=500&&(!i||rows[i-1].end<=start)))continue;
   if(rows.at(-1).end<=now)continue;
   g.nhk=rows.map(({start,end,title})=>({start,end,item:{title}}));
   g.fetched=now+1800000;
   break;
  }catch{}finally{clearTimeout(timer)}
 }
 g.loading=false;
 if(guide.open&&g.nhk.length){
  guideChannelList(Date.now());
  if(g.number===1)showSchedule(Date.now(),true);
 }
}

const listings=$('guideRows');
const guideState={number:1, date:0, rows:[], rendered:0, lastMinute:-1, nextUpdate:0, nhk:[], fetched:0};
const guideTopics={food:'食',craft:'匠の技',world:'世界',greece:'ギリシャ',rail:'鉄道',travel:'旅',garden:'庭',nature:'自然',music:'音楽',history:'歴史'};
function guideElement(tag,cls,txt){
 const el=document.createElement(tag);el.className=cls;
 if(txt!=null)el.textContent=txt;
 return el;
}
function stationName(c){return c.title.replace(/（録画）$/,'')}
function guideChannel(){return catalog.find(c=>c.number===guideState.number)}
function guideButton(){return $('channels').querySelector('[data-channel="'+guideState.number+'"]')}
function guideItems(c,now,end){
 if(c.number===1)return guideState.nhk.filter(row=>row.end>now&&row.start<end);
 return guideProjection(c,now,end);
}
function guideTimeLabel(at,stamp,zone){
 const d=tvTime.civil(at,zone);
 return (d.stamp===stamp?'':d.date+' ')+d.time;
}
function guideRange(row,zone){
 const a=tvTime.civil(row.start,zone),b=tvTime.civil(row.end,zone);
 return a.date+' '+a.time+' – '+(b.stamp===a.stamp?'':b.date+' ')+b.time;
}
function guideDateButtons(today){
 const bar=$('guideDates');
 if(+bar.dataset.base!==today){
  bar.dataset.base=today;
  const buttons=[];
  for(let n=0;n<7;n++){
   const stamp=today+n*tvTime.day;
   const d=tvTime.civil(tvTime.athens(stamp));
   const b=guideElement('button','dateButton',n===0?'今日':n===1?'明日':d.date+'('+d.weekday+')');
   b.dataset.stamp=stamp;
   b.setAttribute('aria-label','ギリシャ '+d.date+' '+d.weekday+'曜日');
   b.onclick=()=>setGuideDate(stamp);
   buttons.push(b);
  }
  bar.replaceChildren(...buttons);
 }
 for(const b of bar.children)b.setAttribute('aria-pressed',String(+b.dataset.stamp===guideState.date));
 const d=tvTime.civil(tvTime.athens(guideState.date));
 $('guideDay').textContent=d.date+'('+d.weekday+')';
}
function guideChannelList(now){
 const container=$('channels');
 const ordered=[...container.children].sort((a,b)=>Number(preferences.stars.includes(+b.dataset.channel))-Number(preferences.stars.includes(+a.dataset.channel))||a.dataset.channel-b.dataset.channel);
 if(ordered.some((b,i)=>container.children[i]!==b))container.replaceChildren(...ordered);
 for(const b of ordered){
  const c=catalog.find(c=>c.number===+b.dataset.channel);
  if(!c)continue;
  const fav=preferences.stars.includes(c.number);
  const items=guideItems(c,now,now+1000*60*60*12);
  const current=items[0]?.start<=now?items[0]:null;
  const next=items[current?1:0];
  const title=stationName(c), text=current?guideTitleFor(current.item):c.programmeTitle||'ライブ放送';
  const after=next&&(!current||next.item!==current.item)?'次 '+guideTimeLabel(next.start,tvTime.civil(now).stamp,0)+'　'+guideTitleFor(next.item):'';
  b.setAttribute('aria-pressed',String(c.number===guideState.number));
  b.tabIndex=c.number===guideState.number?0:-1;
  b.setAttribute('aria-label',c.number+' '+title+'　'+text+' '+after);
  const line=b.querySelector('span');
  if(line.dataset.view===b.getAttribute('aria-label') && b.dataset.fav===String(fav))continue;
  line.dataset.view=b.getAttribute('aria-label');b.dataset.fav=fav;
  b.querySelector('strong').textContent=(fav?'★':'')+String(c.number).padStart(2,'0');
  const upcoming=guideElement('small','upNext',after);
  upcoming.hidden=!after;
  line.replaceChildren(title,guideElement('small','airing',text),upcoming);
 }
}
function makeProgramme(row){
 const box=guideElement('article','guideEntry');
 const live=row.start<=guideState.now&&row.end>guideState.now;
 if(live)box.classList.add('onNow');
 box.dataset.start=row.start;
 const times=guideElement('div','guideTime');
 for(const [zone,label] of ['ギリシャ','日本'].entries()){
  const line=guideElement('div','zone'+zone);
  line.append(guideElement('span','zoneLabel',label),guideElement('span','range',guideRange(row,zone)));
  times.append(line);
 }
 const info=guideElement('div','programmeInfo');
 const tags=guideElement('div','programmeTags');
 if(live)tags.append(guideElement('b','nowTag',explicitPause&&guideState.number===selected?'一時停止中':'放送中'));
 else if(row===guideState.rows[1]&&guideState.rows[0].start<=guideState.now)tags.append(guideElement('b','nextTag','次の番組'));
 const item=row.item;
 const category=guideTopics[item.topic]||(/Jidaigeki Special/i.test(item.title)?'時代劇スペシャル':'');
 if(category)tags.append(guideElement('span','topic',category));
 const mins=Math.max(1,Math.round((row.end-row.start)/60000));
 tags.append(guideElement('span','length',mins+'分'+(live?'　残り約'+Math.ceil((row.end-guideState.now)/60000)+'分':'')));
 const title=guideElement('h4','',guideTitleFor(item));
 title.title=item.title;
 info.append(tags,title);
 if(live){
  const progress=guideElement('progress','progress');
  progress.max=row.end-row.start;progress.value=guideState.now-row.start;
  progress.setAttribute('aria-label','番組の進み具合');info.append(progress);
 }
 box.append(times,info);
 return box;
}
function appendProgrammes(){
 const g=guideState, block=document.createDocumentFragment();
 const count=Math.min(g.rows.length,g.rendered+32);
 while(g.rendered<count)block.append(makeProgramme(g.rows[g.rendered++]));
 listings.append(block);
}
function syncGuidePaging(){
 const g=guideState;
 $('guideEarlier').disabled=listings.scrollTop<2&&g.date<=g.today;
 $('guideLater').disabled=g.rendered>=g.rows.length&&listings.scrollTop+listings.clientHeight>=listings.scrollHeight-2&&g.date>=g.today+6*tvTime.day;
}
listings.addEventListener('scroll',()=>{
 if(guideState.rendered<guideState.rows.length&&listings.scrollTop+listings.clientHeight*2>=listings.scrollHeight)appendProgrammes();
 syncGuidePaging();
},{passive:true});
function showLiveGuide(c,now){
 const banner=guideElement('div','liveGuide');
 const today=guideState.date===guideState.today;
 if(today){
  banner.append(guideElement('strong','liveTag','ライブ'),guideElement('h4','',c.programmeTitle||c.title));
 }
 banner.append(guideElement('p','',c.number===1?'この時間の番組情報はありません。':'ライブ配信のため、この先の番組は未定です。'));
 if(c.number===1){
  const a=guideElement('a','','NHKの公式番組表を見る ↗');
  a.href='https://nhkworldpremium.com/ja/schedules';a.target='_blank';a.rel='noopener noreferrer';banner.append(a);
 }
 listings.append(banner);
 // Give viewers on a continuous live feed a useful way into the timed listings.
 listings.append(guideElement('h4','otherHead','ほかのチャンネルの放送予定'));
 const start=Math.max(now,tvTime.athens(guideState.date));
 const upcoming=[];
 for(const station of catalog.filter(x=>x.kind==='recorded')){
  const row=guideItems(station,now,tvTime.athens(guideState.date+tvTime.day)).find(r=>r.start>=start);
  if(row)upcoming.push({...row,station});
 }
 for(const row of upcoming.sort((a,b)=>a.start-b.start)){
  const b=guideElement('button','otherShow');
  b.append(guideElement('span','otherStation',row.station.number+'　'+stationName(row.station)+'　›'),
   guideElement('span','otherTime','ギリシャ '+tvTime.civil(row.start).time+'　日本 '+guideTimeLabel(row.start,guideState.date,1)),
   guideElement('span','otherName',guideTitleFor(row.item)));
  b.onclick=()=>browseStation(row.station.number);listings.append(b);
 }
}
function showSchedule(now,keep=false){
 const g=guideState,c=guideChannel();if(!c)return;
 const oldTop=keep?listings.scrollTop:0;
 const oldRow=oldTop>5&&g.rows.length?[...listings.children].find(r=>r.offsetTop+r.offsetHeight>oldTop):null;
 const shift=oldRow?oldTop-oldRow.offsetTop:0;
 const start=tvTime.athens(g.date),end=tvTime.athens(g.date+tvTime.day);
 g.now=now;
 g.rows=guideItems(c,now,end).filter(r=>r.end>start);
 g.rendered=0;
 guideDateButtons(g.today);
 $('guideStation').textContent=String(c.number).padStart(2,'0')+'　'+stationName(c);
 $('tuneGuide').textContent=c.number===selected?'テレビに戻る':'この局を見る';
 $('guideTonight').disabled=now>=tvTime.athens(g.today,18)&&g.date===g.today&&listings.scrollTop===0;
 $('guideNote').textContent=c.number===1?'NHKワールド・プレミアム　放送予定は変更されることがあります。':
 c.kind==='recorded'?'録画の放送時刻は目安です。一時停止や配信状況により前後します。':
 g.rows.length?'ライブの代わりに録画を再生中です。復旧時に切り替わります。':'';
 listings.replaceChildren();
 if(g.rows.length){
  let anchor=0;
  if(oldRow?.dataset.start)anchor=Math.max(0,g.rows.findIndex(r=>r.start>=+oldRow.dataset.start-2000));
  do{appendProgrammes()}while(g.rendered<=anchor);
  listings.scrollTop=oldRow?listings.children[anchor].offsetTop+shift:oldTop;
 }else{
  showLiveGuide(c,now);listings.scrollTop=oldTop;
 }
 syncGuidePaging();
}
function fillGuide(keep=true){
 const now=Date.now(),g=guideState;
 g.today=tvTime.civil(now).stamp;
 if(!guideChannel())g.number=selected;
 if(g.date<g.today||g.date>g.today+6*tvTime.day){g.date=g.today;keep=false}
 g.lastMinute=Math.floor(now/60000);
 clock();guideChannelList(now);showSchedule(now,keep);
}
function focusStation(){
 const b=guideButton();if(!b)return;
 b.focus({preventScroll:true});b.scrollIntoView({block:'nearest',inline:'nearest'});
}
function browseStation(number){
 if(!catalog.some(c=>c.number===number))return;
 guideState.number=number;
 for(const b of $('channels').children){
  const on=+b.dataset.channel===number;
  b.tabIndex=on?0:-1;b.setAttribute('aria-pressed',String(on));
 }
 showSchedule(Date.now());focusStation();
}
function moveStation(direction){
 const items=[...$('channels').children],i=items.indexOf(guideButton());
 if(items.length)browseStation(+items[(i+direction+items.length)%items.length].dataset.channel);
}
function setGuideDate(stamp){
 const g=guideState;
 g.date=Math.max(g.today,Math.min(g.today+6*tvTime.day,stamp));
 showSchedule(Date.now());
 $('guideDates').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function guidePage(direction){
 const g=guideState,box=listings,top=box.scrollTop;
 if(direction>0&&g.rendered<g.rows.length&&top+box.clientHeight*2>=box.scrollHeight)appendProgrammes();
 if(direction>0?top+box.clientHeight>=box.scrollHeight-2:top<2){
  const dest=g.date+direction*tvTime.day;
  if(dest<g.today||dest>g.today+6*tvTime.day)return;
  setGuideDate(dest);
  if(direction<0){
   while(g.rendered<g.rows.length)appendProgrammes();
   box.scrollTop=box.scrollHeight;
  }
 }else box.scrollTop+=direction*Math.max(44,box.clientHeight-58);
 syncGuidePaging();
}
function tuneGuide(){
 const number=guideState.number;
 guide.close();if(number!==selected)userTune(number);
}
function guideCommand(action){
 switch(action){
  case 'up':case 'down':moveStation(action==='up'?1:-1);break;
  case 'info':case 'back':guidePage(action==='info'?1:-1);break;
  case 'playPause':tuneGuide();break;
  case 'channel':guide.close();return false;
  default:return false;
 }
 return true;
}
function openGuide(){
 if(standby||!catalog.length||guide.open)return;
 clearTimeout(digitTimer);pendingDigit='';
 guideState.number=selected;guideState.date=0;
 hideControls();guide.showModal();fillGuide(false);focusStation();loadNhkGuide();
}
$('guideNow').onclick=()=>setGuideDate(guideState.today);
$('guideTonight').onclick=()=>{
 const g=guideState;
 setGuideDate(g.today);
 const six=tvTime.athens(g.today,18);
 if(six<Date.now())return;
 const n=g.rows.findIndex(r=>r.end>six);
 if(n<0)return;
 while(g.rendered<=n)appendProgrammes();
 listings.scrollTop=listings.children[n].offsetTop;
};
$('guideEarlier').onclick=()=>guidePage(-1);
$('guideLater').onclick=()=>guidePage(1);
$('tuneGuide').onclick=tuneGuide;
$('guideClose').onclick=()=>guide.close();
guide.addEventListener('close',()=>{$('guideOther').open=false});
guide.addEventListener('click',e=>{
 if(e.target!==guide)return;
 const r=guide.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)guide.close();
});
function handleGuideKey(e){
 const key=e.key;
 if(key==='Escape'||key==='Guide'||key.toLowerCase()==='g')guide.close();
 else if(key==='ArrowUp'||key==='ArrowDown'||key==='ChannelUp'||key==='ChannelDown')moveStation(key==='ArrowDown'||key==='ChannelUp'?1:-1);
 else if(['ArrowRight','ArrowLeft','PageUp','PageDown','Info','i','I','Backspace'].includes(key))guidePage(['ArrowRight','PageDown','Info','i','I'].includes(key)?1:-1);
 else if(key==='['||key===']')setGuideDate(guideState.date+(key===']'?1:-1)*tvTime.day);
 else if(key==='Home')setGuideDate(guideState.today);
 else if(key==='MediaPlayPause'||(['Enter',' '].includes(key)&&(e.target.closest('.channel')||e.target===listings)))tuneGuide();
 else if(/^[0-9]$/.test(key)){guide.close();numberTune(key)}
 else if(['+','=','AudioVolumeUp','-','AudioVolumeDown','m','M','AudioVolumeMute'].includes(key))runControl(['+','=','AudioVolumeUp'].includes(key)?'volumeUp':['-','AudioVolumeDown'].includes(key)?'volumeDown':'mute');
 else return;
 e.preventDefault();
}
setInterval(()=>{
 if(!guide.open||document.hidden)return;
 const now=Date.now();
 if(guideState.lastMinute!==Math.floor(now/60000)||guideState.rows[0]?.end<=now)fillGuide();
 loadNhkGuide();
},1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&guide.open){fillGuide();loadNhkGuide()}});
toggle.onclick=()=>panel.hidden?revealControls():hideControls();
panel.addEventListener('pointerdown',()=>{clearTimeout(controlsTimer);controlsTimer=setTimeout(hideControls,6500);});
$('screen').addEventListener('pointerup',e=>{if(e.target instanceof HTMLVideoElement||e.target===$('screen')||e.target===$('videoSlot'))revealControls();});
for(const edge of [$('gestureLeft'),$('gestureRight')]){
 edge.addEventListener('pointerdown',e=>{edgeStart={x:e.clientX,y:e.clientY,id:e.pointerId};edge.setPointerCapture?.(e.pointerId);});
 edge.addEventListener('pointercancel',()=>edgeStart=null);
 edge.addEventListener('pointerup',e=>{if(!edgeStart||e.pointerId!==edgeStart.id)return;const dy=e.clientY-edgeStart.y,dx=e.clientX-edgeStart.x;edgeStart=null;if(Math.max(Math.abs(dy),Math.abs(dx))>35){runControl(Math.abs(dy)>Math.abs(dx)?(dy<0?'up':'down'):(dx<0?'up':'down'));hideControls();}else revealControls();});
}
function openSettings(){starLabel();if(guide.open)guide.close();hideControls();$('settingsDialog').showModal();$('settingsClose').focus();}
$('settingsClose').onclick=()=>$('settingsDialog').close();
$('settingsOpen').onclick=()=>runControl('settings');
$('guideOpen').onclick=()=>runControl('guide');
$('power').onclick=()=>runControl('power');
$('back').onclick=()=>runControl('back');
$('volumeUp').onclick=()=>runControl('volumeUp');
$('volumeDown').onclick=()=>runControl('volumeDown');
$('info').onclick=()=>runControl('info');
function handleKey(e){if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.target?.closest?.('input,textarea,select,[contenteditable=true]'))return;if(document.querySelector('#publicPairDialog[open]'))return;const key=e.key,k=key.toLowerCase();if(e.repeat&&!['AudioVolumeUp','AudioVolumeDown','+','=','-','ArrowUp','ArrowDown','ChannelUp','ChannelDown','PageUp','PageDown'].includes(key))return;
 const fire=(action,value)=>{e.preventDefault();runControl(action,value);};
 if(['Power','Standby'].includes(key)||k==='p'){fire('power');return;}
 if($('settingsDialog').open)return;
 if(guide.open){handleGuideKey(e);return;}
 if(standby&&!(/^[0-9]$/.test(key)||['ArrowUp','ArrowDown','ChannelUp','ChannelDown','PageUp','PageDown','Backspace','LastChannel'].includes(key)))return;
 if(/^[0-9]$/.test(key)){e.preventDefault();numberTune(key);return;}
 if(['ArrowUp','ChannelUp','PageUp'].includes(key)){fire('up');return;}
 if(['ArrowDown','ChannelDown','PageDown'].includes(key)){fire('down');return;}
 if(['AudioVolumeUp','+','='].includes(key)){fire('volumeUp');return;}
 if(['AudioVolumeDown','-'].includes(key)){fire('volumeDown');return;}
 if(key==='AudioVolumeMute'||k==='m'){fire('mute');return;}
 if(['Backspace','LastChannel'].includes(key)){fire('back');return;}
 if(k==='g'||key==='Guide'||key==='ArrowLeft'||key==='ArrowRight'){fire('guide');return;}
 if(k==='i'||key==='Info'){fire('info');return;}
 if(k==='f'){fire('fullscreen');return;}
 if(key==='F2'){fire('settings');return;}
 if(key==='MediaPlayPause'||((key==='Enter'||key===' ')&&!e.target?.closest?.('button,a,summary'))){fire('playPause');return;}
 if(key==='Escape')hideControls();
}
document.addEventListener('keydown',handleKey);

new MutationObserver(showOsd).observe(document.body,{attributes:true,attributeFilter:['data-channel']});
new MutationObserver(()=>{showOsd();if(guide.open)fillGuide();}).observe($('programme'),{childList:true});
new MutationObserver(()=>{clearTimeout(noticeTimer);$('notice').hidden=!$('notice').textContent;if(!$('notice').hidden)noticeTimer=setTimeout(()=>$('notice').hidden=true,7500);}).observe($('notice'),{childList:true});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&started)showOsd();});

/* Shared television interface: adapt idle controls to pointer capability, not device type. */
(()=>{
 if(!window.matchMedia('(hover: hover) and (pointer: fine)').matches)return;
 const root=document.documentElement;
 const wake=document.createElement('div');wake.id='cursorWake';wake.setAttribute('aria-hidden','true');wake.hidden=true;
 $('screen').append(wake);
 let idleTimer;
 function hide(){if(!$('controls').hidden||document.querySelector('dialog[open]')){schedule();return;}if(document.hasFocus()&&document.activeElement instanceof HTMLIFrameElement){document.body.tabIndex=-1;document.body.focus({preventScroll:true});}root.classList.add('cursor-idle');wake.hidden=false;}
 function schedule(){clearTimeout(idleTimer);idleTimer=setTimeout(hide,2000);}
 function activity(){root.classList.remove('cursor-idle');wake.hidden=true;schedule();}
 for(const event of ['pointermove','pointerdown','wheel'])document.addEventListener(event,activity,{capture:true,passive:true});
 document.addEventListener('keydown',()=>{if(!document.querySelector('dialog[open]')&&$('controls').hidden)hide();else activity();},true);
 new MutationObserver(records=>{if(!records.some(r=>r.target.id==='controls'||r.target instanceof HTMLDialogElement))return;if(!$('controls').hidden||document.querySelector('dialog[open]'))activity();else schedule();}).observe($('tv'),{subtree:true,attributes:true,attributeFilter:['hidden','open']});
 schedule();
})();

/* Shared WebRTC rendezvous client. Only SDP is sent to the signalling service. */
const KonandaiRtc=(()=>{
 const SIGNAL='wss://konandai-tv-signal-2026.gian-fanourakis.workers.dev/signal';
 const randomHex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
 class Link{
  constructor(role,events){this.role=role;this.e=events;this.closed=true;}
  start(message){this.stop();this.closed=false;this.ws=new WebSocket(SIGNAL);const s=this.ws;this.initial=message;
   this.timeout=setTimeout(()=>this.fail('signalling-timeout'),15000);
   s.onopen=()=>{if(this.ws!==s||this.closed)return;clearTimeout(this.timeout);this.signal(message);this.lastSignal=Date.now();this.heartbeat=setInterval(()=>{if(this.ws!==s||this.closed)return;if(Date.now()-this.lastSignal>35000){this.fail('signalling-timeout');return}try{if(s.readyState===1)s.send('ping')}catch{this.fail('signalling-failed')}},15000)};
   s.onmessage=ev=>{if(this.ws!==s||this.closed)return;this.lastSignal=Date.now();if(ev.data==='pong')return;this.receive(ev.data).catch(()=>this.fail('negotiation-failed'))};
   s.onerror=()=>{if(this.ws===s&&!this.opened)this.fail('signalling-failed')};
   s.onclose=()=>{if(this.ws===s&&!this.opened){this.ws=null;clearInterval(this.heartbeat);if(!this.pc||!this.negotiated)this.fail('peer-left')}};
  }
  signal(m){if(this.ws?.readyState!==1)throw Error('signalling closed');this.ws.send(JSON.stringify(m))}
  async receive(raw){if(typeof raw!=='string'||raw.length>65536)return;const m=JSON.parse(raw);
   if(m.type==='error'){this.fail(m.code||'signalling-failed');return}
   if(m.type==='code'||m.type==='waiting'){this.e.signal?.(m);return}
   if(m.type==='matched'){this.matched=true;if(m.resume)this.timer();this.e.match?.(m);return}
   if(m.type==='offer'&&this.role==='remote'&&this.matched&&!this.pc){this.timer();const p=this.makePeer();await p.setRemoteDescription({type:'offer',sdp:m.sdp});await p.setLocalDescription(await p.createAnswer());await this.gather(p);if(this.closed||this.pc!==p)return;this.signal({type:'answer',sdp:p.localDescription.sdp});this.negotiated=true;return}
   if(m.type==='answer'&&this.role==='tv'&&this.pc&&!this.negotiated){await this.pc.setRemoteDescription({type:'answer',sdp:m.sdp});this.negotiated=true;}
  }
  timer(){clearTimeout(this.timeout);this.timeout=setTimeout(()=>this.fail('direct-connection-failed'),40000)}
  makePeer(){const p=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]});this.pc=p;
   p.onconnectionstatechange=()=>{if(this.pc!==p||this.closed)return;clearTimeout(this.disconnect);if(p.connectionState==='failed'||p.connectionState==='closed')this.fail('direct-connection-failed');else if(p.connectionState==='disconnected')this.disconnect=setTimeout(()=>this.fail('disconnected'),8000)};
   p.ondatachannel=e=>{if(this.role==='remote'&&e.channel.label==='konandai-control-v1'&&!this.dc)this.bind(e.channel);else e.channel.close()};
   return p;
  }
  gather(p){if(p.iceGatheringState==='complete')return Promise.resolve();return new Promise(resolve=>{let done=false;const finish=()=>{if(done)return;done=true;clearTimeout(t);p.removeEventListener('icegatheringstatechange',check);resolve()};const check=()=>{if(p.iceGatheringState==='complete')finish()};const t=setTimeout(finish,12000);p.addEventListener('icegatheringstatechange',check);check()})}
  async offer(){if(this.closed||this.role!=='tv'||!this.matched||this.pc)return;try{this.timer();const p=this.makePeer();this.bind(p.createDataChannel('konandai-control-v1',{ordered:true}));await p.setLocalDescription(await p.createOffer());await this.gather(p);if(this.closed||this.pc!==p)return;this.signal({type:'offer',sdp:p.localDescription.sdp})}catch{this.fail('negotiation-failed')}}
  reject(){try{this.signal({type:'reject'})}catch{}this.stop()}
  bind(dc){this.dc=dc;dc.onopen=()=>{if(this.dc!==dc||this.closed)return;this.opened=true;clearTimeout(this.timeout);clearInterval(this.heartbeat);const ws=this.ws;this.ws=null;try{ws?.close()}catch{}this.timeout=setTimeout(()=>this.fail("handshake-timeout"),12000);this.e.open?.()};
   dc.onmessage=ev=>{if(this.dc!==dc||this.closed||typeof ev.data!=='string'||ev.data.length>8192)return;try{const m=JSON.parse(ev.data);if(m&&typeof m==='object'&&!Array.isArray(m))this.e.message?.(m)}catch{}};
   dc.onclose=()=>{if(this.dc===dc&&!this.closed)this.fail('disconnected')};dc.onerror=()=>{if(this.dc===dc&&!this.closed)this.fail('disconnected')};
  }
  ready(){if(this.opened)clearTimeout(this.timeout)}
  send(m){if(this.closed||this.dc?.readyState!=='open'||this.dc.bufferedAmount>32768)return false;try{const s=JSON.stringify(m);if(s.length>8192)return false;this.dc.send(s);return true}catch{return false}}
  fail(reason){if(this.closed)return;this.stop();this.e.error?.(reason)}
  stop(){this.closed=true;this.opened=false;this.matched=false;this.negotiated=false;clearTimeout(this.timeout);clearTimeout(this.disconnect);clearInterval(this.heartbeat);const s=this.ws,p=this.pc,d=this.dc;this.ws=this.pc=this.dc=null;try{s?.close()}catch{}try{d?.close()}catch{}try{p?.close()}catch{}}
 }
 return {Link,randomHex};
})();
/* PWA-first pairing over authenticated WebRTC Data Channels. */
(()=>{
 if(location.origin!=='https://giannisfanourakis.github.io')return;
 const ja=(navigator.language||'').startsWith('ja'),el=(navigator.language||'').startsWith('el'),tr=(en,jp,gr)=>ja?jp:el?gr:en;
 const words={
  title:tr('Pair remote','リモコン接続','Σύζευξη τηλεχειριστηρίου'),
  connected:tr('Remote connected','リモコン接続済み','Τηλεχειριστήριο συνδεδεμένο'),
  connectedCount:n=>tr(n+' remotes connected',n+' 台のリモコン接続中',n+' τηλεχειριστήρια συνδεδεμένα'),
  remote:n=>tr('Remote '+n,'リモコン '+n,'Τηλεχειριστήριο '+n),
  online:tr('Connected','接続中','Συνδεδεμένο'),offline:tr('Disconnected','未接続','Αποσυνδεδεμένο'),
  paired:tr('Paired remotes','登録済みリモコン','Συζευγμένα τηλεχειριστήρια'),
  add:tr('Add remote','リモコンを追加','Προσθήκη τηλεχειριστηρίου'),
  hint:tr('Open Konandai Remote, tap Add TV and enter this code.','スマートフォンのKonandai Remoteでテレビを追加し、この番号を入力してください。','Ανοίξτε το Konandai Remote, επιλέξτε Προσθήκη TV και εισαγάγετε τον κωδικό.'),
  retry:tr('New code','新しい番号','Νέος κωδικός'),close:tr('Close','閉じる','Κλείσιμο'),
  waiting:tr('Waiting for your phone…','スマートフォンを待っています…','Αναμονή για το κινητό…'),
  connecting:tr('Connecting…','接続中…','Σύνδεση…'),
  approve:tr('Allow remote','接続を許可','Να επιτραπεί'),reject:tr('Reject','拒否','Απόρριψη'),
  verify:tr('Check that this number matches the number on your phone, then allow the connection.','スマートフォンに表示された番号と一致することを確認し、接続を許可してください。','Ελέγξτε ότι ο αριθμός είναι ίδιος στο κινητό και επιτρέψτε τη σύνδεση.'),
  expired:tr('Pairing ended. Select Add remote to try again.','接続が終了しました。リモコンを追加して再試行してください。','Η σύζευξη έληξε. Επιλέξτε Προσθήκη τηλεχειριστηρίου.'),
  failed:tr('Direct connection failed. Check that both devices are on the same Wi-Fi and try again.','直接接続できません。同じWi-Fiに接続して再試行してください。','Η απευθείας σύνδεση απέτυχε. Ελέγξτε το ίδιο Wi-Fi και δοκιμάστε ξανά.'),
  forget:tr('Forget','解除','Κατάργηση'),other:tr('Close the other Konandai TV window before pairing.','別のテレビ画面を閉じてください。','Κλείστε το άλλο παράθυρο Konandai TV.')
 };
 const legacyKey='konandai.rtc.pair.v1',key='konandai.rtc.pairs.v2',lease='konandai.rtc.owner.v1',owner=KonandaiRtc.randomHex(16),actions=new Set(['channel','up','down','volumeUp','volumeDown','mute','standby','wake','guide','back','retry','playPause','info']);
 const records=new Map();let pending=null,owned=false;
 const valid=p=>/^[a-f0-9]{64}$/.test(p?.key)&&/^[a-f0-9]{32}$/.test(p?.id);
 const session=(pair,initial=false)=>({pair,initial,link:null,accepted:false,ready:false,ack:0,next:0,delay:3000});
 function readPairs(){try{const list=localStorage.getItem(key);const data=list===null?[JSON.parse(localStorage.getItem(legacyKey)||'null')]:JSON.parse(list);return Array.isArray(data)?data.filter(valid):[]}catch{return []}}
 function loadPairs(){records.clear();const keys=new Set();for(const p of readPairs()){if(records.has(p.id)||keys.has(p.key))continue;keys.add(p.key);records.set(p.id,session({key:p.key,id:p.id}));}}
 function persist(){const list=[...records.values()].map(s=>s.pair);try{localStorage.setItem(key,JSON.stringify(list));if(list.length)localStorage.setItem(legacyKey,JSON.stringify(list[0]));else localStorage.removeItem(legacyKey);localStorage.removeItem('konandai.public.remote')}catch{}}
 const button=document.createElement('button');button.id='publicPairOpen';button.textContent=words.title;$('controls').append(button);
 const dialog=document.createElement('dialog');dialog.id='publicPairDialog';dialog.setAttribute('aria-labelledby','publicPairTitle');
 const header=document.createElement('div');header.className='guideHead';const title=document.createElement('h2');title.id='publicPairTitle';title.textContent=words.title;const close=document.createElement('button');close.textContent=words.close;header.append(title,close);
 const hint=document.createElement('p'),digits=document.createElement('strong');digits.id='publicPairCode';digits.setAttribute('aria-live','polite');const status=document.createElement('p');status.setAttribute('role','status');
 const retry=document.createElement('button');retry.id='publicPairAdd';
 const approve=document.createElement('button');approve.textContent=words.approve;const reject=document.createElement('button');reject.textContent=words.reject;
 const listTitle=document.createElement('h3');listTitle.textContent=words.paired;const list=document.createElement('div');list.id='publicPairList';
 dialog.append(header,hint,digits,status,approve,reject,retry,listTitle,list);$('tv').append(dialog);
 function render(message='',code='',confirmation=false){status.textContent=message;digits.textContent=code;hint.textContent=confirmation?words.verify:code?words.hint:'';approve.hidden=reject.hidden=!confirmation;retry.hidden=confirmation;retry.textContent=pending?words.retry:words.add}
 function refresh(){const count=[...records.values()].filter(s=>s.ready).length;button.textContent=count===1?words.connected:count>1?words.connectedCount(count):words.title;listTitle.hidden=!records.size;list.hidden=!records.size;list.replaceChildren();let n=0;
  for(const s of records.values()){const row=document.createElement('div');row.className='publicPairRow';const label=document.createElement('span');label.textContent=words.remote(++n)+' · '+(s.ready?words.online:words.offline);const forget=document.createElement('button');forget.textContent=words.forget;forget.setAttribute('aria-label',words.forget+' '+words.remote(n));forget.onclick=()=>{if(!owns())return;const current=records.get(s.pair.id);if(!current)return;stop(current);records.delete(s.pair.id);persist();refresh()};row.append(label,forget);list.append(row)}
 }
 function stop(s){const x=s.link;s.link=null;s.ready=s.accepted=false;s.ack=0;x?.stop()}
 function cancelPending(){if(!pending)return;const s=pending;pending=null;stop(s)}
 function stopAll(){cancelPending();for(const s of records.values())stop(s);refresh()}
 function owns(){if(document.hidden)return false;try{const v=JSON.parse(localStorage.getItem(lease)||'null');if(v&&v.owner!==owner&&v.until>Date.now()){if(owned){owned=false;stopAll()}return false}localStorage.setItem(lease,JSON.stringify({owner,until:Date.now()+15000}))}catch{}if(!owned){owned=true;loadPairs();refresh()}return true}
 function release(){owned=false;try{if(JSON.parse(localStorage.getItem(lease)||'null')?.owner===owner)localStorage.removeItem(lease)}catch{}}
 function current(s,x){return s.link===x&&(pending===s||records.get(s.pair.id)===s)}
 function state(s){if(!s.ready||!s.link||!Array.isArray(catalog)||catalog.length!==19)return;s.link.send({type:'state',name:'Konandai TV',ack:s.ack,channel:Math.min(selected,s.maxChannels),channels:catalog.slice(0,s.maxChannels).map(c=>String(selected>s.maxChannels&&c.number===s.maxChannels?selected+' '+catalog[selected-1].title:c.title).slice(0,120)),volume,muted:actualMute(),standby,playing,guide:$('guide').open})}
 function broadcast(){for(const s of records.values())state(s)}
 function failed(s,reason){const quick=s.ready||reason==='expired';stop(s);if(pending===s){pending=null;render(['direct-connection-failed','negotiation-failed'].includes(reason)?words.failed:words.expired)}else{s.next=Date.now()+(quick?0:s.delay);s.delay=quick?3000:Math.min(15000,s.delay*2)}refresh()}
 function start(s){stop(s);
  const x=new KonandaiRtc.Link('tv',{
   signal:m=>{if(current(s,x)&&pending===s&&m.type==='code')render(words.waiting,m.code)},
   match:m=>{if(!current(s,x)||!owns()||!current(s,x))return;if(m.resume&&!s.initial){s.accepted=true;x.offer()}else if(pending===s&&s.initial){render(words.verify,m.verify,true)}},
   open:()=>{if(!current(s,x)||!s.accepted||!owns()||!current(s,x)){x.stop();return}x.send({type:'hello',protocol:1,key:s.pair.key,id:s.pair.id})},
   message:m=>{if(!current(s,x)||!s.accepted||!owns()||!current(s,x))return;
    if(m.type==='hello-ack'&&!s.ready&&m.protocol===1){s.maxChannels=m.maxChannels>=19?19:m.maxChannels>=17?17:16;s.ready=true;s.heartbeat=m.heartbeat===true;s.seen=Date.now();x.ready();s.delay=3000;
     if(pending===s){pending=null;s.initial=false;records.set(s.pair.id,s);persist();render();if(dialog.open)dialog.close()}
     refresh();broadcast();return}
    if(s.ready&&m.type==='alive'){s.seen=Date.now();return}
    if(!s.ready||m.type!=='command'||!Number.isSafeInteger(m.id)||m.id<=s.ack||m.id>1000000000||!actions.has(m.action)||(m.action==='channel'&&(!Number.isInteger(m.channel)||m.channel<1||m.channel>s.maxChannels)))return;
    runControl(m.action,m.channel);s.ack=m.id;broadcast();
   },error:reason=>{if(current(s,x))failed(s,reason)}
  });s.link=x;x.start(s.initial?{type:'create'}:{type:'resume',role:'tv',key:s.pair.key});
 }
 function add(){if(!owns()){render(words.other);return}cancelPending();pending=session({key:KonandaiRtc.randomHex(32),id:KonandaiRtc.randomHex(16)},true);render(words.connecting);start(pending)}
 button.onclick=()=>{hideControls();if(!dialog.open)dialog.showModal();if(!owns()){render(words.other);return}refresh();if(pending)return;if(!records.size){add();return}render()};
 retry.onclick=add;approve.onclick=()=>{if(owns()&&pending?.link&&!pending.accepted){pending.accepted=true;render(words.connecting);pending.link.offer()}};
 reject.onclick=()=>{pending?.link?.reject();cancelPending();render(words.expired);refresh()};
 close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{if(!dialog.open){cancelPending();render();refresh()}});
 function tick(){if(document.hidden||(!records.size&&!pending)||!owns())return;const now=Date.now();for(const s of records.values()){if(s.ready&&s.heartbeat&&now-s.seen>15000)s.link.fail('remote-timeout');if(!s.link&&now>=s.next)start(s)}broadcast()}
 window.addEventListener('pagehide',()=>{stopAll();release()});document.addEventListener('visibilitychange',()=>{if(document.hidden){stopAll();release()}else{tick();if(dialog.open)render()}});
 window.addEventListener('online',()=>{for(const s of records.values()){if(!s.ready&&!s.accepted){stop(s);s.next=0;s.delay=3000}}tick()});
 loadPairs();render();refresh();setInterval(tick,850);tick();
})();
// Installed browsers can fall back to standalone even with display: fullscreen.
(function launchFullscreen(){
  if(typeof matchMedia !== 'function' ||
     !(matchMedia('(display-mode: standalone)').matches || navigator.standalone) ||
     matchMedia('(display-mode: fullscreen)').matches) return;
  const tv=$('tv');
  const request=tv.requestFullscreen || tv.webkitRequestFullscreen;
  if(!request || document.fullscreenEnabled===false) return;
  const listeners=new AbortController();
  const options={capture:true,signal:listeners.signal};
  function stop(){listeners.abort();}
  function attempt(event){
    if(document.fullscreenElement || document.webkitFullscreenElement ||
       matchMedia('(display-mode: fullscreen)').matches) return stop();
    if(event){
      if(!event.isTrusted || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if(event.target?.closest?.('#full') || ['Escape','F11','f','F'].includes(event.key)) return stop();
      if(event.target?.closest?.('dialog,input,textarea,select,a') ||
         (event.type==='keydown' && !/^(Enter| |ArrowUp|ArrowDown|ChannelUp|ChannelDown|PageUp|PageDown|[0-9])$/.test(event.key))) return;
      stop();
    }
    try{request.call(tv)?.then(stop)?.catch(()=>{});}catch{}
  }
  document.addEventListener('fullscreenchange',stop,options);
  document.addEventListener('webkitfullscreenchange',stop,options);
  document.addEventListener('click',attempt,options);
  document.addEventListener('keydown',attempt,options);
  // Only try without a gesture when the browser grants automatic fullscreen.
  navigator.permissions?.query({name:'fullscreen',allowWithoutGesture:true})
    .then(p=>{if(p.state==='granted' && !listeners.signal.aborted) attempt();})
    .catch(()=>{});
})();
