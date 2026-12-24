'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const BASE='https://raw.githubusercontent.com/GiannisFanourakis/hobby-app-releases/main/tv/';
const FILES=['index.html','player.js','appliance.js','style.css','channels.json','hls.light.min.js','LICENSE-hls.js.txt','icon.png','icon.svg','manifest.webmanifest','release-client.js'];
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function validate(m){if(m?.schema!==1||m.minHost!==1||!Number.isSafeInteger(m.version)||m.version<1||m.version>1000000000||!Array.isArray(m.files)||m.files.length!==FILES.length)throw Error('manifest');const names=new Set();for(const f of m.files){if(!FILES.includes(f.name)||names.has(f.name)||!Number.isSafeInteger(f.size)||f.size<1||f.size>1000000||!/^[a-f0-9]{64}$/.test(f.sha256))throw Error('asset');names.add(f.name);}return m;}
async function download(url,max){const r=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok||!r.body)throw Error('HTTP '+r.status);const reader=r.body.getReader(),parts=[];let total=0;try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>max)throw Error('download size');parts.push(Buffer.from(value));}return Buffer.concat(parts);}finally{await reader.cancel().catch(()=>{});}}
module.exports=function create({root,get=download,clock=Date.now,standbyMs=10000,trialMs=35000,log=console.log}){
 const store=path.join(root,'webtv-releases'),pointer=path.join(store,'state.json');fs.mkdirSync(store,{recursive:true});
 let current=0,good=0,bad=0,trialAt=0,healthyAt=0,standbyAt=0,staged=0,busy=false;
 const dir=v=>path.join(store,String(v));
 function verify(v){if(v===0)return true;try{const m=validate(JSON.parse(fs.readFileSync(path.join(dir(v),'manifest.json'),'utf8')));return m.version===v&&m.files.every(f=>{const b=fs.readFileSync(path.join(dir(v),f.name));return b.length===f.size&&hash(b)===f.sha256;});}catch{return false;}}
 function save(v,g,b){const tmp=pointer+'.tmp';fs.writeFileSync(tmp,JSON.stringify({active:v,good:g,bad:b}));fs.renameSync(tmp,pointer);}
 try{const x=JSON.parse(fs.readFileSync(pointer,'utf8'));good=Number.isSafeInteger(x.good)&&verify(x.good)?x.good:0;bad=Number.isSafeInteger(x.bad)?x.bad:0;if(x.active!==good&&Number.isSafeInteger(x.active)){bad=Math.max(bad,x.active);save(good,good,bad);}current=good;}catch{}
 function status(){return {version:current,staged,trial:current!==good,lastGood:good,rejected:bad};}
 function rollback(){if(current===good)return;const rejected=current;save(good,good,Math.max(bad,rejected));current=good;bad=Math.max(bad,rejected);trialAt=healthyAt=standbyAt=0;log('Web TV rolled back release '+rejected+' to '+good);}
 function watchdog(){if(current!==good&&clock()-trialAt>=trialMs)rollback();}
 async function check(){if(busy)return;busy=true;try{const m=validate(JSON.parse((await get(BASE+'latest.json?minute='+Math.floor(clock()/60000),16384)).toString('utf8')));if(m.version<=Math.max(current,staged,bad))return;if(!verify(m.version)){const tmp=dir(m.version)+'.download';fs.rmSync(tmp,{recursive:true,force:true});fs.mkdirSync(tmp,{recursive:true});try{for(const f of m.files){const b=await get(BASE+'releases/'+m.version+'/'+f.name,f.size);if(b.length!==f.size||hash(b)!==f.sha256)throw Error('checksum '+f.name);fs.writeFileSync(path.join(tmp,f.name),b);}const html=fs.readFileSync(path.join(tmp,'index.html'),'utf8');if(!html.includes('<meta name="konandai-release" content="'+m.version+'">')||!html.includes('</head>')||!html.includes('src="player.js?v='+m.version+'"'))throw Error('incompatible entry');fs.writeFileSync(path.join(tmp,'manifest.json'),JSON.stringify(m));if(fs.existsSync(dir(m.version)))fs.rmSync(dir(m.version),{recursive:true,force:true});fs.renameSync(tmp,dir(m.version));}finally{fs.rmSync(tmp,{recursive:true,force:true});}}
 staged=m.version;log('Verified Web TV release '+staged+' staged');
 }catch(e){log('Web TV update deferred: '+e.message);}finally{busy=false;}}
 function observe(x,safe){watchdog();const now=clock();if(current!==good){if(x.release===current&&x.ready===true&&[16,17,19].includes(x.channels?.length)){if(!healthyAt)healthyAt=now;if(now-healthyAt>=2000){save(current,current,bad);good=current;trialAt=healthyAt=0;log('Web TV release '+current+' accepted');}}else healthyAt=0;return;}
 if(!safe||!x.standby||x.release!==current||!x.ready){standbyAt=0;return;}if(!standbyAt)standbyAt=now;if(!staged||staged<=Math.max(current,bad)||now-standbyAt<standbyMs)return;
 if(!verify(staged)){staged=0;return;}save(staged,good,bad);current=staged;staged=0;trialAt=now;healthyAt=standbyAt=0;log('Web TV testing release '+current);
 }
 function asset(f){if(!FILES.includes(f))return path.join(root,f);return current===0?path.join(root,f):path.join(dir(current),f);}
 function html(text){let result=text.replace(/<meta name="konandai-release" content="\d+">/g,'').replace(/<script defer src="(?:acer-boot|acer-bridge|host-watch)\.js"><\/script>/g,'');result=result.replace('<head>','<head><meta name="konandai-release" content="'+current+'"><script defer src="host-watch.js"></script><script defer src="acer-boot.js"></script>');return result.replace('</head>','<script defer src="acer-bridge.js"></script></head>');}
 return {check,observe,watchdog,status,asset,html,transitioning:()=>current!==good};
};
