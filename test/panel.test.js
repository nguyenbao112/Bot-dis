import test from 'node:test';
import assert from 'node:assert/strict';
import {panel,progress,action} from '../src/panel.js';
import {PlayerManager} from 'ziplayer';
import {MUSIC_ADMIN_ID} from '../src/core.js';
test('clamp progress',()=>assert.match(progress(80000,60000),/1:00 .*● 1:00/));
test('unknown duration',()=>assert(!progress(0,0).includes('NaN')));
test('panel with real offline player',async()=>{const m=new PlayerManager();try{const p=await m.create('123456789101112131');const out=JSON.parse(JSON.stringify(panel(p,{title:'Test',duration:60000},'a',true)));assert.deepEqual(out.components.map(r=>r.components.length),[5,5,4,1]);assert.match(out.embeds[0].description,/24\/7 ✓/);assert(!out.embeds[0].fields?.length)}finally{await m.destroy()}});
const event=id=>({customId:'up',user:{id},guild:{members:{me:{voice:{channelId:'a'}},cache:new Map()}}});
test('deny stranger',async()=>assert.match(await action({currentTrack:{requestedBy:'owner'}},event('x')),/🔒/));
test('admin volume cap',async()=>{let v;await action({volume:195,setVolume:n=>v=n},event(MUSIC_ADMIN_ID));assert.equal(v,200)});
test('queue read only',async()=>assert.equal(await action({upcomingTracks:[{title:'Test'}]},{user:{id:'x'},customId:'queue'}),'1. Test'));
test('seek back clamps to zero',async()=>{let ms;await action({currentTrack:{duration:90000},getTime:()=>({current:4000}),seek:v=>ms=v},{...event(MUSIC_ADMIN_ID),customId:'back'});assert.equal(ms,0)});
test('live seek blocked',async()=>assert.match(await action({currentTrack:{isLive:true},getTime:()=>({current:4000})},{...event(MUSIC_ADMIN_ID),customId:'forward'}),/Không/));
test('application icons reused',async()=>{const {syncIcons,icon}=await import('../src/icons.js');const all=[];const api={fetch:async()=>all,create:async({name})=>{const item={name,id:String(123456789101112131n+BigInt(all.length))};all.push(item);return item}};await syncIcons(api);await syncIcons(api);assert.equal(all.length,34);assert(icon('pause').id);assert.equal(icon('back').name,'bd_luna_back_v2');assert.equal(icon('forward').name,'bd_luna_forward_v2')});
test('compact mobile timestamps',()=>{assert.equal(progress(21000,308000),'`0:21 ━●─────── 5:08`');assert.equal(progress(40000,308000).length,progress(600000,900000).length)});
test('mini supports all themes and expansion',async()=>{
 const {themes}=await import('../src/panel.js');const m=new PlayerManager();
 try{const p=await m.create('123456789101112131');for(const [theme,color] of Object.entries(themes)){
 const draw=open=>JSON.parse(JSON.stringify(panel(p,{title:'Test',isLive:true},'a',true,{theme,mini:true,open})));
 const mini=draw(false);assert.equal(mini.embeds[0].color,color);assert.equal(mini.components.length,1);assert.deepEqual(mini.components[0].components.map(b=>b.custom_id),['prev','toggle','skip','heart','expand']);assert.equal(draw(true).components[2].components[2].custom_id,'collapse');
 }}finally{await m.destroy()}
});
test('long mix does not show completed one second early',()=>assert.match(progress(2495000,2496000),/●─ 41:36/));
