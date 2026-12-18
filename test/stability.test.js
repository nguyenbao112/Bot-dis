import test from 'node:test';
import assert from 'node:assert/strict';
import {underLoad,interval,guardYouTube} from '../src/stability.js';
import {boards} from '../src/board.js';
import {stopPlayback} from '../src/stop.js';
test('reduce refresh only under pressure',()=>{assert(underLoad(0,20,350));assert(!underLoad(0,30,'?'));assert.equal(interval({pressureUntil:20},10),4000);assert.equal(interval({pressureUntil:20},21),2000)});
test('cooldown on 403 then retry',async()=>{let now=0,n=0;const plugin=guardYouTube({getStream:async()=>{n++;if(n===1)throw Error('HTTP 403');return 'ok'}},()=>now);await assert.rejects(plugin.getStream({}));await assert.rejects(plugin.getStream({}));assert.equal(n,1);now=30001;assert.equal(await plugin.getStream({}),'ok')});
test('reuse board in same guild and channel, restore idle after stop',async()=>{
 const rows=new Map(),store={rows,save:async(id,v)=>rows.set(id,v)};let sends=0,idle=0,deleted=0;
 const m={id:'1',edit:async()=>idle++,delete:async()=>deleted++};
 const c={id:'2',guildId:'3',send:async()=>{sends++;return m},messages:{edit:async()=>m}};
 const b=boards({channels:{cache:new Map([['2',c]])}},store);
 await b.enable('3',c);assert.equal(b.channel('3'),c);assert.equal(b.channel('4'),null);await b.show('3',c,{});assert.equal(sends,1);await b.idle('3',m);assert.equal(idle,1);
 let expire;m.channel={send:async()=>({delete:async()=>{}})};await stopPlayback({guildId:'3',stop:async()=>true},new Map([['3',{fixed:true,message:m}]]),()=>{},'1',false,fn=>{expire=fn;return 1});await expire();assert.equal(deleted,0);
});
