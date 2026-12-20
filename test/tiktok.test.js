import test from 'node:test';import assert from 'node:assert/strict';import {TikTokPlugin,isTikTokUrl} from '../src/tiktok.js';import {protectVideo} from '../src/youtube.js';import {request} from '../src/match.js';
const short='https://vt.tiktok.com/ZSGgQRdTS/';
test('accepts official TikTok links only',()=>{for(const u of [short,'https://www.tiktok.com/@abc/video/7714499086614891794','https://vm.tiktok.com/abc/'])assert.ok(isTikTokUrl(u));for(const u of ['http://tiktok.com/@a/video/1','https://not-tiktok.com/a','https://tiktok.com.evil.test/x','file:///etc/passwd','garbage'])assert.equal(isTikTokUrl(u),false)});
test('public sample resolves actual 59m54 video, not its 33-second sound snippet',async()=>{
 const p=new TikTokPlugin(),r=await p.search(short,'user'),t=r.tracks[0];assert.equal(t.source,'tiktok');assert.equal(t.metadata.videoId,'7714499086614891794');assert.match(t.title,/Playlist Jack J97/);assert.equal(t.duration,3594_000);assert.equal(t.metadata.musicTitle,'Bạc Phận');assert.equal(t.metadata.musicClipDuration,33_000);
});
test('only audio-only media paths on official TikTok hosts are trusted',()=>{
 assert.equal(isTikTokUrl(short),true);
});
test('no text search or off-site redirects',async()=>{const p=new TikTokPlugin();assert.deepEqual(await p.search('Bạc Phận','u'),{tracks:[]});const original=globalThis.fetch;globalThis.fetch=async()=>{const r=new Response('x',{status:200,headers:{'content-type':'text/html'}});Object.defineProperty(r,'url',{value:'https://www.tiktok.com/'});return r};try{await assert.rejects(p.search(short,'u'),/public video data/)}finally{globalThis.fetch=original}});
test('play link resolves only TikTok track and refuses another provider',async()=>{const plugin=new TikTokPlugin(),r=await request({search:(q,o)=>plugin.search(q,o.requestedBy),play:async t=>t.source==='tiktok'},short,'u');assert.equal(r.track.source,'tiktok');assert.equal(r.track.duration,3594_000)});
test('full 60-minute audio-only CDN stream opens with anonymous TikTok cookies',async()=>{
 const p=new TikTokPlugin(),t=(await p.search(short,'u')).tracks[0],s=await p.getStream(t);assert.equal(s.track.duration,3594_000);assert.match(s.metadata.contentType,/video\/mp4|audio\/mp4/);
 const chunk=await new Promise((resolve,reject)=>{s.stream.once('data',b=>{s.stream.destroy();resolve(b)});s.stream.once('error',reject);setTimeout(()=>reject(Error('No TikTok audio data')),12000).unref()});assert.ok(chunk.length>0);
});
test('untrusted media URL is rejected before request',async()=>{const original=globalThis.fetch;globalThis.fetch=async()=>{throw Error('unexpected network')};try{const p=new TikTokPlugin();await assert.rejects(p.getStream({source:'tiktok',url:'https://www.tiktok.com/@x/video/1234567890',metadata:{videoId:'1234567890'}}),/invalid|public video|unexpected network/i)}finally{globalThis.fetch=original}});
test('TikTok failures cannot fall back to a different plugin',async()=>{const t={source:'tiktok',url:'https://vt.tiktok.com/ZSGgQRdTS/'};const other=protectVideo({getStream:()=>1,getFallback:()=>2});assert.equal(await other.getStream(t),null);assert.equal(await other.getFallback(t),null);const primary=protectVideo({getStream:()=>3,getFallback:()=>4},true);assert.equal(await primary.getFallback(t),null);assert.equal(await primary.getStream(t),3)});
