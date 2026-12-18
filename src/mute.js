const held=new WeakMap(), tails=new WeakMap();
export const heldByMute=p=>Boolean(p.currentTrack && held.get(p)===p.currentTrack);
export function syncMute(p,muted,notify){
  const job=(tails.get(p)??Promise.resolve()).then(async()=>{
    const track=p.currentTrack;
    if(!track||!heldByMute(p))held.delete(p);
    if(!track)return;
    if(muted){
      if(p.isPaused||!p.isPlaying)return;
      if(await p.pause()===false||p.currentTrack!==track)return;
      held.set(p,track);
    }else{
      if(!heldByMute(p))return;
      if(!p.isPaused){held.delete(p);return;}
      if(await p.resume()===false)return;
      held.delete(p);
      if(p.currentTrack!==track)return;
    }
    notify(muted);
  });
  tails.set(p,job.catch(()=>{}));return job;
}
