import {same} from './match.js';
export const presets=new Map(Object.entries({'8d':'8D',karaoke:'karaoke',clarity:'trebleboost',bass:'bassboost',lofi:'lofi',nightcore:'nightcore',vaporwave:'vaporwave',original:null,reset:null}));
export function options({normalize=false,fade=0,preload=true}={}){
  return {loudnessNormalization:{enabled:normalize,autoDisableInLowPerformance:true},
    crossfade:{enabled:fade>0,autoEnable:false,durationMs:fade*1000,autoDisableInLowPerformance:true},
    preload:{enabled:preload,autoDisableInLowPerformance:true}};
}
export function configure(cfg,cmd,arg){
  if(cmd==='crossfade'){
    if(!/^(off|[1-8])$/.test(arg))return '❌ B.crossfade off | 1–8 giây';
    cfg.fade=Number(arg)||0;
  } else {
    if(!['on','off'].includes(arg))return `❌ B.${cmd} on | off`;
    cfg[cmd==='normalize'?'normalize':'preload']=arg==='on';
  }
  return '✅ Đã cập nhật. Áp dụng khi tạo trình phát mới.';
}
export async function filter(p,name){
  if(!presets.has(name))return '❌ B.filter clarity | bass | lofi | nightcore | vaporwave | 8d | karaoke | original';
  const target=presets.get(name), f=p.filter;
  if(target && f.hasFilter(target))return `🎛️ Đang dùng ${name}.`;
  if(f.getFilterString() && !await f.clearFilters())return '❌ Không thể gỡ bộ lọc cũ.';
  if(target && !await f.applyFilter(target))return '❌ Không thể áp dụng bộ lọc.';
  return `🎛️ Âm thanh: **${name}**`;
}
export async function prioritize(p,track){
  const i=p.upcomingTracks.findIndex(t=>t===track||same(t,track));
  if(i<0)return false;
  if(i===0)return true;
  if(!p.queue.move(i,0))return false;
  await p.safeCancelPreload();
  return true;
}
const watched=new WeakSet();
export function watch(p,conn,current){
  if(!conn?.on || watched.has(conn))return;
  watched.add(conn);
  let saved;
  conn.on('stateChange',(old,next)=>{
    if(next.status==='destroyed'){saved=null;return;}
    if(old.status==='ready' && next.status!=='ready'){
      const track=p.currentTrack;
      saved=track && !track.isLive && p.isPlaying && !p.isPaused ? {track,ms:p.getTime().current}:null;
    }
    if(next.status!=='ready'||!saved)return;
    const {track,ms}=saved;saved=null;
    if(current()===p && p.currentTrack===track && !p.isPaused && ms>2000 && ms<track.duration && p.getTime().current<ms-2000){
      Promise.resolve().then(()=>p.seek(ms)).catch(e=>console.warn('Resume:',e.message));
    }
  });
}
