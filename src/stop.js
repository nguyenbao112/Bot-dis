export async function stopPlayback(player,panels,close,user,keep=false,schedule=setTimeout){
  const id=player.guildId, before=panels.get(id), message=before?.message;
  if(before?.stopping)return false;
  const title=String(player.currentTrack?.title||'Không rõ').slice(0,250);
  if(message)before.stopping=true;
  let stopped=false;
  try{
    stopped=(await player.stop())!==false;
    if(!stopped)return false;
    if(before && panels.get(id)===before)close(id);
    if(message){
      const summary={components:[],embeds:[{color:0xb39aff,author:{name:'LUNA  /  NHẠC'},title:'⏹️ Đã kết thúc phiên nghe nhạc',fields:[
        {name:'Bài cuối',value:title},
        {name:'Dừng bởi',value:`<@${user}>`,inline:true},
        {name:'Chế độ 24/7',value:keep?'Đang bật':'Đang tắt',inline:true}
      ],footer:{text:'Dùng /play để nghe tiếp  •  Tự xóa sau 15 giây'}}]};
      try{const target=before.fixed?await message.channel.send(summary):message;if(!before.fixed)await message.edit(summary);schedule(()=>target.delete().catch(()=>{}),15000).unref?.();}
      catch{if(!before.fixed)await message.delete().catch(()=>{});return true;}
      return 'summary';
    }
    return true;
  }finally{
    if(message && !stopped){before.stopping=false;if(!before.fixed&&panels.get(id)!==before)await message.delete().catch(()=>{});}
  }
}
