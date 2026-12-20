import {Readable} from 'node:stream';
const htmlMax=2*1024*1024;
function hostAllowed(host,suffixes){return suffixes.some(s=>host===s||host.endsWith('.'+s))}
function trustedAudioHost(host){return /(^|\.)[a-z0-9-]+\.tiktokcdn(?:-[a-z0-9-]+)?\.com$/i.test(host)||hostAllowed(host,['tiktokv.com'])}
export function isTikTokUrl(input){
 try{const u=new URL(input);return u.protocol==='https:'&&hostAllowed(u.hostname.toLowerCase(),['tiktok.com','vt.tiktok.com','vm.tiktok.com'])}
 catch{return false}
}
async function response(url,headers,timeout=10000){
 const r=await fetch(url,{redirect:'follow',headers,signal:AbortSignal.timeout(timeout)});
 if(!r.ok)throw Error(`TikTok HTTP ${r.status}`);
 return r;
}
export class TikTokPlugin{
 name='tiktok';version='1.0.0';priority=100;
 canHandle(q){return isTikTokUrl(q)}
 validate(q){return this.canHandle(q)}
 async search(query,requestedBy){
  if(!this.canHandle(query))return {tracks:[]};
  const page=await response(query.trim(),{'user-agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36','accept':'text/html'},12000);
  if(!hostAllowed(new URL(page.url).hostname.toLowerCase(),['tiktok.com']))throw Error('TikTok short link redirected off-site');
  const len=Number(page.headers.get('content-length')||0);if(len>htmlMax)throw Error('TikTok page too large');
  const html=await page.text();if(html.length>htmlMax)throw Error('TikTok page too large');
  const raw=/<script[^>]+id=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html)?.[1];
  if(!raw)throw Error('TikTok did not expose public video data');
  let item;try{item=JSON.parse(raw)?.__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct}catch{}
  const audio=item?.music?.playUrl,id=String(item?.id||'');
  if(!/^\d{10,25}$/.test(id)||typeof audio!=='string')throw Error('TikTok video has no playable soundtrack');
  const a=new URL(audio);
  if(a.protocol!=='https:'||!trustedAudioHost(a.hostname.toLowerCase()))throw Error('TikTok audio host is not trusted');
  const title=String(item.music.title||item.desc||'TikTok audio').replace(/[\r\n@`*_~|<>]/g,' ').trim().slice(0,180)||'TikTok audio';
  const author=String(item.author?.nickname||item.author?.uniqueId||'TikTok').slice(0,80);
  const duration=Number(item.music.duration||item.video?.duration||0)*1000;
  return {tracks:[{id,title,url:page.url,duration,requestedBy,source:this.name,isLive:false,metadata:{author:{name:author},mediaUrl:audio,videoId:id,source:'tiktok'}}]};
 }
 async getStream(track,signal){
  if(track?.source!==this.name||!track.metadata?.mediaUrl)throw Error('Invalid TikTok track');
  if(signal?.aborted)throw signal.reason||Error('Aborted');
  const url=new URL(track.metadata.mediaUrl);
  if(url.protocol!=='https:'||!trustedAudioHost(url.hostname.toLowerCase()))throw Error('TikTok audio host is not trusted');
  const r=await response(url.href,{'user-agent':'Mozilla/5.0','referer':'https://www.tiktok.com/'},15000);
  if(!trustedAudioHost(new URL(r.url).hostname.toLowerCase())){await r.body?.cancel();throw Error('TikTok audio redirected off-site')}
  if(!r.body)throw Error('TikTok returned an empty audio stream');
  const stream=Readable.fromWeb(r.body);
  signal?.addEventListener('abort',()=>stream.destroy(signal.reason||Error('Aborted')),{once:true});
  stream.once('close',()=>{if(!signal?.aborted)r.body?.cancel().catch(()=>{})});
  return {stream,type:'arbitrary',track,metadata:{...track.metadata,contentType:r.headers.get('content-type')}};
 }
 async getFallback(){return null}
}
