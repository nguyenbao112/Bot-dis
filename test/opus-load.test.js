import {adapt} from '../src/opus-load.js';
import test from 'node:test';import assert from 'node:assert/strict';
test('only reduce complexity under correlated pressure, once per encoder',()=>{
 const calls=[],r={encoder:{encoder:{encoderCTL:(...a)=>calls.push(a)}}},load={gap:1059,late:301,throttled:11389};
 for(const sample of [{...load,throttled:0},{...load,late:20,gap:0}])assert.equal(adapt(r,sample,true),'default');
 assert.equal(adapt(r,load,false),'default');for(let i=0;i<2;i++)assert.equal(adapt(r,load,true),5);assert.deepEqual(calls,[[4010,5]]);
});
test('unsupported encoder does not interrupt playback',()=>{const load={throttled:500,late:200};assert.equal(adapt({},load,true),'default');assert.equal(adapt({encoder:{encoder:{encoderCTL(){throw Error()}}}},load,true),'unsupported')});
