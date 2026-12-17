import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanup,lifetime} from '../src/cleanup.js';
test('reply TTL',()=>{assert.equal(lifetime('help'),120000);assert.equal(lifetime('play','❌ lỗi'),20000);assert.equal(lifetime('skip'),60000)});
test('edit replaces loading timer',async()=>{let n=0;const jobs=new Map(),expire=cleanup((fn,t)=>{jobs.set(t,fn);return t},t=>jobs.delete(t));const m={id:'1',delete:()=>n++};expire(m,'play','🔎');expire(m,'play','🎶');assert.deepEqual([...jobs.keys()],[60000]);await jobs.get(60000)();assert.equal(n,1)});
test('skip private responses and use slash webhook for public',async()=>{let fn,deleted=false;const expire=cleanup(f=>fn=f);expire({id:'a',flags:{has:()=>true}},'help','',()=>{});assert(!fn);expire({id:'b'},'play','',()=>deleted=true);await fn();assert(deleted)});
