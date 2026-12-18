import {test} from 'node:test';
import assert from 'node:assert/strict';
import {unattended,cooldown} from '../src/smart.js';
import {syncMute} from '../src/mute.js';
test('30s uninterrupted vacancy, only in smart 24/7, resets on room change',()=>{
 const s={keep:true},f=(t,id='a',enabled=true)=>unattended(s,id,true,enabled,t);
 assert(!f(0));assert(!f(29999));assert(f(30000));assert(!f(32000,'b'));assert(!f(64000,'b',false));assert(!f(65000,'b'));s.keep=false;assert(!f(100000,'b'));
});
test('returning to server-muted room does not resume until unmuted',async()=>{
 const p={currentTrack:{},isPlaying:true,pause(){this.isPaused=true},resume(){this.isPaused=false}};
 const events=[];for(const [empty,mute] of [[true,false],[true,true],[false,true],[false,false]])await syncMute(p,empty||mute,v=>events.push(v));assert.deepEqual(events,[true,false]);
});
test('cooldowns isolate guild, user and action',()=>{
 const f=cooldown();assert.equal(f('a','b','play',0),0);assert.equal(f('a','b','play',1),3);assert(!f('a','c','play',1));assert(!f('c','b','play',1));assert(!f('a','b','search',1));assert(!f('a','b','play',3000));
});
