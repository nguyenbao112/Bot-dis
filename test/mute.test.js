import test from 'node:test';
import assert from 'node:assert/strict';
import {syncMute} from '../src/mute.js';
const player=()=>({currentTrack:{},isPlaying:true,isPaused:false,pause(){this.isPaused=true},resume(){this.isPaused=false}});
test('fast mute + unmute and repeated event',async()=>{const p=player(),log=[];await Promise.all([true,true,false,false].map(x=>syncMute(p,x,y=>log.push(y))));assert.deepEqual(log,[true,false]);assert(!p.isPaused)});
test('manual pause stays paused',async()=>{const p=player();p.pause();await syncMute(p,true,assert.fail);await syncMute(p,false,assert.fail);assert(p.isPaused)});
test('never resume different track',async()=>{const p=player();await syncMute(p,true,()=>{});p.currentTrack={};await syncMute(p,false,assert.fail)});
test('idle',async()=>{const p=player();p.currentTrack=null;await syncMute(p,true,assert.fail)});
