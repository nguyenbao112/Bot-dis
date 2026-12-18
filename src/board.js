import {guildQueue} from './core.js';
export const standby=()=>({components:[],embeds:[{color:0xb39aff,author:{name:'LUNA  /  MUSIC'},title:'Sẵn sàng nghe nhạc',description:'Vào phòng thoại và dùng `/play` hoặc `B.p` để chọn bài.\nDùng `/help` để xem hướng dẫn.'}]});
export function boards(client,store){
 const run=guildQueue();
 const get=id=>store.rows.get(id)?.board;
 const channel=id=>{const c=client.channels.cache.get(get(id)?.channel);return c?.guildId===id?c:null};
 async function write(id,c,data){
  const prev=get(id);
  if(prev?.message&&prev.channel===c.id){
   try{return await c.messages.edit(prev.message,data)}catch(e){if(e.code!==10008)throw e}
  }
  const m=await c.send(data);
  await store.save(id,{board:{channel:c.id,message:m.id}});
  return m;
 }
 return {channel,
  enable:(id,c)=>run(id,async()=>{
   if(get(id)&&get(id).channel!==c.id)return '❌ Dùng B.panel off trước khi đổi kênh.';
   await write(id,c,standby());return '✅ Đã bật bảng Luna cố định trong kênh này.';
  }),
  disable:id=>run(id,async()=>{
   const old=get(id);if(old)await channel(id)?.messages.delete(old.message).catch(()=>{});
   await store.save(id,{board:null});return '✅ Đã tắt bảng cố định.';
  }),
  show:(id,c,data)=>run(id,()=>write(id,c,data)),
  idle:(id,m)=>run(id,async()=>{if(get(id)?.message===m.id)await m.edit(standby())}).catch(()=>{}),
  reset:id=>run(id,async()=>{const c=channel(id);if(c)await write(id,c,standby())}).catch(e=>console.warn('Board reset',e.code))
 };
}
