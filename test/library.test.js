import test from 'node:test';
import assert from 'node:assert/strict';
import {library} from '../src/library.js';
test('library scopes reads and deletes by owner',async()=>{
 const shelf=library({query:async(sql,args)=>{
 if(!args)return {};
 assert.match(sql,/owner=\$1 AND id=\$2/);assert.deepEqual(args,['alice','12']);return {rows:[]};}});
 for(const op of ['play','remove'])assert.match((await shelf('alice',op+' 12')).text,/Không tìm/);
});
test('invalid save and missing database',async()=>{
 assert.match((await library(null)('a')).text,/PostgreSQL/);
 assert.match((await library({query:async()=>{}})('a','save')).text,/liên kết/);
});
import {libraryView} from '../src/library-ui.js';
test('private library pages, selection and confirmation',()=>{
 const ui=libraryView({text:'abc',songs:[{title:'Song',id:'23'}],page:2,name:'test',more:true});
 assert.equal(ui.components[2].components[0].options[0].value,'23');
 assert.equal(ui.components[4].components.length,5);
 assert.equal(libraryView({text:'?',confirm:'23'}).components[0].components[0].custom_id,'lib:remove 23');
});
test('playlist scoped to user, limited and optionally shuffled',async()=>{
 const calls=[];const fn=library({query:async(q,args)=>{if(args)calls.push([q,args]);return {rows:[{url:'https://example.org'}]}}});
 for(const op of ['all','mix'])assert.deepEqual((await fn('me',op+' chill')).batch,['https://example.org']);
 assert.deepEqual(calls[0][1],['me','chill']);assert.match(calls[0][0],/id DESC LIMIT 50/);assert.match(calls[1][0],/random\(\) LIMIT 50/);
});
