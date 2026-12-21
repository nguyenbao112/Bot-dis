import {ahead} from './buffer.js';
import {randomUUID} from "node:crypto";
// ZiPlayer 1.0.5 does not expose an initial offset on play(). Use the
// SoundCloud client's native ms seek on the first request, not play + seek.
const pending=new Map();
export function resumeAfterDeploy(data){return Boolean(data?.resumeOnDeploy&&data?.current?.requestedBy&&!data?.paused)}
export async function waitForAudio(p,url,{timeoutMs=12000,intervalMs=250}={}){
 const deadline=Date.now()+Math.max(0,timeoutMs);
 while(true){
  if(p.currentTrack?.url!==url)return false;
  if(Number(p.currentResource?.playbackDuration)>0)return true;
  if(Date.now()>=deadline)return false;
  await new Promise(resolve=>setTimeout(resolve,Math.min(intervalMs,Math.max(1,deadline-Date.now()))));
 }
}
export function resumeSource(plugin){
 const normal=plugin.getStream.bind(plugin);
 plugin.getStream=async function(track,signal){
  const job=pending.get(track.lunaRestore);
  if(!job||job.url!==track.url||typeof this.client?.downloadTrack!=='function'){
   const info=await normal(track,signal);
   if(!info||track.isLive)return info;
   const recreate=info.recreate;
   return {...info,stream:ahead(info.stream),recreate:recreate?async(...args)=>ahead(await recreate(...args)):undefined};
  }
  await this.ensureReady();
  signal?.throwIfAborted();
  const stream=await this.client.downloadTrack(track.url,{seek:job.ms});
  if(!stream)throw Error('Empty restore stream');
  if(signal?.aborted||!pending.has(track.lunaRestore)){stream.destroy();throw Error('Stale restore')}
  job.stream=stream;
  if(Number.isFinite(stream.metadata?.start))job.offset=stream.metadata.start;
  return {stream:ahead(stream),type:'arbitrary',metadata:track.metadata};
 };
 return plugin;
}
export async function restoreTrack(p,data,mark){
 const t=data.current,ms=Number.isFinite(data.position)&&data.position>0&&!t.isLive&&data.position<t.duration?data.position:0;
 const sc=ms&&/^https:\/\/(?:[\w-]+\.)*soundcloud\.com\//i.test(t.url)&&typeof p.bus?.querySync==='function';
 const token=randomUUID(),job={ms,url:t.url};
 const track=sc?{...t,source:'soundcloud',lunaRestore:token}:t;
 if(sc)pending.set(token,job);
 try{
  const ok=await p.play(track,t.requestedBy);
  mark(`play=${!!ok} source=${track.source} position=${ms}`);
  if(!ok||p.currentTrack?.url!==t.url)return;
  if(ms){
   const session=job.stream&&p.bus.querySync(p.playerId,'playbackSessionInternal');
   if(session?.track?.url===t.url&&typeof session.setPlaybackOffset==='function'){
    session.setPlaybackOffset(job.offset??ms);mark('native-seek');
   }else{const moved=await p.seek(ms);mark(`fallback-seek=${moved}`)}
  }
  if(data.paused&&p.currentTrack?.url===t.url)await p.pause();
 }finally{pending.delete(token);if(sc)delete track.lunaRestore}
}
