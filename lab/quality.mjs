import assert from 'node:assert/strict';
import {Stereo} from './stereo.mjs';
async function render(key,data){const s=new Stereo();s.effect(key);s.end(data);const chunks=[];for await(const b of s)chunks.push(b);return Buffer.concat(chunks)}
const input=Buffer.alloc(48000*4);
for(let i=0;i<48000;i++){
 const x=Math.round(32000*Math.sin(2*Math.PI*80*i/48000));input.writeInt16LE(x,i*4);input.writeInt16LE(Math.round(x/2),i*4+2);
}
assert.deepEqual(await render('original',input),input);
const b=await render('bass',input);let peak=0,delta=0,sin=0,cos=0,rms=0;
for(let i=0;i<48000;i++){
 const x=b.readInt16LE(i*4),y=b.readInt16LE(i*4+2);if(i>=1440)peak=Math.max(peak,Math.abs(x));delta=Math.max(delta,Math.abs(x-2*y));
 if(i<24000)continue;
 const w=2*Math.PI*80*i/48000;sin+=x*Math.sin(w);cos+=x*Math.cos(w);rms+=x*x;
}
const residual=Math.sqrt(Math.max(0,1-2*(sin*sin+cos*cos)/(24000*rms)));
console.log({peak,delta,residualPercent:100*residual});
assert(peak<=29205);assert(delta<=4);assert(residual<.002);
