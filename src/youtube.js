const video=/^[a-zA-Z0-9_-]{11}$/;
export function youtubeId(input){
 let url;try{url=new URL(input)}catch{return null}
 if(!['http:','https:'].includes(url.protocol))return null;
 const short=/^(www\.)?youtu\.be$/.test(url.hostname);
 if(!short&&!/^(www\.|m\.|music\.)?youtube\.com$/.test(url.hostname))return null;
 const path=url.pathname.split('/');
 const id=short?path[1]:path[1]==='watch'?url.searchParams.get('v'):['live','shorts','embed'].includes(path[1])?path[2]:null;
 if(video.test(id||''))return id;
 // Ordinary playlists and artist/channel radios have no unambiguous video ID.
 if(path[1]==='playlist'||path[1]==='watch')return /^RD([a-zA-Z0-9_-]{11})$/.exec(url.searchParams.get('list')||'')?.[1]??null;
 return null;
}
export async function exactVideo(player,id,user){
 const url=`https://www.youtube.com/watch?v=${id}`;
 const r=await player.search(url,{requestedBy:user,plugin:'youtube',signal:AbortSignal.timeout(15000)});
 const t=r?.tracks?.find(t=>t.source==='youtube'&&(!t.id||t.id===id)&&(!t.url||youtubeId(t.url)===id)&&(t.id===id||youtubeId(t.url)===id));
 if(!t)throw Error('YouTube video mismatch');
 return {tracks:[{...t,url,id}]};
}
// ZiPlayer tries each installed resolver, including title-based fallbacks.
export function protectVideo(plugin,primary=false){
 for(const key of primary?['getFallback']:['getFallback','getStream']){
  const original=plugin[key];if(typeof original!=='function')continue;
  plugin[key]=function(track,...args){
   if(track?.source==='tiktok'&&(key==='getFallback'||!primary&&key==='getStream'))return Promise.resolve(null);
   if(track?.source==='soundcloud'&&key==='getFallback')return Promise.resolve(null);
   if(track?.source==='youtube'&&youtubeId(track.url))return Promise.resolve(null);
   return original.call(this,track,...args);
  };
 }
 return plugin;
}
