import {Readable} from 'node:stream';
const htmlMax=2*1024*1024;
const ua='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
function hostAllowed(host,suffixes){return suffixes.some(s=>host===s||host.endsWith('.'+s))}
function trustedAudioUrl(input){
 try{
  const u=new URL(input),h=u.hostname.toLowerCase();
  if(u.protocol!=='https:')return false;
  if(hostAllowed(h,['tiktok.com']))return /\/media-audio-[a-z0-9-]+\//i.test(u.pathname)||/\/video\//i.test(u.pathname);
  return /(^|\.)[a-z0-9-]+\.tiktokcdn(?:-[a-z0-9-]+)?\.com$/i.test(h)||hostAllowed(h,['tiktokv.com']);
 }catch{return false}
}
export function isTikTokUrl(input){
 try{const u=new URL(input);return u.protocol==='https:'&&hostAllowed(u.hostname.toLowerCase(),['tiktok.com','vt.tiktok.com','vm.tiktok.com'])}
 catch{return false}
}
function itemId(item){return String(item?.id_str||item?.id||'')}
async function playerItem(id){
 const embedUrl=`https://www.tiktok.com/embed/v2/${encodeURIComponent(id)}`;
 const page=await fetch(embedUrl,{redirect:'follow',headers:{'user-agent':ua,'accept':'text/html'},signal:AbortSignal.timeout(12000)});
 if(!page.ok||!hostAllowed(new URL(page.url).hostname.toLowerCase(),['tiktok.com']))throw Error(`TikTok embed HTTP ${page.status}`);
 const html=await page.text();if(html.length>htmlMax)throw Error('TikTok embed page too large');
 const token=/["']embedToken["']\s*:\s*["']([^"']+)["']/i.exec(html)?.[1];
 if(!token||token.length>4096||/[\r\n]/.test(token))throw Error('TikTok embed token unavailable');
 const api=new URL('https://www.tiktok.com/player/api/v1/items');api.searchParams.set('item_ids',id);
 const response=await fetch(api,{redirect:'follow',headers:{'user-agent':ua,'accept':'application/json','referer':embedUrl,'x-tt-embed-token':token},signal:AbortSignal.timeout(12000)});
 if(!response.ok||!hostAllowed(new URL(response.url).hostname.toLowerCase(),['tiktok.com']))throw Error(`TikTok embed data HTTP ${response.status}`);
 const data=await response.json(),item=data.items?.find(x=>itemId(x)===id);
 if(!item)throw Error(`TikTok post metadata unavailable (${data.status_msg||data.status_code||'empty response'})`);
 return item;
}
async function pageData(input){
 const r=await fetch(input,{redirect:'follow',headers:{'user-agent':ua,'accept':'text/html'},signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error(`TikTok HTTP ${r.status}`);
 const finalUrl=new URL(r.url);
 if(!hostAllowed(finalUrl.hostname.toLowerCase(),['tiktok.com']))throw Error('TikTok short link redirected off-site');
 const len=Number(r.headers.get('content-length')||0);if(len>htmlMax)throw Error('TikTok page too large');
 const html=await r.text();if(html.length>htmlMax)throw Error('TikTok page too large');
 const raw=/<script[^>]+id=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html)?.[1];
 let detail;try{detail=JSON.parse(raw||'')?.__DEFAULT_SCOPE__?.['webapp.video-detail']}catch{}
 let item=detail?.itemInfo?.itemStruct;
 if(!item&&/cross[_ -]?border[_ -]?violation/i.test(String(detail?.statusMsg||'')))throw Error('TikTok cross_border_violation: this post is restricted in the server region');
 if(!item||!/^\d{10,25}$/.test(itemId(item))){
  const postId=/(?:\/video\/|\/photo\/)(\d+)/i.exec(finalUrl.pathname)?.[1];
  if(!postId)throw Error('TikTok public post metadata is unavailable');
  item=await playerItem(postId);
 }
 const cookies=(r.headers.getSetCookie?.()||[]).map(x=>x.split(';',1)[0]).filter(x=>/^(ttwid|tt_chain_token|tt_csrf_token|msToken)=/.test(x)).join('; ');
 return {item,pageUrl:r.url,cookies};
}
function mediaSource(item){
 const choices=(item.video?.bitrateAudioInfo||[]).filter(x=>trustedAudioUrl(x.UrlList?.MainUrl));
 choices.sort((a,b)=>(b.Bitrate||0)-(a.Bitrate||0));
  if(choices[0]?.UrlList?.MainUrl)return {url:choices[0].UrlList.MainUrl,kind:'audio',expectedSize:Number(choices[0].AudioDataSize)||undefined};
  const video=item.video?.playAddr;
  if(trustedAudioUrl(video))return {url:video,kind:'video',expectedSize:Number(item.video?.size)||undefined};
  const embedded=item.video_info?.url_list?.find(trustedAudioUrl);
  if(embedded)return {url:embedded,kind:'audio',expectedSize:Number(item.video_info?.size)||undefined};
 return null;
}
async function openMedia(media,pageUrl,cookies,signal,offset=0){
 const headers={'user-agent':ua,'referer':new URL(pageUrl).origin+'/','accept':'*/*',...(cookies?{cookie:cookies}:{}),...(offset?{range:`bytes=${offset}-`}:{})};
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(Error('TikTok audio connection timed out')),15000);timeout.unref?.();
 const onAbort=()=>controller.abort(signal.reason||Error('Aborted'));
 signal?.addEventListener('abort',onAbort,{once:true});
 try{
  const response=await fetch(media.url,{redirect:'follow',headers,signal:controller.signal});
  clearTimeout(timeout);
  if(!response.ok)throw Error(`TikTok audio HTTP ${response.status}`);
  if(!trustedAudioUrl(response.url)){await response.body?.cancel();throw Error('TikTok audio redirected off-site')}
  if(!response.body)throw Error('TikTok returned an empty audio stream');
  const contentRange=/^bytes (\d+)-(\d+)\/(\d+|\*)$/i.exec(response.headers.get('content-range')||'');
  if(offset){
   if(response.status!==206||!contentRange||Number(contentRange[1])!==offset){await response.body.cancel();throw Error('TikTok audio range resume was rejected')}
  }
  const total=Number(contentRange?.[3])||Number(response.headers.get('content-length'))+offset||media.expectedSize;
  return {response,total};
 }catch(e){clearTimeout(timeout);throw e}
 finally{signal?.removeEventListener('abort',onAbort)}
}
function resumedAudioStream(firstResponse,total,track,videoId,signal){
 async function* chunks(){
  let response=firstResponse,expected=total,offset=0,retries=0;
  while(true){
   try{
    for await(const value of response.body){const chunk=Buffer.from(value);offset+=chunk.length;yield chunk;}
    if(!expected||offset>=expected)return;
    throw Error(`TikTok audio ended early (${offset}/${expected} bytes)`);
   }catch(error){
    await response.body?.cancel().catch(()=>{});
    if(signal?.aborted)throw signal.reason||error;
    if(!expected||offset>=expected||retries>=2)throw error;
    retries++;
    const {item,pageUrl,cookies}=await pageData(track.url);
    if(itemId(item)!==videoId)throw Error('TikTok post changed during audio resume');
    const media=mediaSource(item);
    if(!media)throw Error('TikTok audio stream unavailable during resume');
    const next=await openMedia(media,pageUrl,cookies,signal,offset);
    response=next.response;
    expected=next.total||expected;
   }
  }
 }
 return Readable.from(chunks());
}
function titleOf(item){return String(item.desc||item.music?.title||'TikTok audio').replace(/[\r\n@`*_~|<>]/g,' ').trim().slice(0,180)||'TikTok audio'}
export class TikTokPlugin{
 name='tiktok';version='1.1.0';priority=100;
 canHandle(q){return isTikTokUrl(q)}
 validate(q){return this.canHandle(q)}
 async search(query,requestedBy){
  if(!this.canHandle(query))return {tracks:[]};
  const {item,pageUrl}=await pageData(query.trim());
  const media=mediaSource(item);
  if(!media)throw Error('TikTok video audio stream is unavailable');
  const videoSeconds=Number(item.video?.duration||item.video_info?.duration||0);
  if(!Number.isFinite(videoSeconds)||videoSeconds<0)throw Error('TikTok post duration is invalid');
  const author=String(item.author?.nickname||item.author?.uniqueId||item.author_info?.nickname||item.author_info?.unique_id||'TikTok').slice(0,80);
  const id=itemId(item);
  return {tracks:[{id,title:titleOf(item),url:pageUrl,duration:videoSeconds*1000,requestedBy,source:this.name,isLive:false,metadata:{author:{name:author},videoId:id,musicTitle:String(item.music?.title||item.music_info?.title||''),musicClipDuration:Number(item.music?.duration||0)*1000,streamKind:media.kind,source:'tiktok'}}]};
 }
 async getStream(track,signal){
  if(track?.source!==this.name||!isTikTokUrl(track.url))throw Error('Invalid TikTok track');
  if(signal?.aborted)throw signal.reason||Error('Aborted');
  // Refresh just before playback: TikTok media URLs expire, and its anonymous page cookies
  // must accompany the media request. Never persist these cookies in the track/queue.
  const {item,pageUrl,cookies}=await pageData(track.url);
  const media=mediaSource(item);
  if(!media||itemId(item)!==String(track.metadata?.videoId))throw Error('TikTok post audio stream unavailable');
  const opened=await openMedia(media,pageUrl,cookies,signal);
  const stream=resumedAudioStream(opened.response,opened.total||media.expectedSize,track,String(item.id),signal);
  if(signal){
   const onAbort=()=>stream.destroy(signal.reason||Error('Aborted'));
   signal.addEventListener('abort',onAbort,{once:true});
   stream.once('close',()=>signal.removeEventListener('abort',onAbort));
  }
  return {stream,type:'arbitrary',track,metadata:{...track.metadata,streamKind:media.kind,contentType:opened.response.headers.get('content-type'),videoDuration:track.duration}};
 }
 async getFallback(){return null}
}
