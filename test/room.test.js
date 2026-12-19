import test from 'node:test';import assert from 'node:assert/strict';
import {followRoom,roomBlock} from '../src/room.js';
function setup(){
 const state={room:'A',caller:'B',valid:true},calls=[];
 const p={connection:{state:{status:'ready'},joinConfig:{channelId:'A'}},async disconnect(opts){assert.ok(opts.silent);calls.push('release');this.connection=null},async connect(target){calls.push(target.id);state.room=target.id;return {}}};
 const target={id:'B',joinable:true,speakable:true};
 return {p,state,calls,target,run:()=>followRoom(p,target,()=>state,()=>calls.push('watch'))};
}
test('idle bot follows caller without reusing old connection',async()=>{const x=setup();await x.run();assert.deepEqual(x.calls,['release','B','watch'])});
test('active, paused, loading, queued and 24/7 rooms protected',()=>{for(const p of [{isPlaying:true},{isPaused:true},{currentTrack:{}},{upcomingTracks:[{}]}])assert.ok(roomBlock(p,'A','B',false));assert.ok(roomBlock({},'A','B',true));assert.equal(roomBlock({},'A','A',true),null)});
test('recheck before moving; never detach when no permission',async()=>{for(const mutate of [x=>x.state.keep=true,x=>x.state.caller='C',x=>x.target.speakable=false,x=>x.p.isPlaying=true]){const x=setup();mutate(x);await assert.rejects(x.run());assert.deepEqual(x.calls,[])}});
test('fail closed on wrong Discord room and reuse matching connection',async()=>{const x=setup();x.p.connect=async()=>({});await assert.rejects(x.run(),/xác nhận/);const y=setup();y.state.caller=y.target.id='A';await y.run();assert.deepEqual(y.calls,[])});
