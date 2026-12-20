export const roomRequests=new Set(['play','p','sc','scplay','join','search','pn','playnext']);
export class RoomError extends Error {}
function isDisposedConnect(error){
 for(let e=error;e;e=e.cause){
  if(e.name==='BusRequestError'&&e.reason==='disposed'&&e.inputType==='connection.connect')return true;
  if(String(e.message||'').includes('Bus was disposed while awaiting reply to "connection.connect"'))return true;
 }
 return false;
}
export async function retryDisposedConnect(connect,recreate){
 try{return await connect()}
 catch(error){
  if(!isDisposedConnect(error))throw error;
  await recreate(error);
  return await connect();
 }
}
export function roomBlock(p,room,target,keep){
 if(!room||room===target)return null;
 if(keep)return '🔒 Bot đang giữ phòng khác theo 24/7. Hãy vào cùng phòng hoặc nhờ Music Admin tắt 24/7.';
 if(p?.isPlaying||p?.isPaused||p?.currentTrack||p?.upcomingTracks?.length)return '🔒 Phòng khác đang có phiên nhạc. Hãy vào cùng phòng với bot hoặc chờ hết nhạc.';
 return null;
}
// Called inside the guild FIFO. ZiPlayer 1.0.5 reuses a ready connection even
// when connect() receives a different channel. Release the local transport first.
export async function followRoom(p,target,read,watch){
 const id=target.id;
 function check(){
  const {caller,room,keep,valid}=read();
  if(!valid||caller!==id)throw new RoomError('Bạn đã đổi phòng hoặc phiên đã kết thúc. Hãy gọi lại lệnh.');
  const denial=roomBlock(p,room||p.connection?.joinConfig?.channelId,id,keep);
  if(denial)throw new RoomError(denial);
  return room;
 }
 const room=check(),old=p.connection;
 if(old&&room===id&&old.state?.status==='ready')return;
 if(!target.joinable||!target.speakable)throw new RoomError('❌ Bot cần quyền Kết nối và Nói trong phòng của bạn.');
 if(old){await p.disconnect({silent:true});check()}
 const conn=await p.connect(target,{selfDeaf:true});
 watch(conn);
 if(check()!==id)throw new RoomError('Chưa xác nhận được phòng mới. Không phát nhạc ở phòng cũ.');
}
