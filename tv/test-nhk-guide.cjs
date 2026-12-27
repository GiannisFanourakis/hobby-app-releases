'use strict';
const assert=require('node:assert/strict');
const {parseGuide}=require('./nhk-guide.cjs');
const now=Date.parse('2026-12-31T12:00:00+09:00');
const days=[
 {label:'12月31日（木）',cells:[
  {minute:0,until:1380,shown:'00:00',title:'前の番組'},
  {minute:1380,until:1440,shown:'23:00',after:'（00:40）',title:'年越し'}
 ]},
 {label:'1月1日（金）',cells:[
  {minute:0,until:40,before:'（23:00）',title:'年越し'},
  {minute:40,until:1440,shown:'00:40',title:'次の番組'}
 ]}
];
const {entries}=parseGuide(days,now);
assert.equal(entries.length,3);
assert.equal(entries[1].start,Date.parse('2026-12-31T14:00:00Z'));
assert.equal(entries[1].end,Date.parse('2026-12-31T15:40:00Z'));
assert.equal(entries[1].end,entries[2].start);
assert.throws(()=>parseGuide(days,now+2*86400000));
assert.throws(()=>parseGuide([...days,{label:'1月2日（月）',cells:[]}],now));
days[1].cells[0].before='（22:00）';
assert.throws(()=>parseGuide(days,now));
console.log('PASS NHK calendar rollover, overnight merges, stale and overlapping schedules');
