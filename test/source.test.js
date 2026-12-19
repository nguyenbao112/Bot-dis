import test from 'node:test';import assert from 'node:assert/strict';
import {route,sources,sourceChoice,sourceCommand} from '../src/source.js';import {searchMusic} from '../src/match.js';import {protectVideo} from '../src/youtube.js';
test('shortcuts override once, direct links take precedence',()=>{
 for(const [cmd,text,key] of [['play','YT Lạc trôi','youtube'],['p','sc Lạc trôi','soundcloud'],['yt','Lạc trôi','youtube'],['scplay','Lạc trôi','soundcloud'],['play','Lạc trôi',undefined]])assert.deepEqual(route(cmd,text),{q:'Lạc trôi',mode:key});
 for(const url of ['https://youtu.be/rFbbOWBNqqE','https://soundcloud.com/a/b','spotify:track:123'])assert.deepEqual(route('play','yt '+url),{q:url,mode:'direct'});
});
test('account preferences survive reload independently',async()=>{
 const rows=new Map(),pool={async query(sql,args){if(!args)return {};if(sql.startsWith('INSERT'))rows.set(...args);return {rows:[{mode:rows.get(args[0])}]}}};
 const s=sources(pool);await s.save('1','youtube');assert.equal(await sources(pool).get('1'),'youtube');assert.equal(await s.get('2'),'ask');await assert.rejects(s.save('1','invalid'));assert.equal(await sourceChoice({author:{id:'1'}},s),'youtube');
});
test('owner can remember or choose once; other users denied',async()=>{
 for(const save of [true,false]){
 const values=[],clicks=save?['remember','youtube']:['soundcloud'];let denied=false;
 const panel={edit:async()=>{},delete:async()=>{},awaitMessageComponent:async({filter})=>{const click={customId:'src:'+clicks.shift(),user:{id:'1'},update:async()=>{},deferUpdate:async()=>{}};assert.equal(filter({...click,user:{id:'2'},reply:async()=>{denied=true}}),false);assert.ok(filter(click));return click}};
 const store={get:async()=> 'ask',save:async(...a)=>values.push(a)};assert.equal(await sourceChoice({author:{id:'1'},reply:async()=>panel},store),save?'youtube':'soundcloud');assert.ok(denied);assert.deepEqual(values,save?[['1','youtube']]:[]);
 }
});
test('timeout cancels instead of defaulting to SoundCloud',async()=>{const panel={awaitMessageComponent:async()=>{throw Error()},edit:async()=>{},delete:async()=>{}};assert.equal(await sourceChoice({author:{id:'3'},reply:async()=>panel},sources(null)),null)});
test('strict provider excludes mismatched results and fallback',async()=>{
 const p={search:async(q,o)=>({tracks:[{source:'soundcloud'},{source:'youtube',url:'https://youtu.be/rFbbOWBNqqE'}]})};for(const opt of [true,'youtube'])assert.deepEqual((await searchMusic(p,'abc','1',opt)).tracks.map(t=>t.source),[opt===true?'soundcloud':'youtube']);
 const yt=protectVideo({getFallback:()=>1},true);assert.equal(await yt.getFallback({source:'soundcloud'}),null);assert.equal(await yt.getFallback({source:'spotify'}),1);
});
test('DB offline never claims settings persisted',async()=>{assert.match(await sourceCommand({author:{id:'u'},reply:x=>x},sources(null),'auto'),/PostgreSQL/)});
