import {paceEncoder} from './opus-batch.js';
import {adapt} from './opus-load.js';
import {sampleFrames} from './buffer.js';
import {underLoad} from './stability.js';
import {readFile} from 'node:fs/promises';
export function playbackGap(before,current){
  if(!before||before.resource!==current.resource||current.position<before.position)return 0;
  return Math.max(0,Math.round(current.time-before.time-(current.position-before.position)));
}
export function monitorAudio(sessions,manager,loop,cpu){
  const previous=new WeakMap();let lastThrottle;
  return setInterval(async()=>{
    if(!sessions.size)return;
    const peak=Math.round(loop.max/1e6);
    let throttled='?';
    try{
      const stat=await readFile('/sys/fs/cgroup/cpu.stat','utf8');
      const value=Number(stat.match(/throttled_usec (\d+)/)?.[1]);
      if(Number.isFinite(value)){
        if(lastThrottle!=null)throttled=Math.round((value-lastThrottle)/1000);
        lastThrottle=value;
      }
    }catch{/* CPU counters unavailable on some hosts */}
    for(const [id,state] of sessions){
      try{
        const p=manager.get(id), resource=p?.currentResource;
        if(!resource||!p.isPlaying||p.isPaused||!Number.isFinite(resource.playbackDuration)){previous.delete(state);continue;}
        paceEncoder(resource);
        const sample={resource,time:performance.now(),position:resource.playbackDuration};
        const gap=playbackGap(previous.get(state),sample);previous.set(state,sample);
        const {miss,bursts,late,kbps}=sampleFrames(resource);
        const complexity=adapt(resource,{gap,late,throttled});
        recordAudio(state,{gap,late,miss,bursts,complexity,kbps});
        const udp=p.connection?.ping?.udp;
        if(underLoad(gap,peak,throttled))state.pressureUntil=Date.now()+15000;
        if(miss||late||gap>=100||peak>=120||udp>250||throttled>150){
          console.warn(`[Audio] ${id} source=${p.currentTrack?.source} at=${Math.floor(p.getTime().current/1000)}s miss=${miss} bursts=${bursts} late=${late}ms gap=${gap}ms loopMax=${peak}ms throttle=${throttled}ms kbps=${kbps??"?"} complexity=${complexity} queued=${resource.playStream?.readableLength??"?"} voiceUDP=${udp??'?'}ms nodeCPU=${cpu()}% rss=${Math.round(process.memoryUsage().rss/1048576)}MiB`);
        }
      }catch(e){console.warn('[Audio] sample failed',e.name)}
    }
  },5000).unref();
}
// Bounded per-session samples. No titles, listener IDs or audio content.
export function recordAudio(state,sample,now=Date.now()){
 state.audioWindow=[...(state.audioWindow||[]),{...sample,at:now}].filter(x=>now-x.at<60000).slice(-12);
}
export function audioReport(state,now=Date.now()){
 const rows=state?.audioWindow?.filter(x=>now-x.at<60000);
 if(!rows?.length)return null;
 const max=k=>Math.max(...rows.map(x=>x[k]));
 const sum=k=>rows.reduce((n,x)=>n+x[k],0);
 return `Hụt tối đa ${max('gap')} ms · Đọc trễ nhất ${max('late')} ms\nThiếu ${sum('miss')} gói · ${sum('bursts')} đợt · Opus ${rows.at(-1).complexity===5?'5':'mặc định'}${rows.at(-1).kbps?` · ~${rows.at(-1).kbps} kbps`:""}`;
}
