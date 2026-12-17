import test from 'node:test';
import assert from 'node:assert/strict';
import {guildQueue,eventGuard,canControl,MUSIC_ADMIN_ID} from '../src/core.js';
test('permissions',()=>{const t={requestedBy:'a'}; assert(canControl(t,MUSIC_ADMIN_ID));assert(canControl(t,'a'));assert(!canControl(t,'b'));assert(!canControl(null,MUSIC_ADMIN_ID));});
test('event TTL',()=>{const accept=eventGuard(2,10);assert(accept('a',0));assert(!accept('a',9));assert(accept('a',10));});
test('bounded events',()=>{const accept=eventGuard(1);accept('a');accept('b');assert(accept('a'));});
test('FIFO and independent guilds',async()=>{const run=guildQueue(),log=[];let release;const gate=new Promise(r=>release=r);const a=run('a',async()=>{await gate;log.push(1)});const b=run('a',()=>log.push(2));await run('b',()=>log.push(0));assert.deepEqual(log,[0]);release();await Promise.all([a,b]);assert.deepEqual(log,[0,1,2]);});
test('queue survives rejection',async()=>{const run=guildQueue();const a=run('a',()=>{throw Error('failed')});const b=run('a',()=>42);await assert.rejects(a);assert.equal(await b,42)});
