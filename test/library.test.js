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
