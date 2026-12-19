import test from 'node:test';
import assert from 'node:assert/strict';
import {guide} from '../src/help.js';
import {commands} from '../src/hybrid.js';
test('help frames all 39 slash commands and prefix examples',()=>{
 const names=[];
 for(const n of [1,2,3,4,5,6,7,8,11]){
   const {description}=guide('123',n).embeds[0].toJSON();
   const entries=[...description.matchAll(/^`\/(\w+)`  [^\n]+$/gm)];
   assert(entries.length>0 && entries.length<=5);
   for(const [,cmd] of entries){
    const data=guide('123',n,cmd);const body=data.embeds[0].toJSON().description;
    assert.ok(body.includes('/'+cmd)&&!body.includes('undefined'));
    if(!['setup','settings'].includes(cmd))assert.ok(body.includes('B.'));
    assert.equal(data.components[1].toJSON().components[0].options[0].value,'back');
   }
   names.push(...entries.map(m=>m[1]));
 }
 assert.deepEqual(names.sort(),commands.map(c=>c.name).sort());
});
import {syncIcons,helpKeys} from '../src/icons.js';
test('12 unique Luna menu icons',async()=>{let id=123456789101112131n;await syncIcons({fetch:async()=>[],create:async()=>({id:String(id++)})});const options=guide('123').components[0].toJSON().components[0].options;assert.deepEqual(options.map(o=>o.emoji.name),helpKeys.map(k=>'bd_luna_'+k));assert.equal(new Set(options.map(o=>o.emoji.id)).size,12)});
test('all help topics are discoverable on mobile',()=>{
 const menu=guide('1').components[0].toJSON().components[0];
 for(const o of menu.options){assert.ok(o.description.length<=100);assert.ok(guide('1',+o.value).embeds[0].toJSON().description.length<300)}
 assert.match(guide('1',8).embeds[0].data.description,/Phát ngẫu nhiên/);
});
