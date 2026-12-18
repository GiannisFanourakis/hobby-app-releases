'use strict';
const normalize=t=>String(t||'').normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\p{S}]/gu,'');
function assess(p){
 const title=String(p.title||'');
 const valid=/^[\w-]{11}$/.test(p.id||'')&&Number.isFinite(p.seconds)&&p.seconds>0&&!!normalize(title);
 const preview=/(?:\btrailer\b|\bteaser\b|#shorts|\u4e88\u544a\u7de8|\u7279\u5831)/iu.test(title);
 const japaneseMetadata=/[\u3040-\u30ff]/u.test(title);
 return {valid,preview,japaneseMetadata,audioLanguage:'unverified',score:valid&&!preview?60+(japaneseMetadata?15:0)+(p.seconds>=600?10:0):0};
}
function acceptNew(p,existing,{minSeconds=180}={}){
 const q=assess(p);
 return q.valid&&!q.preview&&p.seconds>=minSeconds&&!existing.some(x=>x.id===p.id||(normalize(x.title)===normalize(p.title)&&Math.abs(x.seconds-p.seconds)<=10));
}
function audit(catalog){return catalog.channels.map(c=>{
 const rows=c.programmes||c.fallbackProgrammes||[],seen=new Set(),titles=new Map();
 let duplicateIds=0,similarTitles=0,invalid=0,previews=0,japaneseMetadata=0;
 for(const p of rows){const q=assess(p);if(!q.valid)invalid++;if(q.preview)previews++;if(q.japaneseMetadata)japaneseMetadata++;if(seen.has(p.id))duplicateIds++;seen.add(p.id);const k=normalize(p.title),prior=titles.get(k)||[];if(prior.some(x=>Math.abs(x-p.seconds)<=10))similarTitles++;prior.push(p.seconds);titles.set(k,prior);}
 return {channel:c.number,kind:c.kind,count:rows.length,hours:Math.round(rows.reduce((s,p)=>s+(Number(p.seconds)||0),0)/36)/100,duplicateIds,similarTitles,invalid,previews,japaneseMetadata,audioLanguage:'unverified'};
});}
module.exports={assess,acceptNew,audit};
if(require.main===module)console.log(JSON.stringify({checked:new Date().toISOString(),channels:audit(require('./channels.json'))},null,2));

