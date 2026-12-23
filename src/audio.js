import {studio,studioNames} from './studio.js';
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
for(const key of studioNames)presets.set(key,key);
export async function restoreEQ(f,key){
 if(!key||![...presets.values()].includes(key))return false;
 return f.applyFilter(studio(key)??key);
}
const switching=new WeakSet();
export async function filter(p,name){
  if(!presets.has(name))return '❌ B.filter crystal | deep | safe | clarity | bass | lofi | nightcore | vaporwave | 8d | karaoke | original';
  const target=presets.get(name), f=p.filter;
  if(switching.has(p))return 'Đang đổi hiệu ứng, chờ một chút nhé.';
  if(target && f.hasFilter(target))return `🎛️ Đang dùng ${name}.`;
  if(!target&&!f.getFilterString())return '🎛️ Đang dùng âm thanh gốc.';
  if(p.currentTrack){
    // ZiPlayer 1.0.5 clearFilters/applyFilter each force a restart at zero.
    // Stage one preset and refresh once using the current millisecond offset.
    if(p.currentTrack.isLive)return '❌ Không đổi hiệu ứng giữa livestream.';
    if(!Array.isArray(f.activeFilters)||typeof p.refreshPlayerResource!=='function')return '❌ Không thể giữ vị trí bài này.';
    const preset=target&&(studio(target)??f.getAvailableFilters?.().find(x=>x.name===target));
    if(target&&!preset)return '❌ Hiệu ứng chưa được hỗ trợ.';
    const old=f.activeFilters,next=target?[preset]:[],wasPlaying=Boolean(p.isPlaying&&!p.isPaused);
    switching.add(p);
    let pausedForFilter=false,message='❌ Không thể đổi hiệu ứng ở vị trí hiện tại.';
    try{
      if(wasPlaying){
        if(typeof p.pause!=='function'||!await p.pause())throw Error('Pause failed');
        pausedForFilter=true;
      }
      const ms=p.getTime().current;
      if(!Number.isFinite(ms)||ms<0)throw Error('Invalid position');
      f.activeFilters=next;
      if(!await p.refreshPlayerResource(Math.floor(ms)))throw Error('Refresh failed');
      message=`🎛️ Âm thanh: **${name}**`;
    }catch{
      if(f.activeFilters===next)f.activeFilters=old;
    }finally{
      if(pausedForFilter){
        let resumed=false;
        try{resumed=await p.resume?.()===true}catch{}
        resumed ||= Boolean(p.isPlaying&&!p.isPaused);
        if(!resumed){
          const deadline=Date.now()+750;
          while(Date.now()<deadline){
            await new Promise(resolve=>setTimeout(resolve,50));
            if(p.isPlaying&&!p.isPaused){resumed=true;break}
          }
        }
        if(!resumed)message='⚠️ Đã đổi hiệu ứng nhưng không phát lại được. Dùng `B.resume` để tiếp tục.';
      }
      switching.delete(p);
    }
    return message;
  }
  if(f.getFilterString() && !await f.clearFilters())return '❌ Không thể gỡ bộ lọc cũ.';
  if(target && !await restoreEQ(f,target))return '❌ Không thể áp dụng bộ lọc.';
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
