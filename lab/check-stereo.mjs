import assert from 'node:assert/strict';
import {once} from 'node:events';
import {PassThrough} from 'node:stream';
import {Engines} from './engine.mjs';
import {stereoSession} from './stereo.mjs';
const lab=new Engines();
for(const channel of [0,1]){
 const engine=stereoSession(),src=new PassThrough(),release=lab.attach('room',engine);
 const {stream,type}=await engine.nodeOptions.onAfterCreateStream(src);assert.equal(type,'raw');
 const buffers=[];stream.on('data',b=>buffers.push(b));const end=once(stream,'end');
 const cpu=process.cpuUsage();let frames=0;
 for(const preset of ['original','bass','clarity','original']){
  await lab.effect('room',preset);
  for(let k=0;k<100;k++){
   const b=Buffer.alloc(3840);
   for(let i=0;i<960;i++,frames++)b.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*80*frames/48000)),i*4+channel*2);
   for(const part of [b.subarray(0,7),b.subarray(7)])if(!src.write(part))await once(src,'drain');
  }
 }
 src.end();await end;const elapsed=process.cpuUsage(cpu);release();const data=Buffer.concat(buffers);assert.equal(data.length,400*3840);
 let peak=0;const power=[0,0,0,0];for(let i=0;i<frames;i++){
  peak=Math.max(peak,Math.abs(data.readInt16LE(4*i+2*(1-channel))));
  const x=data.readInt16LE(i*4+channel*2);if(i%96000>=48000)power[Math.floor(i/96000)]+=x*x;
  if(i>=288000+1440)assert.equal(x,0+Math.round(8000*Math.sin(2*Math.PI*80*i/48000)));
 }
 assert.equal(peak,0);assert(power[1]>power[0]);assert.equal(power[0],power[3]);
 console.log({channel,frames,peak,rms:power.map(p=>Math.round(Math.sqrt(p/48000))),cpuMs:(elapsed.user+elapsed.system)/1000});
}
