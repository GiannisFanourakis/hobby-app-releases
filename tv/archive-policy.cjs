'use strict';
// Preserve verified archive entries when a bounded source scan sees only recent uploads.
// News stays recent: a successful complete scan replaces its rolling window.
const limits={tvknewslink:100,toei_jidaigeki:250,bstbsOfficial:400,BSAsahi:900,tokyomxnews9813:100};
const limitFor=handle=>limits[handle]||100;
const isProgrammeTitle=title=>typeof title==='string'&&!/(?:trailer|sneak peek|preview|teaser|highlight|digest|promotion|予告|告知|ダイジェスト|予告編|特報|ショート|shorts)/i.test(title);
function knownInvalidIds(now=Date.now()){try{const report=require('./catalogue-expansion-2026-12-16.json');if(now-Date.parse(report.checked)>7*86400000)return [];return report.failed.filter(x=>[101,150].includes(x.error)).map(x=>x.id);}catch{return [];}}
const programmeOK=x=>x&&typeof x.id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(x.id)&&typeof x.title==='string'&&Number.isFinite(x.seconds)&&x.seconds>0;
const unique=rows=>[...new Map(rows.filter(programmeOK).map(x=>[x.id,x])).values()];
function mergeArchive(handle,old,fresh,{invalidIds=[]}={}){
 const invalid=new Set(invalidIds), previous=unique(old||[]).filter(x=>!invalid.has(x.id));
 const next=[];
 const rolling=handle==='tvknewslink'||handle==='tokyomxnews9813';
 for(const x of unique(fresh||[])){if(invalid.has(x.id))continue;const peers=[...(rolling?[]:previous),...next].filter(p=>p.id!==x.id);if(require('./quality.cjs').acceptNew(x,peers,{minSeconds:rolling?120:180}))next.push(x);}
 if(next.length<2)return previous;
 if(handle==='tvknewslink'||handle==='tokyomxnews9813')return next.slice(0,limitFor(handle));
 return unique([...previous,...next]).slice(0,limitFor(handle));
}
module.exports={mergeArchive,limitFor,programmeOK,isProgrammeTitle,knownInvalidIds};

// Exclusive end of a publisher's availability window, expressed in UTC.
function withoutExpired(rows,now=Date.now()){return rows.filter(x=>!x.expires||Date.parse(x.expires)>now)}
module.exports.withoutExpired=withoutExpired;
