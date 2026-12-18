// Keep the fast path for normal operation. Defer optional UI work during CPU pressure.
export function underLoad(gap,peak,throttled){return gap>=100||peak>=120||throttled>150}
export function interval(state,now=Date.now()){return state?.pressureUntil>now?4000:2000}
export const extractMs=20000;
export function guardYouTube(plugin,clock=Date.now){
 const stream=plugin.getStream.bind(plugin);
 let blockedUntil=0;
 plugin.getStream=async(track,signal)=>{
  if(blockedUntil>clock())throw Error('YouTube temporarily unavailable');
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),extractMs-1000);
  try{return await stream(track,signal?AbortSignal.any([signal,ctrl.signal]):ctrl.signal)}
  catch(e){
   if(!signal?.aborted && (ctrl.signal.aborted||/\b(403|429)\b|automated queries/i.test(String(e.message))))blockedUntil=clock()+30000;
   throw e;
  }finally{clearTimeout(timer)}
 };
 return plugin;
}
