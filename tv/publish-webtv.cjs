'use strict';
// node tv/publish-webtv.cjs <increasing integer version>
// Commit the generated snapshot and latest.json together. Never modify old snapshots.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=__dirname,version=Number(process.argv[2]);
const files=['index.html','player.js','appliance.js','style.css','channels.json','hls.light.min.js','LICENSE-hls.js.txt','icon.png','icon.svg','manifest.webmanifest','release-client.js'];
const manifest=path.join(root,'latest.json'),previous=fs.existsSync(manifest)?JSON.parse(fs.readFileSync(manifest,'utf8')).version:0;
assert(Number.isSafeInteger(version)&&version>previous&&version<=1000000000,'Version must increase');
const dest=path.join(root,'releases',String(version));assert(!fs.existsSync(dest),'Release is immutable');
let html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<meta name="konandai-release" content="\d+">/g,'').replace(/<script defer src="release-client\.js(?:\?v=\d+)?"><\/script>/g,'');
html=html.replace('<head>','<head><meta name="konandai-release" content="'+version+'"><script defer src="release-client.js?v='+version+'"></script>').replace(/\?v=\d+/g,'?v='+version);
assert(html.includes('</head>')&&html.includes('src="player.js?v='+version+'"'),'Expected shared HTML');
const bytes=Object.fromEntries(files.map(f=>[f,f==='index.html'?Buffer.from(html):fs.readFileSync(path.join(root,f))]));
for(const b of Object.values(bytes))assert(b.length>0&&b.length<=1000000,'File too large or empty');
fs.mkdirSync(dest,{recursive:true});for(const [f,b] of Object.entries(bytes))fs.writeFileSync(path.join(dest,f),b);
const data={schema:1,version,minHost:1,files:files.map(name=>({name,size:bytes[name].length,sha256:crypto.createHash('sha256').update(bytes[name]).digest('hex')}))};
fs.writeFileSync(path.join(root,'index.html'),html);fs.writeFileSync(manifest,JSON.stringify(data,null,2)+'\n');console.log('Generated immutable Web TV release '+version+' ('+files.length+' verified files)');
