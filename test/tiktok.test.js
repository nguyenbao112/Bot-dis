import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {spawn} from 'node:child_process';import {TikTokPlugin,isTikTokUrl} from '../src/tiktok.js';import {protectVideo} from '../src/youtube.js';import {request} from '../src/match.js';
const short='https://vt.tiktok.com/ZSGgQRdTS/';const originalSound='https://vt.tiktok.com/ZSGgw41Fu/';const require=createRequire(import.meta.url);const ffmpeg=require('ffmpeg-static');
test('accepts official TikTok links only',()=>{for(const u of [short,'https://www.tiktok.com/@abc/video/7714499086614891794','https://vm.tiktok.com/abc/'])assert.ok(isTikTokUrl(u));for(const u of ['http://tiktok.com/@a/video/1','https://not-tiktok.com/a','https://tiktok.com.evil.test/x','file:///etc/passwd','garbage'])assert.equal(isTikTokUrl(u),false)});
test('public sample resolves actual 59m54 video, not its 33-second sound snippet',async()=>{
 const p=new TikTokPlugin(),r=await p.search(short,'user'),t=r.tracks[0];assert.equal(t.source,'tiktok');assert.equal(t.metadata.videoId,'7714499086614891794');assert.match(t.title,/Playlist Jack J97/);assert.equal(t.duration,3594_000);assert.equal(t.metadata.musicTitle,'Bạc Phận');assert.equal(t.metadata.musicClipDuration,33_000);
});
test('original-sound TikTok with no separate audio track falls back to video stream',async()=>{
 const p=new TikTokPlugin(),t=(await p.search(originalSound,'u')).tracks[0];assert.equal(t.duration,49_000);assert.equal(t.metadata.musicTitle,'âm thanh gốc - Tiêu Minh Phụng');assert.equal(t.metadata.streamKind,'video');
 const s=await p.getStream(t);assert.equal(s.metadata.streamKind,'video');assert.ok(s.metadata.contentType.includes('video/mp4'));
 const child=spawn(ffmpeg,['-hide_banner','-loglevel','error','-i','pipe:0','-map','0:a:0','-vn','-t','1','-f','null','-']);let err='';child.stderr.on('data',x=>err+=x);child.stdin.on('error',e=>{if(e.code!=='EPIPE')err+=e.message});child.once('close',()=>s.stream.destroy());s.stream.pipe(child.stdin);const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve)});assert.equal(code,0,err.slice(0,300));
});
test('no text search or off-site redirects',async()=>{const p=new TikTokPlugin();assert.deepEqual(await p.search('Bạc Phận','u'),{tracks:[]});const original=globalThis.fetch;globalThis.fetch=async()=>{const r=new Response('x',{status:200,headers:{'content-type':'text/html'}});Object.defineProperty(r,'url',{value:'https://www.tiktok.com/'});return r};try{await assert.rejects(p.search(short,'u'),/public post metadata/)}finally{globalThis.fetch=original}});
test('surfaces TikTok regional restriction instead of generic metadata error',async()=>{
 const original=globalThis.fetch,url='https://www.tiktok.com/@user/video/7720974485335149830';
 const html=`<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">${JSON.stringify({__DEFAULT_SCOPE__:{'webapp.video-detail':{statusCode:10231,statusMsg:'cross_border_violation'}}})}</script>`;
 globalThis.fetch=async()=>{const r=new Response(html,{status:200,headers:{'content-type':'text/html'}});Object.defineProperty(r,'url',{value:url});return r};
 try{await assert.rejects(new TikTokPlugin().search(url,'u'),/cross_border_violation.*server region/i)}finally{globalThis.fetch=original}
});
test('plays photo/slideshow audio from the signed public TikTok embed endpoint',async()=>{
 const original=globalThis.fetch,id='7722003915029368082',pageUrl=`https://www.tiktok.com/@user/photo/${id}`,mediaUrl='https://v16m.tiktokcdn-us.com/audio/test.mp4';let apiCalls=0,mediaCalls=0;
 const response=(body,status,headers,url)=>{const r=new Response(body,{status,headers});Object.defineProperty(r,'url',{value:url});return r};
 const item={id_str:id,desc:'Slideshow soundtrack test',author_info:{nickname:'Creator'},music_info:{title:'Original sound'},image_post_info:{images:[]},video_info:{url_list:[mediaUrl]}};
 globalThis.fetch=async(input,init={})=>{
  const url=new URL(String(input));
  if(url.href===short||url.href===pageUrl)return response('<html></html>',200,{'content-type':'text/html'},pageUrl);
  if(url.pathname===`/embed/v2/${id}`)return response('<script>{"embedToken":"test-signed-token"}</script>',200,{'content-type':'text/html'},url.href);
  if(url.pathname==='/player/api/v1/items'){
   apiCalls++;assert.equal(url.searchParams.get('item_ids'),id);assert.equal(new Headers(init.headers).get('x-tt-embed-token'),'test-signed-token');
   return response(JSON.stringify({items:[item]}),200,{'content-type':'application/json'},url.href);
  }
  if(url.href===mediaUrl){mediaCalls++;return response(Uint8Array.from([1,2,3,4]),200,{'content-type':'video/mp4','content-length':'4'},mediaUrl)}
  throw Error(`Unexpected TikTok request: ${url.origin}${url.pathname}`);
 };
 try{
  const p=new TikTokPlugin(),track=(await p.search(short,'u')).tracks[0];
  assert.equal(track.id,id);assert.equal(track.duration,0);assert.equal(track.title,'Slideshow soundtrack test');assert.equal(track.metadata.author.name,'Creator');assert.equal(track.metadata.musicTitle,'Original sound');
  const info=await p.getStream(track),chunks=[];for await(const chunk of info.stream)chunks.push(chunk);
  assert.deepEqual([...Buffer.concat(chunks)],[1,2,3,4]);assert.equal(apiCalls,2);assert.equal(mediaCalls,1);
 }finally{globalThis.fetch=original}
});
test('play link resolves only TikTok track and refuses another provider',async()=>{const plugin=new TikTokPlugin(),r=await request({search:(q,o)=>plugin.search(q,o.requestedBy),play:async t=>t.source==='tiktok'},short,'u');assert.equal(r.track.source,'tiktok');assert.equal(r.track.duration,3594_000)});
test('full 60-minute audio-only CDN stream opens with anonymous TikTok cookies',async()=>{
 const p=new TikTokPlugin(),t=(await p.search(short,'u')).tracks[0],s=await p.getStream(t);assert.equal(s.track.duration,3594_000);assert.match(s.metadata.contentType,/video\/mp4|audio\/mp4/);
 const chunk=await new Promise((resolve,reject)=>{s.stream.once('data',b=>{s.stream.destroy();resolve(b)});s.stream.once('error',reject);setTimeout(()=>reject(Error('No TikTok audio data')),12000).unref()});assert.ok(chunk.length>0);
});
test('resumes a TikTok audio stream after a premature CDN close without replaying earlier bytes',async()=>{
 const original=globalThis.fetch,videoId='7716047799544024340',pageUrl=`https://www.tiktok.com/@test/video/${videoId}`,mediaUrl='https://example.tiktokcdn.com/media-audio-test/audio.mp4';
 const html=`<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">${JSON.stringify({__DEFAULT_SCOPE__:{'webapp.video-detail':{itemInfo:{itemStruct:{id:videoId,desc:'Test long audio',video:{duration:3600,bitrateAudioInfo:[{Bitrate:96000,AudioDataSize:6,UrlList:{MainUrl:mediaUrl}}]}}}}}})}</script>`;
 let mediaCalls=0,pageCalls=0,rangeHeader;
 const response=(body,status,headers,url)=>{const r=new Response(body,{status,headers});Object.defineProperty(r,'url',{value:url});return r};
 globalThis.fetch=async(input,init={})=>{
  if(String(input).includes('tiktok.com/@test/video/')){pageCalls++;return response(html,200,{'content-type':'text/html'},pageUrl)}
  mediaCalls++;
  const headers=new Headers(init.headers);rangeHeader=headers.get('range');
  if(mediaCalls===1){
   const body=new ReadableStream({start(controller){controller.enqueue(Uint8Array.from([1,2,3]));setTimeout(()=>controller.error(Error('simulated CDN disconnect')),25)}});
   return response(body,200,{'content-type':'audio/mp4','content-length':'6'},mediaUrl);
  }
  return response(Uint8Array.from([4,5,6]),206,{'content-type':'audio/mp4','content-length':'3','content-range':'bytes 3-5/6'},mediaUrl);
 };
 try{
  const p=new TikTokPlugin(),track=(await p.search(pageUrl,'user')).tracks[0],s=await p.getStream(track),chunks=[];
  for await(const chunk of s.stream)chunks.push(chunk);
  assert.deepEqual([...Buffer.concat(chunks)],[1,2,3,4,5,6]);assert.equal(pageCalls,3);assert.equal(mediaCalls,2);assert.equal(rangeHeader,'bytes=3-');
 }finally{globalThis.fetch=original}
});
test('untrusted media URL is rejected before request',async()=>{const original=globalThis.fetch;globalThis.fetch=async()=>{throw Error('unexpected network')};try{const p=new TikTokPlugin();await assert.rejects(p.getStream({source:'tiktok',url:'https://www.tiktok.com/@x/video/1234567890',metadata:{videoId:'1234567890'}}),/invalid|public video|unexpected network/i)}finally{globalThis.fetch=original}});
test('TikTok failures cannot fall back to a different plugin',async()=>{const t={source:'tiktok',url:'https://vt.tiktok.com/ZSGgQRdTS/'};const other=protectVideo({getStream:()=>1,getFallback:()=>2});assert.equal(await other.getStream(t),null);assert.equal(await other.getFallback(t),null);const primary=protectVideo({getStream:()=>3,getFallback:()=>4},true);assert.equal(await primary.getFallback(t),null);assert.equal(await primary.getStream(t),3)});
