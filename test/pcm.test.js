import {restoreEQ} from '../src/audio.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {spawnSync} from 'node:child_process';
import ffmpeg from 'ffmpeg-static';
import {PlayerManager} from 'ziplayer';
import {paceEncoder} from '../src/opus-batch.js';

test('ZiPlayer filter bridge: single encoder, seek length, rollback, original and external raw guard',{timeout:15000},async()=>{
 const m=new PlayerManager({plugins:[],autoCleanup:false});
 const before=process.env.LUNA_PCM;
 try{
  const p=await m.create('100000000000000001',{}),f=p.filter;
  const wav=spawnSync(ffmpeg,['-loglevel','error','-f','lavfi','-i','sine=frequency=120:duration=1','-f','wav','pipe:1']);
  assert.equal(wav.status,0);
  const create=({stream,inputType})=>p.bus.requestRpcSync(p.playerId,'resource.create',{stream,track:{title:'demo'},inputType});
  assert.throws(()=>create({stream:Readable.from([]),inputType:'raw'}),/Raw audio/);
  const original=Readable.from([wav.stdout]);
  assert.equal((await f.applyFiltersAndSeek({stream:original},-1)).stream,original);
  original.destroy();
  for(const [mode,offset,name] of [['off',0,'bassboost'],['on',0,'bassboost'],['on',400,'trebleboost'],['on',0,'crystal'],['on',400,'deep'],['on',0,'safe']]){
   process.env.LUNA_PCM=mode;
   f.activeFilters=[];assert.ok(await restoreEQ(f,name));
   const result=await f.applyFiltersAndSeek({stream:Readable.from([wav.stdout])},offset);
   assert.equal(result.inputType,mode==='on'?'raw':'ogg/opus');
   const r=create(result);paceEncoder(r);assert.ok(r.volume);r.volume.setVolume(0.8);
   if(mode==='on')assert.deepEqual(r.edges.map(x=>x.type),['volume transformer','opus encoder']);
   let count=0;for await(const packet of r.playStream){assert.ok(packet.length);count++}
   assert.equal(count,(1000-offset)/20);
  }
 }finally{if(before===undefined)delete process.env.LUNA_PCM;else process.env.LUNA_PCM=before;await m.destroy()}
});
