import {segmentLabel,cancelSegment} from './segment.js';
import {icon,lunaText} from './icons.js';
import {EmbedBuilder,ActionRowBuilder,ButtonBuilder,StringSelectMenuBuilder} from 'discord.js';
import {filter,presets} from './audio.js';
import {control} from './controls.js';
import {canControl,MUSIC_ADMIN_ID} from './core.js';
const clock=ms=>`${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}`;
export function progress(ms,total){
  const t=Math.max(0,Math.min(Number(ms)||0,total||Infinity));
  if(!total || total<=0)return 'Thời lượng chưa rõ';
  const width=Math.max(2,16-clock(t).length-clock(total).length);
  const n=t>=total?width:Math.min(width-1,Math.round(t/total*width));
  return `\`${clock(t)} ${'━'.repeat(n)}●${'─'.repeat(width-n)} ${clock(total)}\``;
}
const modes={off:'Tắt',track:'Một bài',queue:'Cả hàng đợi'};
const labels={original:'Nguyên bản',crystal:'Crystal',deep:'Deep Bass',safe:'Safe',clarity:'Clarity',bass:'Bass Boost',lofi:'Lo-fi',nightcore:'Nightcore',vaporwave:'Vaporwave','8d':'8D · Tai nghe',karaoke:'Karaoke'};
export const themes={lavender:0xb39aff,sakura:0xff91ba,ocean:0x39cadd,galaxy:0x8564ff,midnight:0x736fa6,sunset:0xff8861,frost:0xa2dbff};
export function panel(p,t,user,keep,view={}){
  const q=p.upcomingTracks, loop=p.queue.getLoopMode();
  const active=Object.keys(labels).find(k=>presets.get(k)&&p.filter.hasFilter(presets.get(k)))||'original';
  const e=new EmbedBuilder().setColor(p.isPaused?0xffbf69:(themes[view.theme]??themes.lavender))
    .setAuthor({name:`${p.isPaused?'Ⅱ  TẠM DỪNG':'♫  ĐANG PHÁT'}   /   ${String(t.source||'Music').toUpperCase().slice(0,50)}`})
    .setTitle(String(t.title||'Không rõ tên bài').slice(0,250))
    .setDescription([
      String(t.author||t.metadata?.author||'').slice(0,80),
      t.isLive?'🔴 Trực tiếp':progress(p.getTime().current,t.duration),
      segmentLabel(p)||'',
      [lunaText(`🔊 ${p.volume}%`),lunaText(`🔁 ${modes[loop]||'Tắt'}`),lunaText(`📋 ${q.length} bài`)].join(' · '),
      [lunaText(`🎛️ ${labels[active]}`),`24/7 ${keep?'✓':'–'}`,lunaText(`📻 ${p.autoPlay()?'Bật':'Tắt'}`)].join(' · '),
      q.length?lunaText(`⏭️ ${String(q[0].title||'Không rõ').slice(0,60)}`):''
    ].join('\n').trim())
    .setFooter({text:`${String(user||'Ẩn danh').slice(0,50)}   •   Luna Music`});
  for(const [key,url] of [['setURL',t.url],['setThumbnail',t.thumbnail]])try{if(/^https?:\/\//i.test(url)&&url.length<2048)e[key](new URL(url).href)}catch{}
  const time=p.getTime().current||0, noSeek=!!t.isLive||!(t.duration>0);
  const row=items=>new ActionRowBuilder().addComponents(...items.map(([id,key=id,style=2,disabled=false,label])=>{
    const b=new ButtonBuilder().setCustomId(id).setEmoji(icon(key)).setStyle(style).setDisabled(disabled);
    return label?b.setLabel(label):b;
  }));
  if(view.mini&&!view.open){
    e.setTitle(String(t.title||'Không rõ tên bài').slice(0,65)).setFooter(null).setDescription([
      String(t.author?.name||t.author||'').slice(0,48),
      t.isLive?'🔴 Trực tiếp':progress(time,t.duration),
      `${segmentLabel(p)?'A–B · ':''}${p.volume}% · ${q.length} bài chờ${keep?' · 24/7 ✓':''}`
    ].filter(Boolean).join('\n'));
    return {embeds:[e],components:[row([['prev','prev',2,!p.previousTracks.length],['toggle',p.isPaused?'play':'pause',1],['skip'],['heart'],['expand','eq',2,false,'Mở']])]};
  }
  const menu=new StringSelectMenuBuilder().setCustomId('eq').setPlaceholder('Chọn màu âm').addOptions(Object.entries(labels).map(([value,label])=>({value,label,emoji:icon('eq'),default:value===active})));
  return {embeds:[e],components:[
    row([['prev','prev',2,!p.previousTracks.length],['back','back',2,noSeek],['toggle',p.isPaused?'play':'pause',1],['forward','forward',2,noSeek||time+10000>=t.duration],['skip']]),
    row([['down','down',2,p.volume<=0],['up','up',2,p.volume>=200],['shuffle','shuffle',2,q.length<2],['loop',loop==='track'?'one':'loop',loop==='off'?2:3],['stop','stop',4]]),
    row([['queue','queue',2,false,`Hàng đợi · ${q.length}`],['autoplay','autoplay',p.autoPlay()?3:2,false,'Tự phát'],[view.mini?'collapse':'info','eq',2,false,view.mini?'Gọn':'Menu'],['heart']]),
    new ActionRowBuilder().addComponents(menu)]};
}
export async function action(p,i,stop){
  const id=i.user.id, key=i.customId;
  if(key==='queue')return p.upcomingTracks.slice(0,10).map((t,n)=>`${n+1}. ${String(t.title).slice(0,120)}`).join('\n')||'Chưa có bài chờ.';
  if(key==='info')return '**Luna  ·  Điều khiển**\nHàng 1: Bài trước · Lùi 10 giây · Phát/Tạm dừng · Tới 10 giây · Bài kế\nHàng 2: Giảm âm · Tăng âm · Trộn · Lặp · Dừng\nDùng `/seek` để chọn mốc hoặc `/help` để xem thêm.';
  const room=i.guild.members.me?.voice.channelId;
  if(id!==MUSIC_ADMIN_ID && (!canControl(p.currentTrack,id)||!room||room!==i.guild.members.cache.get(id)?.voice.channelId))return '🔒 Chỉ chủ bài trong phòng hoặc Music Admin được điều khiển.';
  if(key==='back'||key==='forward'){
    const t=p.currentTrack, ms=Math.max(0,Math.floor(p.getTime().current)+(key==='back'?-10000:10000));
    if(t?.isLive||!(ms<t?.duration))return 'Không thể tua đến mốc này.';
    cancelSegment(p);
    return await p.seek(ms)?undefined:'Nguồn không hỗ trợ tua.';
  }
  if(key==='eq')return filter(p,i.values[0]);
  if(key==='up'||key==='down'){await p.setVolume(Math.max(0,Math.min(200,p.volume+(key==='up'?10:-10))));return;}
  if(key==='toggle')return (await (p.isPaused?p.resume():p.pause()))===false?'Không thể đổi trạng thái.':undefined;
  if(key==='stop'){const result=await stop();return result==='summary'?undefined:result?'⏹️ Đã dừng nhạc.':'❌ Không thể dừng nhạc.';}
  if(key==='skip')return (await p[key]())===false?'Không thể thực hiện.':undefined;
  const arg=key==='loop'?{off:'track',track:'queue',queue:'off'}[p.queue.getLoopMode()]:key==='autoplay'?(p.autoPlay()?'off':'on'):'';
  return control(p,key,arg,id,true);
}
