import test from 'node:test';
import assert from 'node:assert/strict';
import {guide} from '../src/help.js';
import {commands} from '../src/hybrid.js';
test('help covers each slash command once',()=>{const names=[];for(let n=1;n<8;n++){const page=JSON.parse(JSON.stringify(guide('123',n)));assert(page.embeds[0].fields.length<=5);names.push(...page.embeds[0].fields.map(f=>f.name.slice(1)));}assert.deepEqual(names.sort(),commands.map(c=>c.name).sort())});
import {syncIcons,helpKeys} from '../src/icons.js';
test('8 unique Luna menu icons',async()=>{let id=123456789101112131n;await syncIcons({fetch:async()=>[],create:async()=>({id:String(id++)})});const options=guide('123').components[0].toJSON().components[0].options;assert.deepEqual(options.map(o=>o.emoji.name),helpKeys.map(k=>'bd_luna_'+k));assert.equal(new Set(options.map(o=>o.emoji.id)).size,8)});
