// A voice-state removal alone does not identify an actor or prove a kick.
export function voiceExit({schedule=setTimeout,delay=3000}={}){
 const joined=new Map();
 function ready(id,room){if(room)joined.set(id,{room})}
 function forget(id){joined.delete(id)}
 function lost(id,room,stillOut,notify){
  const entry=joined.get(id);
  if(!entry||entry.room!==room||entry.pending)return;
  entry.pending=true;
  schedule(()=>{
   if(joined.get(id)!==entry)return;
   forget(id);
   if(stillOut())notify(`⚠️ **Bot đã bị ngắt khỏi <#${room}>.**\nVào phòng thoại rồi dùng \`/join\` hoặc \`B.play\` để gọi bot lại.`);
  },delay).unref();
 }
 return {ready,forget,lost};
}
