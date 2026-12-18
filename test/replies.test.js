import test from 'node:test';
import assert from 'node:assert/strict';
import {lunaText,syncIcons} from '../src/icons.js';
test('Luna replies fall back, then replace prefix only',async()=>{
 assert.equal(lunaText('✅ OK'),'✅ OK');
 await syncIcons({fetch:async()=>[],create:async()=>({id:'123456789123456789'})});
 assert.equal(lunaText('🎶 song ✅'),'<:bd_luna_add:123456789123456789> song ✅');
});
