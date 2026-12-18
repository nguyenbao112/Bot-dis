import test from 'node:test';
import assert from 'node:assert/strict';
import {findSongs,choose,suggest} from '../src/search.js';
test('search isolates results and resolves source-filtered selection',async()=>{
 const p={search:async(q,{plugin})=>({tracks:[{source:plugin,title:'Love '+plugin,url:'https://example.org/'+plugin}]})};
 const msg={id:'1',guildId:'g',author:{id:'u'}};
 const view=await findSongs(p,msg,'Love');assert.equal(view.components[0].components[0].options.length,2);
 const i={customId:'find:1:youtube',user:{id:'u'},guildId:'g'};
 const option=choose(i).view.components[0].components[0].options[0];
 assert.equal(choose({...i,customId:'find:1:pick',values:[option.value]}).url,'https://example.org/youtube');
 assert.ok(choose({...i,user:{id:'v'}}).error);assert.equal(suggest('g','v','love').length,0);assert.equal(suggest('g','u','love').length,2);
});
