import test from 'node:test';
import assert from 'node:assert/strict';
import {personal,summary} from '../src/personal.js';
import {libraryView} from '../src/library-ui.js';
test('recent history defaults off, writes never create an opt-in',async()=>{
 const calls=[];const store=personal({query:async(q,args)=>{calls.push([q,args]);return {rows:[]}}});
 const id='123456789012345678';assert.equal((await store.view(id,'recent')).recent,'off');
 await store.record({requestedBy:id,url:'https://example.org/a'});
 assert.match(calls.at(-1)[0],/UPDATE luna_recent.*songs - 99.*owner=\$1/);assert.equal(calls.at(-1)[1][0],id);assert.ok(!calls.some(([q])=>q.includes('INSERT')));
});
test('top songs use URL, case folded artists and ten latest starts',()=>{
 const r=summary(Array.from({length:12},(_,i)=>({url:String(i%2),title:'Bài '+i,artist:i%2?'Luna':'luna'})));
 assert.match(r.text,/luna · 12 lượt/);assert.match(r.text,/Bài 0 · 6 lượt/);assert.doesNotMatch(r.text,/11\. Bài/);
 assert.equal(libraryView(r).components[0].components[1].custom_id,'lib:forget');
});
