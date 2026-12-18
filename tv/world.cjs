'use strict';
const fs=require('node:fs'),path=require('node:path');
const sources=[
 ['UC6TgCS-DzWpvu9a5J2_RM0g','nature',480,3000],
 ['UCJPUF-Msle5oKOeQdttTpaQ','world',360,3600],
 ['UCJclBzUa6iDJsR-ks2DciyQ','world',500,5400],
 ['UCwUBWBOCdhvaZ_JMZLQds2g','nature',600,4500],
 ['UClxNsCMCLEyNnFl46ASTyVw','craft',180,1500],
 ['UCn48j2D8NvzSt8ZipnhN7MA','history',400,5400],
 ['UCW5n9ht-01t1Bj-QtmMc3ZA','garden',480,1800],
 ['UCuDdJRJ6qR-wGILbpq-FXCw','travel',1550,8500],
 ['@kohkentetsukitchen','food',600,2300]
];
function eligible(x){return /^[\w-]{11}$/.test(x.id)&&Number.isFinite(x.seconds)&&x.seconds>0&&typeof x.title==='string'&&!/ラブホテル|BGM集|地獄の|クイズ|命がけ|最悪|閲覧注意|後継者|お問い合わせ|SNSには|撮影にこだ|新時代|パチンコ|風俗|心霊|悲報|謝罪|動画編集|予告|ライブ配信|お知らせ|報告会|募集|インターン|後継者|総合フェア|手術|閲覧注意|放送事故|緊急|炎上|廃墟|詐欺|決算|記者会見|殺人|グロい|残酷|告知|生配信|特報|ダイジェスト|PR動画|質問コーナー|プレゼント|ランキング|告白|お詫び|謝罪|shorts|クロスフェード|購入品紹介|活動休止|報告があります/i.test(x.title)}
function classify(title,topic){if(/ギリシャ|ロードス島/.test(title))return 'greece';if(topic==='travel'&&/列車|鉄道|寝台|鉄旅|車窓|新幹線/.test(title))return 'rail';return topic}
// Space each category throughout a single continuous cycle. Never cut a programme.
function mix(rows,{startHour=6}={}){
 const groups=new Map(),output=[];let elapsed=0;
 for(const x of rows){if(!groups.has(x.topic))groups.set(x.topic,[]);groups.get(x.topic).push(x)}
 const targets={garden:7,craft:15,food:11,history:13,nature:10,music:14,greece:12,world:16};
 const total=rows.reduce((s,x)=>s+x.seconds,0),days=Math.max(1,total/86400);
 const planned=[];
 for(const [topic,list] of groups){
  list.sort((a,b)=>a.id.localeCompare(b.id,'en'));
  const long=topic==='travel'||topic==='rail';
  for(let i=0;i<list.length;i++){
   const x=list[i],day=Math.floor(i*days/list.length);
   const at=long?(i+.5)*total/list.length:(day*24+(targets[topic]??12)-startHour)*3600+(i*1501%2700);
   planned.push({x,at});
  }
 }
 const queue=planned.sort((a,b)=>a.at-b.at);
 while(queue.length){
  const hour=(startHour+elapsed/3600)%24;
  let best=0,score=Infinity;
  for(let i=0;i<Math.min(50,queue.length);i++){
   const {x,at}=queue[i],target=targets[x.topic];
   const dist=target===undefined?0:Math.min(Math.abs(hour-target),24-Math.abs(hour-target));
   const penalty=(x.seconds>8500&&hour>=6&&hour<22?14400:0)+(x.topic===output.at(-1)?.topic?5200:0);
   const cost=at+dist*2400+penalty;
   if(cost<score){score=cost;best=i}
  }
  const {x}=queue.splice(best,1)[0];output.push(x);elapsed+=x.seconds;
 }
 return output;
}
async function discover(catalog,archive,request,now=Date.now()){
 const c=catalog.channels.find(x=>x.number===17);if(!c||now-Date.parse(c.checked||'')<86400000)return 0;
 const known=new Set(catalog.channels.flatMap(x=>(x.programmes||x.fallbackProgrammes||[]).map(v=>v.id)));
 const fresh=[];
 for(const [id,topic,min,max] of sources){
  const url='https://www.youtube.com/'+(id.startsWith('@')?id:'channel/'+id)+'/videos';
  try{const rows=await archive(url,10,x=>eligible(x)&&x.seconds>=min&&x.seconds<=max,request);
   for(const x of rows){if((x.defaultAudioLanguage&&!['und','mul'].includes(x.defaultAudioLanguage)&&require('./quality.cjs').language(x)==='unverified')||known.has(x.id)||!eligible(x)||x.seconds<min||x.seconds>max||!require('./quality.cjs').acceptNew(x,[...c.programmes,...fresh]))continue;
    known.add(x.id);fresh.push({...x,topic:classify(x.title,topic)});break}
  }catch{console.log('Retaining previously checked programmes for '+topic)}
 }
 if(!fresh.length)return 0;
 const room=Math.max(0,1400-c.programmes.length);
 const next=fresh.slice(0,room);
 if(!next.length)return 0;
 const old=c.programmes.length;
 const epoch=Date.UTC(2026,11,18,4);
 const end=epoch+c.programmes.reduce((sum,p)=>sum+p.seconds,0)*1000;
 const startHour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Athens',hour:'2-digit',hourCycle:'h23'}).format(end));
 c.programmes.push(...mix(next,{startHour}));
 while(c.programmes.length>old&&Buffer.byteLength(JSON.stringify(catalog,null,2))>925000)c.programmes.pop();
 if(c.programmes.length>old)c.checked=new Date(now).toISOString();
 return c.programmes.length-old;
}
module.exports={discover,eligible,classify,mix};
if(require.main===module){
 const file=path.join(__dirname,'channels.json'),catalog=JSON.parse(fs.readFileSync(file,'utf8'));
 const query=require('node:util').promisify(require('node:child_process').execFile);
 async function archive(url,limit,filter){
  const {stdout}=await query('yt-dlp',['--ignore-config','--flat-playlist','--skip-download','--extractor-args','youtube:lang=ja','--playlist-end',String(limit),'--retries','0','--extractor-retries','0','--print','%(.{id,title,duration,availability,live_status})j',url],{timeout:18000});
  for(const line of stdout.trim().split(/\r?\n/)){
   const x=JSON.parse(line),row={id:x.id,title:String(x.title||'').slice(0,250),seconds:x.duration};
   if((x.availability&&x.availability!=='public')||['is_live','is_upcoming'].includes(x.live_status)||!filter(row)||catalog.channels[16].programmes.some(y=>y.id===x.id))continue;
   const r=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+x.id),{signal:AbortSignal.timeout(6000)});
   if(r.ok&&(await r.json()).author_name)return [row];return [];
  }return [];
 }
 discover(catalog,archive).then(n=>{if(n)fs.writeFileSync(file,JSON.stringify(catalog,null,2)+'\n');console.log('World additions: '+n)}).catch(e=>{console.error(e);process.exitCode=1});
}
