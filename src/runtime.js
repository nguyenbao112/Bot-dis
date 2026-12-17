export function shouldLeave(state, empty, idle, now) {
  state.empty = empty && !state.keep ? state.empty ?? now : null;
  state.idle = idle && !state.keep ? state.idle ?? now : null;
  return (state.empty != null && now-state.empty>=180000) || (state.idle != null && now-state.idle>=300000);
}
export function linkCache(load, clock=Date.now) {
  const cache=new Map(); let errors=0, until=0;
  function resolve(url) {
    if (!/^https:\/\/on\.soundcloud\.com\//i.test(url)) return Promise.resolve(url);
    const now=clock(), hit=cache.get(url);
    if(hit?.expires>now) return hit.value;
    if(now<until) return Promise.resolve(url);
    cache.delete(url);
    if(cache.size>=100) cache.delete(cache.keys().next().value);
    const value=Promise.resolve().then(()=>load(url)).then(result=>{
      errors=0; return result;
    }).catch(()=>{
      cache.delete(url);
      if(++errors>=4){until=clock()+30000;errors=0;}
      return url;
    });
    cache.set(url,{value,expires:now+900000});
    return value;
  }
  resolve.clear=()=>cache.clear();
  return resolve;
}
export function health(path,ready,closing){
  if(!['/','/ready','/health','/live'].includes(path)) return 404;
  return closing || (!ready && path!='/live') ? 503 : 200;
}
