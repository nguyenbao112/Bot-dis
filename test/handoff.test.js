import {connectSaved,handoff,errorTag} from '../src/handoff.js';
import test from 'node:test';import assert from 'node:assert/strict';
function setup(){const calls=[];return {calls,player:{connect:async()=>{calls.push('join');throw Error('timeout')}},channel:{joinable:true,id:'a',guild:{members:{me:{voice:{}}}}},valid:()=>true,mark:()=>{},sleep:async ms=>calls.push(ms)}}
test('retry initial timeout then connect',async()=>{const x=setup();x.sleep=async()=>{x.player.connect=async()=>42};assert.equal(await connectSaved(x),42)});
test('bounded backoff',async()=>{const x=setup();await assert.rejects(connectSaved(x));assert.deepEqual(x.calls,['join',4000,'join',10000,'join'])});
test('cancel on leave, move, permissions or 24/7 off',async()=>{for(const key of ['leave','move','deny']){const x=setup();x.sleep=async()=>{if(key==='leave')x.valid=()=>false;else if(key==='move')x.channel.guild.members.me.voice.channelId='b';else x.channel.joinable=false};assert.equal(await connectSaved({...x,valid:()=>x.valid()}),null);assert.equal(x.calls.length,1)}});
test('no retry after 4014',async()=>{const x=setup();x.player.connection={state:{closeCode:4014}};await assert.rejects(connectSaved(x));assert.equal(x.calls.length,1)});
test('silent handoff and no credentials in logs',()=>{let value;handoff({connection:{state:{status:'ready'},destroy:x=>value=x}});assert.equal(value,false);assert(!errorTag(Error('private URL')).includes('private'))});
import {savedRoom} from '../src/handoff.js';
test('cold guild then missing channel cache recovered via Discord',async()=>{
 const room={guildId:'g',isVoiceBased:()=>true,joinable:true};let n=0;
 const guild={members:{me:{}},channels:{cache:new Map(),fetch:async()=>{if(!n++)throw Error('timeout');return room}}};
 const cache=new Map();assert.equal(await savedRoom({guilds:{cache}},'g','v',()=>true,()=>{},async()=>cache.set('g',guild)),room);
});
test('never guess a missing room or join after cancellation',async()=>{
 const marks=[];assert.equal(await savedRoom({},'g',null,()=>true,x=>marks.push(x)),null);assert.deepEqual(marks,['missing-room']);
 let active=true;assert.equal(await savedRoom({guilds:{cache:new Map()}},'g','v',()=>active,()=>{},async()=>{active=false}),null);
});
