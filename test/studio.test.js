import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import ffmpeg from 'ffmpeg-static';
import {studio,studioNames} from '../src/studio.js';import {commands} from '../src/hybrid.js';
function tone(key,hz,amp){
 const inputs=['-f','s16le','-ar','48000','-ac','2'];const input=Buffer.alloc(48000*4);
 for(let i=0;i<48000;i++)input.writeInt16LE(Math.round(amp*Math.sin(2*Math.PI*hz*i/48000)),i*4);
 const r=spawnSync(ffmpeg,['-loglevel','error',...inputs,'-i','pipe:0','-af',studio(key).ffmpegFilter,...inputs,'pipe:1'],{input});
 assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stdout.length,input.length);
 let peak=0,leak=0;for(let i=0;i<input.length;i+=4){peak=Math.max(peak,Math.abs(r.stdout.readInt16LE(i)));leak=Math.max(leak,Math.abs(r.stdout.readInt16LE(i+2)))}
 assert.equal(leak,0);return peak;
}
test('studio graphs cap full scale, preserve stereo separation and duration',()=>{
 for(const key of studioNames){const peak=tone(key,key==='crystal'?2800:80,32760);assert.ok(peak>=29000&&peak<=29166,`${key} ${peak}`)}
});
test('quiet signals: safe at unity, crystal presence and deep bass rise',()=>{
 assert.equal(tone('safe',1000,8000),8000);assert.ok(tone('deep',80,8000)>9500);assert.ok(tone('crystal',2800,8000)>8800);
});
test('only predefined studio choices, listed on slash',()=>{assert.equal(studio('volume=20'),null);for(const key of studioNames)assert.ok(commands.find(c=>c.name==='filter').options[0].choices.some(c=>c.value===key))});
