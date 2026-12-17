import {EmbedBuilder,ActionRowBuilder,ButtonBuilder,StringSelectMenuBuilder} from 'discord.js';
import {filter,presets} from './audio.js';
import {control} from './controls.js';
import {canControl,MUSIC_ADMIN_ID} from './core.js';
const clock=ms=>`${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}`;
export function progress(ms,total){
  const t=Math.max(0,Math.min(Number(ms)||0,total||Infinity));
  if(!total || total<=0)return 'Thời lượng chưa rõ';
  const n=Math.round(t/total*14);
  return `\`${clock(t)} ${'━'.repeat(n)}●${'─'.repeat(14-n)} ${clock(total)}\``;
}
const modes={off:'Tắt',track:'Một bài',queue:'Cả hàng đợi'};
const labels={original:'Nguyên bản',clarity:'Clarity',bass:'Bass Boost',lofi:'Lo-fi',nightcore:'Nightcore',vaporwave:'Vaporwave'};
export function panel(p,t,user,keep){
  const q=p.upcomingTracks, loop=p.queue.getLoopMode();
  const active=Object.keys(labels).find(k=>presets.get(k)&&p.filter.hasFilter(presets.get(k)))||'original';
  const e=new EmbedBuilder().setColor(p.isPaused?0xffbf69:0x9985ff)
    .setAuthor({name:`${p.isPaused?'Ⅱ  TẠM DỪNG':'♫  ĐANG PHÁT'}   /   ${String(t.source||'Music').toUpperCase().slice(0,50)}`})
    .setTitle(String(t.title||'Không rõ tên bài').slice(0,250))
    .setDescription([String(t.author||'').slice(0,120),t.isLive?'🔴 Trực tiếp':progress(p.getTime().current,t.duration)].filter(Boolean).join('\n\n'))
    .addFields(...[['Âm lượng',`${p.volume}%`],['Lặp',modes[loop]||'Tắt'],['Bộ lọc',labels[active]],['Hàng đợi',`${q.length} bài`],['24/7',keep?'Bật':'Tắt'],['Tự phát',p.autoPlay()?'Bật':'Tắt']].map(([name,value])=>({name,value,inline:true})))
    .setFooter({text:`Yêu cầu bởi ${String(user||'Ẩn danh').slice(0,100)}   •   Bot-dis Music`});
  if(q.length)e.addFields({name:'Tiếp theo',value:String(q[0].title||'Không rõ').slice(0,200)});
  for(const [key,url] of [['setURL',t.url],['setThumbnail',t.thumbnail]])try{if(/^https?:\/\//i.test(url)&&url.length<2048)e[key](new URL(url).href)}catch{}
  const row=items=>new ActionRowBuilder().addComponents(...items.map(([id,emoji,style=2])=>new ButtonBuilder().setCustomId(id).setEmoji(emoji).setStyle(style)));
  const menu=new StringSelectMenuBuilder().setCustomId('eq').setPlaceholder('🎛️  Chọn bộ lọc âm thanh').addOptions(Object.entries(labels).map(([value,label])=>({value,label,default:value===active})));
  return {embeds:[e],components:[row([['prev','⏮️'],['toggle',p.isPaused?'▶️':'⏸️',1],['skip','⏭️'],['loop','🔁',loop==='off'?2:3],['stop','⏹️',4]]),row([['down','🔉'],['up','🔊'],['shuffle','🔀'],['queue','📋'],['autoplay','📻',p.autoPlay()?3:2]]),new ActionRowBuilder().addComponents(menu)]};
}
export async function action(p,i){
  const id=i.user.id, key=i.customId;
  if(key==='queue')return p.upcomingTracks.slice(0,10).map((t,n)=>`${n+1}. ${String(t.title).slice(0,120)}`).join('\n')||'Chưa có bài chờ.';
  const room=i.guild.members.me?.voice.channelId;
  if(id!==MUSIC_ADMIN_ID && (!canControl(p.currentTrack,id)||!room||room!==i.guild.members.cache.get(id)?.voice.channelId))return '🔒 Chỉ chủ bài trong phòng hoặc Music Admin được điều khiển.';
  if(key==='eq')return filter(p,i.values[0]);
  if(key==='up'||key==='down'){await p.setVolume(Math.max(0,Math.min(200,p.volume+(key==='up'?10:-10))));return;}
  if(key==='toggle')return (await (p.isPaused?p.resume():p.pause()))===false?'Không thể đổi trạng thái.':undefined;
  if(key==='skip'||key==='stop')return (await p[key]())===false?'Không thể thực hiện.':undefined;
  const arg=key==='loop'?{off:'track',track:'queue',queue:'off'}[p.queue.getLoopMode()]:key==='autoplay'?(p.autoPlay()?'off':'on'):'';
  return control(p,key,arg,id,true);
}
