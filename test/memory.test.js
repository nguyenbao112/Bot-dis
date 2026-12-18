import test from 'node:test';
import assert from 'node:assert/strict';
import {memory,capture,ended,snapshot} from '../src/memory.js';
test('remember music independent of setup',async()=>{let rows=[];const db={query:async(sql,v)=>{if(v)rows=[{guild_id:v[0],data:JSON.parse(v[1])}];return {rows}}};const a=memory(db);await a.load();await a.save('1',{voice:'2',keep:true});await a.save('1',{volume:0});const b=memory(db);await b.load();assert.deepEqual(b.rows.get('1'),{voice:'2',keep:true,volume:0})});
test('track snapshot excludes stream metadata',()=>assert(!snapshot({url:'https://example.com',metadata:{}}).metadata));
test('end card',()=>assert.match(ended('song',true).embeds[0].footer.text,/24\/7/));
test('snapshot preferences',()=>{const data=capture({filter:{hasFilter:k=>k==='lofi'},queue:{getLoopMode:()=> 'queue'},autoPlay:()=>true,getTime:()=>({current:31999}),upcomingTracks:[]});assert.equal(data.eq,'lofi');assert.equal(data.position,30000)});
