'use strict';
const assert=require('node:assert/strict'),{mergeArchive,limitFor}=require('./archive-policy.cjs');
const item=(id,title=id)=>({id:id.repeat(11),title,seconds:300});
const a=item('a'),b=item('b'),c=item('c');
assert.deepEqual(mergeArchive('BSAsahi',[a,b],[item('a','new title'),c]),[item('a','new title'),b,c]);
assert.deepEqual(mergeArchive('BSAsahi',[a,b],[c]),[a,b]);
assert.deepEqual(mergeArchive('BSAsahi',[a,b],[a,c],{invalidIds:[b.id]}),[a,c]);
assert.deepEqual(mergeArchive('tvknewslink',[a,b],[b,c]),[b,c]);
assert.deepEqual(mergeArchive('tokyomxnews9813',[a,b],[]),[a,b]);
assert.equal(limitFor('toei_jidaigeki'),250);
console.log('PASS archive retention, deduplication, explicit removal, news freshness and caps');
const deep=Array.from({length:680},(_,i)=>({id:String(i).padStart(11,'0'),seconds:181,title:'Archive '+i}));
assert.deepEqual(mergeArchive('BSAsahi',deep,[a,b]),[...deep,a,b]);
console.log('PASS deep BS Asahi catalogue survives refresh');

const {withoutExpired}=require('./archive-policy.cjs');
const timed={...b,expires:'2027-02-28T15:00:00Z'};
assert.deepEqual(withoutExpired([a,timed],Date.parse(timed.expires)-1),[a,timed]);
assert.deepEqual(withoutExpired([a,timed],Date.parse(timed.expires)),[a]);

const duplicate={...a,id:'z'.repeat(11)};
assert.deepEqual(mergeArchive('BSAsahi',[a,b],[duplicate,c,b]),[a,b,c]);
assert.deepEqual(mergeArchive('tvknewslink',[a,b],[{...c,title:'Trailer'},b]),[a,b]);
console.log('PASS quality gate preserves archive and rejects duplicate titles');
