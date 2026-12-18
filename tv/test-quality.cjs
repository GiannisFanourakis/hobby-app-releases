'use strict';
const assert=require('node:assert/strict');
const {assess,acceptNew,audit}=require('./quality.cjs');
const p={id:'abcdefghijk',title:'\u65e5\u672c\u306e\u65c5 1',seconds:1200};
assert.equal(assess(p).audioLanguage,'unverified');
assert.equal(assess(p).japaneseMetadata,true);
assert.equal(acceptNew(p,[]),true);
assert.equal(acceptNew({...p,id:'abcdefghij2'},[p]),false);
assert.equal(acceptNew({...p,id:'abcdefghij2',title:p.title+'2'},[p]),true);
assert.equal(acceptNew({...p,title:'Trailer'},[]),false);
assert.equal(acceptNew({...p,seconds:20},[]),false);
assert.equal(audit(require('./channels.json')).length,17);
console.log('PASS quality policy and 17-channel audit');


const {language}=require('./quality.cjs');
assert.equal(language({...p,topic:'rail',caption:true}),'unverified');
assert.equal(language({defaultAudioLanguage:'ja-JP'}),'japaneseAudio');
assert.equal(language({defaultAudioLanguage:'en',subtitleLanguages:['ja']}),'japaneseSubtitles');
assert.equal(language({defaultAudioLanguage:'zxx'}),'noSpeech');
assert.equal(language({defaultAudioLanguage:'en',title:p.title}),'unverified');
for(const row of audit(require('./channels.json')))assert.equal(Object.values(row.languages).reduce((a,b)=>a+b),row.count);
