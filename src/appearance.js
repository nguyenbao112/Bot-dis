import {guildQueue} from './core.js';
export function styleBody(input){
 const [font,hex='#b388ff',...extra]=input.trim().toLowerCase().split(/\s+/);
 if(font==='reset'&&!input.trim().includes(' '))return {display_name_font_id:null,display_name_effect_id:null,display_name_colors:null};
 const id=new Map([['sakura',3],['jellybean',4],['modern',6],['8bit',8]]).get(font);
 if(!id||extra.length||!/^#[a-f0-9]{6}$/.test(hex))return null;
 return {display_name_font_id:id,display_name_effect_id:3,display_name_colors:[parseInt(hex.slice(1),16)]};
}
export async function setStyle(rest,id,input){
 const body=styleBody(input);
 if(!body)return 'Thử `B.style sakura #B388FF`. Font: sakura, jellybean, modern, 8bit. Bỏ kiểu: `B.style reset`.';
 const r=await rest.patch(`/guilds/${id}/members/@me`,{body});
 const s=r?.display_name_styles;
 const ok=body.display_name_font_id===null?s===null:s?.font_id===body.display_name_font_id&&s.effect_id===3&&s.colors?.[0]===body.display_name_colors[0];
 return ok?'✅ Discord đã xác nhận kiểu tên. Xem hồ sơ bot trong server này.':'Discord chưa xác nhận kiểu tên. Kiểm tra hồ sơ bot trước khi thử lại.';
}
export function voiceLabel(p){
 if(!p?.currentTrack)return null;
 return `${p.isPaused?'⏸️':'🎵'} ${String(p.currentTrack.title||'Luna Music').replace(/[\r\n]+/g,' ').slice(0,180)}`;
}
// Reclaim only the opted-in room. Manual edits revoke ownership.
export function voiceLabels(rest,onEdit=()=>{}){
 const active=new Map(),run=guildQueue();
 function observe(channel,status){
  for(const [id,s] of active)if(s.channel===channel&&status!==s.text&&status!==s.pending){active.delete(id);onEdit(id,channel)}
 }
 function update(id,channel,p,enable=false){return run(id,async()=>{
  let s=active.get(id);

  if(s&&s.channel!==channel){active.delete(id);await rest.put(`/channels/${s.channel}/voice-status`,{body:{status:null}});s=null}
  if(!s&&enable&&channel){s={channel};active.set(id,s)}
  if(!s)return true;
  const status=voiceLabel(p);if(s.text===status)return true;
  s.pending=status;
  try{await rest.put(`/channels/${channel}/voice-status`,{body:{status}});s.text=status;return true}
  catch(e){if(!Object.hasOwn(s,"text")||[403,404].includes(e.status))active.delete(id);throw e}finally{delete s.pending}
 })}
 function resume(id,channel,p,saved){
  if(!channel||saved!==channel)return Promise.resolve(false);
  return update(id,channel,p,true);
 }
 return {active,observe,update,resume};
}
