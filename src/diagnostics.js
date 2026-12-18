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
        const sample={resource,time:performance.now(),position:resource.playbackDuration};
        const gap=playbackGap(previous.get(state),sample);previous.set(state,sample);
        const {miss,bursts,late}=sampleFrames(resource);
        const complexity=adapt(resource,{gap,late,throttled});
        const udp=p.connection?.ping?.udp;
        if(underLoad(gap,peak,throttled))state.pressureUntil=Date.now()+15000;
        if(miss||late||gap>=100||peak>=120||udp>250||throttled>150){
          console.warn(`[Audio] ${id} source=${p.currentTrack?.source} at=${Math.floor(p.getTime().current/1000)}s miss=${miss} bursts=${bursts} late=${late}ms gap=${gap}ms loopMax=${peak}ms throttle=${throttled}ms complexity=${complexity} queued=${resource.playStream?.readableLength??"?"} voiceUDP=${udp??'?'}ms nodeCPU=${cpu()}% rss=${Math.round(process.memoryUsage().rss/1048576)}MiB`);
        }
      }catch(e){console.warn('[Audio] sample failed',e.name)}
    }
  },5000).unref();
}
