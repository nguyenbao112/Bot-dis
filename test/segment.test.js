import test from 'node:test';import assert from 'node:assert/strict';
import {segment,segmentLabel,cancelSegment} from '../src/segment.js';import {control,parseTime} from '../src/controls.js';
const player=()=>({currentTrack:{duration:95000,requestedBy:'x'},upcomingTracks:[],isPlaying:true,getTime:()=>({current:90000}),calls:[],seek(n){this.calls.push(n);return true}});
test('loop only same playing track',async()=>{const p=player();let step;await segment(p,'0:45 1:30',parseTime,f=>({unref(){step=f}}));await step();p.isPaused=true;await step();p.currentTrack={};p.isPaused=false;await step();assert.deepEqual(p.calls,[45000,45000]);assert.equal(segmentLabel(p),null)});
test('manual stop and invalid boundaries',async()=>{const p=player();for(const x of ['0 4','2 100','bad 25','5 3'])await segment(p,x,parseTime);assert.deepEqual(p.calls,[]);await control(p,'abrepeat','1 30','x',true);assert(segmentLabel(p));cancelSegment(p);assert(!segmentLabel(p))});
test('permissions and livestream',async()=>{const p=player();await control(p,'abrepeat','1 30','z',true);p.currentTrack.isLive=true;await control(p,'abrepeat','1 30','x',true);assert.deepEqual(p.calls,[])});
