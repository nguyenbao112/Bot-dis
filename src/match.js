import {isTikTokUrl} from './tiktok.js';
import {loadMix} from './mix.js';
import {youtubeId,exactVideo} from './youtube.js';
const clean = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const version = s => [...new Set(clean(s).match(/\b(remix|cover|live|lofi|nightcore|slowed|karaoke|instrumental|acoustic|sped up)\b/g) ?? [])].sort().join(' ');
const title = t => clean(t.title).replace(/\b(official music video|official audio|official mv|lyrics|official video)\b/g,'').trim();
export function same(a,b){
  if(!a || !b) return false;
  if((a.url && a.url===b.url) || (a.source && a.source===b.source && a.id && a.id===b.id)) return true;
  if(a.isLive || b.isLive || version(a.title)!==version(b.title)) return false;
  return Boolean(title(a) && title(a)===title(b) && clean(a.author) && clean(a.author)===clean(b.author) && a.duration>0 && b.duration>0 && Math.abs(a.duration-b.duration)<=3000);
}
export function select(query, tracks){
  if(/^(https?:\/\/|spotify:)/i.test(query)) return tracks[0];
  const q=clean(query.replace(/^scsearch:/i,''));
  const words=q.split(' ');
  function score(t){
    const name=title(t), tokens=new Set(clean(`${name} ${t.author??''}`).split(' '));
    return words.filter(w=>tokens.has(w)).length/words.length + (q===name ? .2 : 0) - (version(q)!==version(t.title) ? .35 : 0);
  }
  return tracks.slice(0,8).reduce((best,t)=>!best || score(t)>score(best)?t:best,null);
}
export async function searchMusic(player,query,id,scOnly=false){
  if(scOnly==='youtube'){
    const r=await player.search(query,{requestedBy:id,plugin:'youtube',signal:AbortSignal.timeout(15000)});
    return {tracks:(r?.tracks||[]).filter(t=>t.source==='youtube'&&youtubeId(t.url)&&(!t.id||t.id===youtubeId(t.url)))};
  }
  if(isTikTokUrl(query)){
    const r=await player.search(query,{plugin:'tiktok',requestedBy:id,signal:AbortSignal.timeout(15000)});
    const tracks=(r?.tracks||[]).filter(t=>t.source==='tiktok'&&t.metadata?.mediaUrl);
    if(!tracks.length)throw Error('TikTok link cannot be resolved');
    return {...r,tracks};
  }
  const videoId=youtubeId(query);
  if(videoId&&!scOnly)return exactVideo(player,videoId,id);
  const direct=/^(https?:\/\/|[a-z]+:)/i.test(query);
  if(scOnly || (!direct && process.env.SOUNDCLOUD_FIRST!=='off')){
    try{
      const r=await player.search(query,{requestedBy:id,plugin:'soundcloud',signal:AbortSignal.timeout(8000)});
      const tracks=(r?.tracks??[]).filter(t=>t.source==='soundcloud');
      if(scOnly)return {...r,tracks};
      const best=select(query,tracks);
      if(best){
        const tokens=new Set(clean([best.title,best.author,best.metadata?.author].join(' ')).split(' '));
        if(version(query)===version(best.title)&&clean(query).split(' ').every(w=>tokens.has(w)))return {tracks:[best]};
      }
    }catch(e){if(scOnly)throw e;}
  }
  return player.search(query,id);
}
export async function request(player,query,id,single=false,scOnly=false,valid=()=>true,mix=null){
  const result=mix?await loadMix(player,mix,id):await searchMusic(player,query,id,scOnly);
  if(!result?.tracks?.length) throw Error('No tracks');
  if(single && result.playlist)return {playlistRejected:true};
  const queue=[player.currentTrack,...(player.upcomingTracks??[])];
  const selected=result.playlist?result.tracks:[select(query,result.tracks)];
  const tracks=[];
  for(const track of selected){
    if(!queue.some(t=>same(track,t)) && !tracks.some(t=>same(track,t))) tracks.push(track);
  }
  if(mix){
    const slots=100-(player.upcomingTracks?.length||0);
    if(slots<=0)return {full:true};
    tracks.splice(slots);
  }
  if(!tracks.length) return {duplicate:true};
  if(!valid())return {cancelled:true};
  const played=await player.play(result.playlist?{...result,tracks}:tracks[0],id);
  if(!played) throw Error('Playback rejected');
  return result.playlist?{tracks}:{track:tracks[0]};
}
