import test from 'node:test';import assert from 'node:assert/strict';
import {followRoom,roomBlock,retryDisposedConnect} from '../src/room.js';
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
function disposed(){const e=new Error('Bus was disposed while awaiting reply to "connection.connect"');e.name='BusRequestError';e.reason='disposed';e.inputType='connection.connect';return e}
test('rebuild stale player and retry disposed voice connect exactly once',async()=>{let attempts=0,resets=0;const result=await retryDisposedConnect(async()=>{if(++attempts===1)throw disposed();return 'ready'},async()=>resets++);assert.equal(result,'ready');assert.equal(attempts,2);assert.equal(resets,1)});
test('never retries room/user errors and propagates retry failure',async()=>{let resets=0;const room=new Error('wrong room');await assert.rejects(retryDisposedConnect(async()=>{throw room},async()=>resets++),e=>e===room);assert.equal(resets,0);let n=0;await assert.rejects(retryDisposedConnect(async()=>{n++;throw disposed()},async()=>resets++),/Bus was disposed/);assert.equal(n,2);assert.equal(resets,1)});
