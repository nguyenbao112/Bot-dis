import {Stereo} from './stereo.mjs';
import assert from 'node:assert/strict';
for(const hz of [290,1000,3100,10500]){
 const eq=new Stereo();eq.effect('crystal');const input=Buffer.alloc(48000*4);let sum=0,out=0;
 for(let i=0;i<48000;i++){const val=Math.round(24000*Math.sin(2*Math.PI*i*hz/48000));input.writeInt16LE(val,i*4);if(i>=24000)sum+=val*val}
 eq.end(input);for await(const b of eq)for(let i=24000*4;i<b.length;i+=4){assert.equal(b.readInt16LE(i+2),0);out+=b.readInt16LE(i)**2}
 const gain=10*Math.log10(out/sum);console.log(hz,gain.toFixed(2),'dB');assert(gain<0&&gain> -5);if(hz===290)assert(gain< -3.5);if(hz===3100)assert(gain> -1);
}
