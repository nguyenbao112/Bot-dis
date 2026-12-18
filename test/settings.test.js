import test from 'node:test';
import assert from 'node:assert/strict';
import {loadSettings,saveSetting,database} from '../src/settings.js';
test('settings survive reload, preserve snowflakes',async()=>{const map=new Map(),db={async query(sql,args){if(args)map.set(args[0],JSON.parse(args[1]));return {rows:[...map].map(([guild_id,config])=>({guild_id,config}))}}};const cfg={channel:'1234567891012345678',requests:true,prefix:false,slash:true};await saveSetting(db,'1',cfg);await saveSetting(db,'2',{requests:false});assert.deepEqual((await loadSettings(db))['1'],cfg)});
test('failed save rejects',()=>assert.rejects(saveSetting({query:async()=>{throw Error('offline')}},'1',{})));
test('optional DB',async()=>assert.equal(await database(''),null));
