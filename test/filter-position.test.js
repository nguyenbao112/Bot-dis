import test from 'node:test';import assert from 'node:assert/strict';import {filter} from '../src/audio.js';
function setup(){const calls=[];const f={activeFilters:[],getAvailableFilters:()=>[{name:'bassboost'},{name:'lofi'}],hasFilter:n=>f.activeFilters.some(x=>x.name===n),getFilterString:()=>f.activeFilters.length};return {calls,filter:f,currentTrack:{},getTime:()=>({current:83400}),refreshPlayerResource(ms){calls.push(ms);return true}}}
test('enable, replace, reset at 1:23.4; matching effect is noop',async()=>{const p=setup();for(const n of ['bass','bass','lofi','original'])await filter(p,n);assert.deepEqual(p.calls,[83400,83400,83400]);assert.deepEqual(p.filter.activeFilters,[])});
test('freeze playback position during filter refresh, then resume',async()=>{
 const p=setup(),calls=[];let position=83400;p.isPlaying=true;p.isPaused=false;
 p.pause=async()=>{calls.push('pause');p.isPaused=true;position=84600;return true};
 p.getTime=()=>({current:position});
 p.refreshPlayerResource=async ms=>{calls.push(ms);assert.equal(p.isPaused,true);position=99000;return true};
 p.resume=async()=>{calls.push('resume');p.isPaused=false;return true};
 assert.match(await filter(p,'bass'),/bass/);assert.deepEqual(calls,['pause',84600,'resume']);assert.equal(p.isPaused,false);
});
test('do not report a resume failure when playback starts shortly after the resume call',async()=>{
 const p=setup();p.isPlaying=true;p.isPaused=false;
 p.pause=async()=>{p.isPaused=true;return true};p.resume=async()=>{setTimeout(()=>{p.isPaused=false;p.isPlaying=true},40);return false};
 p.refreshPlayerResource=async()=>true;
 const message=await filter(p,'bass');assert.match(message,/bass/);assert.doesNotMatch(message,/không phát lại/);
});
test('rollback and live guard',async()=>{const p=setup();p.refreshPlayerResource=()=>false;assert.match(await filter(p,'bass'),/❌/);assert.deepEqual(p.filter.activeFilters,[]);p.currentTrack.isLive=true;assert.match(await filter(p,'bass'),/livestream/)});
test('studio switches retain offset and reset without stacking',async()=>{const p=setup();for(const key of ['crystal','deep','safe']){await filter(p,key);assert.equal(p.filter.activeFilters.length,1);assert.equal(p.filter.activeFilters[0].name,key)}await filter(p,'original');assert.equal(p.filter.activeFilters.length,0);assert.deepEqual(p.calls,[83400,83400,83400,83400])});
