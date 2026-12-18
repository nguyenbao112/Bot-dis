import test from 'node:test';import assert from 'node:assert/strict';import {recordAudio,audioReport} from '../src/diagnostics.js';
test('ping shows recent peaks only for this session; expires even when idle',()=>{
 const a={};recordAudio(a,{gap:1059,late:301,miss:2,bursts:1,complexity:5},0);recordAudio(a,{gap:0,late:0,miss:1,bursts:1,complexity:5},5000);
 assert.match(audioReport(a,5001),/1059 ms.*301 ms\nThiếu 3 gói · 2 đợt · Opus 5/);assert.equal(audioReport({},5001),null);assert.doesNotMatch(audioReport(a,60000),/1059/);assert.equal(audioReport(a,65000),null);
});
