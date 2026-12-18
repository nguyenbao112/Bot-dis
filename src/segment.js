const loops=new WeakMap();
export function cancelSegment(p){const state=loops.get(p);if(state)clearTimeout(state.timer);loops.delete(p)}
export function segmentLabel(p){const s=loops.get(p);return s&&s.track===p.currentTrack?s.label:null}
export async function segment(p,arg,parse,schedule=setTimeout){
 const parts=arg.trim().split(/\s+/);
 if(!arg||arg==='status')return segmentLabel(p)||'Chưa lặp đoạn. Ví dụ: `B.abrepeat 0:45 1:30`.';
 if(arg==='off'){cancelSegment(p);return 'Đã tắt lặp đoạn.'}
 const track=p.currentTrack;
 if(!track||track.isLive||!Number.isFinite(track.duration)||track.duration<=0)return '❌ Cần một bài có thời lượng, không phải phát trực tiếp.';
 const [a,b]=parts.map(parse);
 if(parts.length!==2||a==null||b==null||b-a<5000||b>track.duration)return '❌ Dùng `B.abrepeat 0:45 1:30`. Đoạn dài ít nhất 5 giây và nằm trong bài.';
 if(p.isPaused)return 'Hãy phát tiếp trước khi đặt đoạn lặp.';
 cancelSegment(p);
 const s={track,label:`A–B · ${parts.join(' → ')}`};loops.set(p,s);
 const active=()=>loops.get(p)===s&&p.currentTrack===track;
 function fail(){if(loops.get(p)===s)cancelSegment(p)}
 function arm(ms){if(active())s.timer=schedule(tick,Math.min(750,Math.max(100,ms))).unref()}
 async function tick(){
  if(!active())return fail();
  try{
   if(p.isPaused||!p.isPlaying)return arm(750);
   const left=b-p.getTime().current;
   if(left>0)return arm(left);
   if(!await p.seek(a))return fail();
   arm(750);
  }catch{fail()}
 }
 try{if(!await p.seek(a)||!active())throw Error();arm(b-a);return `🔁 ${s.label} · Tắt: B.abrepeat off`}
 catch{fail();return '❌ Không thể tua đến đầu đoạn.'}
}
