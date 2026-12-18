import {segment,cancelSegment} from './segment.js';
import {canControl,MUSIC_ADMIN_ID} from './core.js';
export const controls=['abrepeat','autoplay','loop','shuffle','previous','prev','seek','replay','remove','clear','history'];
export function parseTime(text){
  if(!/^\d{1,6}(:[0-5]\d){0,2}$/.test(text))return null;
  return text.split(':').reduce((s,v)=>s*60+Number(v),0)*1000;
}
export async function control(p,cmd,arg,id,sameRoom){
  if(!p)return '❌ Phiên nhạc đã kết thúc.';
  if(cmd==='history'){
    const rows=p.previousTracks.slice(-10).map(t=>'• '+String(t.title||'Không rõ').slice(0,120));
    return rows.length?'📜 **Lịch sử của phiên**\n'+rows.join('\n'):'📜 Chưa có bài trước.';
  }
  const admin=id===MUSIC_ADMIN_ID;
  if(!admin && !sameRoom)return '🔒 Hãy vào cùng phòng thoại với bot.';
  if(!admin && (cmd==='clear'||!canControl(p.currentTrack,id)))return '🔒 Bạn không có quyền thực hiện lệnh này.';
  const count=p.upcomingTracks.length;
  switch(cmd){
    case 'abrepeat':return segment(p,arg,parseTime);
    case 'autoplay': {
      if(!['on','off','status',''].includes(arg))return '❌ B.autoplay on | off | status';
      if(arg==='on'||arg==='off')p.autoPlay(arg==='on');
      return p.autoPlay()?'📻 Tự phát: bật.':'📻 Tự phát: tắt.';
    }
    case 'loop': {
      const mode=arg.toLowerCase()||'track';
      if(!['track','queue','off'].includes(mode))return '❌ B.loop track | queue | off';
      await p.loop(mode);
      return {track:'🔂 Lặp bài hiện tại.',queue:'🔁 Lặp hàng đợi.',off:'✅ Đã tắt lặp.'}[mode];
    }
    case 'shuffle':
      if(count<2)return '❌ Cần ít nhất hai bài chờ.';
      await p.shuffle();return '🔀 Đã trộn hàng đợi.';
    case 'prev':case 'previous':
      if(!p.previousTracks.length)return '❌ Chưa có bài trước.';
      return await p.previous()?'⏮️ Đã quay lại bài trước.':'❌ Không thể quay lại.';
    case 'replay':case 'seek': {
      const ms=cmd==='replay'?0:parseTime(arg);
      if(!p.currentTrack||p.currentTrack.isLive)return '❌ Không có bài có thể tua.';
      if(ms===null || (p.currentTrack.duration>0 && ms>=p.currentTrack.duration))return '❌ Mốc không hợp lệ. Ví dụ: `B.seek 1:30`.';
      cancelSegment(p);
      return await p.seek(ms)?(ms?`⏩ Đã tua đến ${arg}.`:'⏮️ Phát lại từ đầu.'):'❌ Nguồn không hỗ trợ tua.';
    }
    case 'remove':
      if(!/^[1-9]\d*$/.test(arg)||Number(arg)>count)return '❌ Chọn số thứ tự trong `B.q`.';
      return await p.remove(Number(arg)-1)?`🗑️ Đã xóa bài số ${arg}.`:'❌ Không thể xóa bài.';
    case 'clear':
      await p.clearQueue();return `🧹 Đã xóa ${count} bài chờ.`;
  }
}
