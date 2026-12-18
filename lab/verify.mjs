import assert from 'node:assert/strict';
import {once} from 'node:events';
import {EqualizerStream} from '@discord-player/equalizer';
import {version} from 'discord-player';
import {DefaultExtractors} from '@discord-player/extractor';
import {Engines,dp,zi} from './engine.mjs';
const lab=new Engines(),eq=new EqualizerStream({channels:1,type:'s16le'});
const release=lab.attach('a',dp({filters:{equalizer:eq}}));
assert.throws(()=>lab.attach('a',zi(null,null)));
await assert.rejects(lab.effect('a','invalid'));
const bytes=[],rms=[];let phase=0;
eq.on('data',chunk=>{bytes.push(chunk.length);let power=0;for(let i=0;i<chunk.length;i+=2)power+=chunk.readInt16LE(i)**2;rms.push(Math.sqrt(power/(chunk.length/2)))});
for(const name of ['original','bass','clarity','original']){
 await lab.effect('a',name);
 for(let k=0;k<100;k++){
  const frame=Buffer.alloc(3840);
  for(let i=0;i<960;i++,phase++){
   const x=Math.round(4000*Math.sin(2*Math.PI*80*phase/48000));frame.writeInt16LE(x,i*4);frame.writeInt16LE(x,i*4+2);
  }
  if(!eq.write(frame))await once(eq,'drain');
 }
}
const end=once(eq,'end');eq.end();await end;
assert.equal(bytes.length,400);assert(bytes.every(x=>x===3840));assert(eq.getEQ().every(b=>b.gain===0));
const levels=[0,100,200,300].map(i=>Math.round(rms.slice(i+50,i+100).reduce((a,b)=>a+b)/50));
assert(levels[1]>levels[0]);assert(Math.abs(levels[3]-levels[0])<3);
release();lab.attach('a',zi({},(_,key)=>key));assert.equal(await lab.effect('a','original'),'original');
console.log({version,extractors:DefaultExtractors.map(x=>x.name),frames:bytes.length,levels});
const probe=new EqualizerStream({type:'s16le'});probe.setEQ([{band:0,gain:0.2}]);let peak=0;
probe.on('data',b=>{for(let i=2;i<b.length;i+=4)peak=Math.max(peak,Math.abs(b.readInt16LE(i)))});
const done=once(probe,'end');const impulse=Buffer.alloc(3840);impulse.writeInt16LE(16000,0);probe.end(impulse);await done;console.log('Left-only impulse, right-channel peak:',peak);
