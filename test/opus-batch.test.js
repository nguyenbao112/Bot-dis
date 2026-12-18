import test from 'node:test';import assert from 'node:assert/strict';
import {PassThrough} from 'node:stream';
import {createAudioResource,StreamType} from '@discordjs/voice';
import {paceEncoder} from '../src/opus-batch.js';
const pcm=Buffer.alloc(3840*100);
for(let i=0;i<pcm.length;i+=2)pcm.writeInt16LE(Math.round(20000*Math.sin(i*(i%4?0.012:0.021))),i);
async function encode(on){
 const input=new PassThrough(),r=createAudioResource(input,{inputType:StreamType.Raw,inlineVolume:true});
 assert.equal(paceEncoder(r,on),on);assert.equal(paceEncoder(r,false),false);
 const packets=[];let yielded=false;
 setImmediate(()=>{yielded=true});input.write(pcm.subarray(0,320));input.end(pcm.subarray(320));
 for await(const packet of r.playStream)packets.push(packet);
 if(on)assert.ok(yielded);return packets;
}
test('100 stereo packets identical with uneven PCM writes and yielding',async()=>{
 const baseline=await encode(false),actual=await encode(true);assert.equal(actual.length,100);assert.deepEqual(actual,baseline);
});
test('cancel queued batch without touching destroyed encoder',async()=>{
 let n=0;const encoder={_required:3840,_transform(b,e,cb){n++;cb()}};
 assert.ok(paceEncoder({encoder},true));assert.equal(paceEncoder({encoder},true),false);
 await new Promise(resolve=>{encoder._transform(pcm,'buffer',resolve);encoder.destroyed=true});assert.equal(n,1);
});
