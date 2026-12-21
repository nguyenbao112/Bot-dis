import test from 'node:test';import assert from 'node:assert/strict';import {restoreTrack,resumeSource,resumeAfterDeploy,waitForAudio} from '../src/restore.js';
const track={requestedBy:'a',source:'soundcloud',url:'https://soundcloud.com/a/b',duration:2500000};
test('wait for actual audio progress, not just an accepted play request',async()=>{
 const p={currentTrack:track,currentResource:{playbackDuration:0}};
 const pending=waitForAudio(p,track.url,{timeoutMs:100,intervalMs:2});
 setTimeout(()=>{p.currentResource.playbackDuration=20},8);
 assert.equal(await pending,true);
 assert.equal(await waitForAudio(p,'https://example.org/other',{timeoutMs:30,intervalMs:2}),false);
 p.currentResource.playbackDuration=0;
 assert.equal(await waitForAudio(p,track.url,{timeoutMs:8,intervalMs:2}),false);
});
test('restart without 24/7 only resumes a saved actively playing track',()=>{
 const active={resumeOnDeploy:true,current:track,paused:false};
 assert.equal(resumeAfterDeploy(active),true);
 assert.equal(resumeAfterDeploy({...active,paused:true}),false);
 assert.equal(resumeAfterDeploy({...active,current:null}),false);
 assert.equal(resumeAfterDeploy({...active,current:{...track,requestedBy:null}}),false);
 assert.equal(resumeAfterDeploy({...active,resumeOnDeploy:false}),false);
});
test('restore at 25:30 requests SoundCloud once; replay starts normally',async()=>{
 const calls=[];const sc=resumeSource({getStream(){calls.push('normal')},ensureReady(){},client:{downloadTrack(url,opt){calls.push(opt.seek);return {}}}});
 const p={bus:{querySync:()=>({track,setPlaybackOffset:n=>calls.push(n)})},async play(t){this.currentTrack=t;await sc.getStream({...t});return true},seek:assert.fail,pause:()=>calls.push('pause')};
 await restoreTrack(p,{current:track,position:1530000,paused:true},()=>{});await sc.getStream(p.currentTrack);assert.deepEqual(calls,[1530000,1530000,'pause','normal']);
});
test('other sources seek once; skip live and changed tracks',async()=>{
 const calls=[];const p={play(t){this.currentTrack=t;return true},seek:n=>calls.push(n)};
 for(const isLive of [false,true])await restoreTrack(p,{current:{...track,url:'https://example.org/a',isLive},position:45000},()=>{});
 p.play=()=>true;await restoreTrack(p,{current:track,position:90000},()=>{});assert.deepEqual(calls,[45000]);
});
