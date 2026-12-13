import {test} from 'node:test';
import assert from 'node:assert/strict';
import {enqueue,mergeMarks,remoteJournal} from '../src/sync.ts';
const a={chapter:9,series:4,panel:1,position:0.21314};
test('Senkron sırasında eklenen ve kaldırılan sahneler',()=>{
const queue=enqueue([],a,false,90);
assert.deepEqual(mergeMarks({marks:[]},queue,[a]),[a]);
const removed=enqueue(queue,a,true,91);
assert.equal(removed.length,1);
assert.deepEqual(mergeMarks({marks:[{bolum:9,konum:2131,seri_id:4,sayfa_sayisi:5}]},removed,[]),[]);
});
test('Yanıt beklerken okunan süre ve hedef kaybolmaz',()=>{
 const r=remoteJournal({times:[{gun:'g',saniye:110}],chapters:[{gun:'g',bolum_id:1}],donem:{hafta:60,ay:100}},{days:{g:{seconds:38,chapters:[1,2]}},seen:0},{g:8},{hafta:50,ay:120});
 assert.equal(r.week,50);assert.deepEqual(r.days.g,{seconds:118,chapters:[1,2]});
});