'use strict';
// Materialize the same public Web TV files for a local host.
// Usage: node sync-player.cjs <target-folder> <browser|receiver>
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const target=process.argv[2]&&path.resolve(process.argv[2]),adapter=process.argv[3];
if(!target||target===__dirname||!['browser','receiver'].includes(adapter))throw Error('Provide a separate target and browser or receiver adapter');
const scripts=adapter==='browser'?['local-remote.js']:['acer-bridge.js'];
for(const name of scripts)if(!fs.existsSync(path.join(target,name)))throw Error('Target adapter missing: '+name);
const source=path.join(__dirname,'releases',String(JSON.parse(fs.readFileSync(path.join(__dirname,'latest.json'),'utf8')).version));
const files=['release-client.js','player.js','appliance.js','style.css','channels.json','hls.light.min.js','LICENSE-hls.js.txt','icon.png','icon.svg','manifest.webmanifest'];
for(const f of files){fs.copyFileSync(path.join(source,f),path.join(target,f));}
fs.copyFileSync(path.join(__dirname,'host-watch.js'),path.join(target,'host-watch.js'));
let html=fs.readFileSync(path.join(source,'index.html'),'utf8');
if(adapter==='receiver'){if(!html.includes('<script defer src="player.js?'))throw Error('Missing player script');html=html.replace('<script defer src="player.js?','<script defer src="acer-boot.js"></script><script defer src="player.js?');}
html=html.replace('</head>',scripts.map(f=>'<script defer src="'+f+'"></script>').join('')+'</head>');
fs.writeFileSync(path.join(target,'index.html'),html);
for(const f of ['player.js','appliance.js','style.css']){const h=crypto.createHash('sha256').update(fs.readFileSync(path.join(target,f))).digest('hex');console.log(f+' '+h);}
console.log('Shared TV bundle synchronized; preserved '+scripts.join(', '));