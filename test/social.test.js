import test from 'node:test';import assert from 'node:assert/strict';
import {card} from '../src/card.js';import {share} from '../src/share.js';import {libraryView} from '../src/library-ui.js';
test('PNG with escaped names',()=>assert.equal(card('<&',null,[],{lists:0,favs:0}).readUInt32BE(),0x89504e47));
test('owner-scoped revoke',async()=>{const calls=[];await share({query:async(q,a)=>{calls.push(a);return {rowCount:1}}},'me','revoke','chill');assert.deepEqual(calls[1],['me','chill'])});
test('invalid codes blocked and menu fits Discord',async()=>{assert.match((await share({query:async()=>{}},'me','open','bad')).text,/không hợp lệ/);assert.equal(libraryView({name:'abc',songs:[{title:'x',id:1}],page:2,more:true,text:'x'}).components.length,5)});
