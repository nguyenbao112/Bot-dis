import test from 'node:test';
import assert from 'node:assert/strict';
import {control,parseTime} from '../src/controls.js';
import {MUSIC_ADMIN_ID} from '../src/core.js';
const player=()=>({currentTrack:{requestedBy:'a',duration:95000},upcomingTracks:[{},{}],previousTracks:[]});
test('timestamps',()=>{assert.equal(parseTime('1:30'),90000);assert.equal(parseTime('1:03:00'),3780000);assert.equal(parseTime('1:60'),null)});
test('seek',async()=>assert.match(await control({...player(),seek:t=>t===90000},'seek','1:30','a',true),/⏩/));
test('reject past end',async()=>assert.match(await control(player(),'seek','95','a',true),/❌/));
test('live',async()=>assert.match(await control({...player(),currentTrack:{isLive:true}},'replay','',MUSIC_ADMIN_ID,false),/❌/));
test('clear admin only',async()=>assert.match(await control(player(),'clear','','a',true),/🔒/));
test('voice check',async()=>assert.match(await control(player(),'shuffle','','a',false),/🔒/));
test('empty history',async()=>assert.match(await control(player(),'prev','','a',true),/❌/));
test('real ZiPlayer offline',async()=>{
 const {PlayerManager}=await import('ziplayer'); const manager=new PlayerManager();
 try{const p=await manager.create('123456789101112131');const run=(c,a='')=>control(p,c,a,MUSIC_ADMIN_ID,false);
 for(const id of ['a','b','c'])p.queue.add({id,title:id,url:'https://example.org/'+id,source:'mock',requestedBy:'a',duration:10000});
 const before=p.upcomingTracks.map(t=>t.id);assert(before.length>=2);await run('remove','1');assert.deepEqual(p.upcomingTracks.map(t=>t.id),before.slice(1));await run('loop','queue');await run('clear');assert.equal(p.upcomingTracks.length,0);
 }finally{await manager.destroy()}
});
