import test from 'node:test';import assert from 'node:assert/strict';import {youtubeId,protectVideo} from '../src/youtube.js';import {request} from '../src/match.js';
const id='rFbbOWBNqqE',url=`https://youtube.com/playlist?list=RD${id}&playnext=1`,t={id,url:`https://youtu.be/${id}`,source:'youtube'};
test('mix selects only seed even if another result comes first',async()=>{
 const p={search:async q=>{assert.equal(q,`https://www.youtube.com/watch?v=${id}`);return {playlist:{},tracks:[{...t,id:'abcdefghijk'},t]}},play:async track=>track.id===id};assert.equal((await request(p,url,'1')).track.id,id);
});
test('video precedence and normal playlist preservation',()=>{assert.equal(youtubeId(`https://music.youtube.com/watch?v=${id}&list=RDabcdefghijk`),id);assert.equal(youtubeId(url.replace('RD','PL')),null);assert.equal(youtubeId(url.replace('youtube.com','notyoutube.com')),null)});
test('wrong result never plays',async()=>{await assert.rejects(request({search:async()=>({tracks:[{...t,url:'https://youtu.be/abcdefghijk'}]})},url,'1'),/mismatch/)});
test('block substitute streams while preserving direct YouTube and Spotify resolution',async()=>{for(const primary of [true,false]){const p=protectVideo({getStream:()=>1,getFallback:()=>2},primary);assert.equal(await p.getStream(t),primary?1:null);assert.equal(await p.getFallback(t),null);assert.equal(await p.getFallback({source:'spotify'}),2)}});
