import {setTimeout as wait} from 'node:timers/promises';
export function errorTag(e){
 const msg=String(e?.message??'');
 const kind=/timeout|timed out|aborted/i.test(msg)?'timeout-or-abort':/permission|access/i.test(msg)?'permission':/disconnect|destroy/i.test(msg)?'disconnected':'other';
 return `${e?.name||'Error'} code=${String(e?.code??'none').replace(/[^a-z0-9_-]/gi,'').slice(0,30)} kind=${kind}`;
}
export async function connectSaved({player,channel,valid,mark,sleep=wait}){
 for(const [i,delay] of [0,4000,10000].entries()){
  if(delay)await sleep(delay);
  if(!valid()||!channel.joinable||channel.speakable===false)return null;
  const room=channel.guild.members.me?.voice.channelId;
  if(room&&room!==channel.id)return null;
  mark(`connect attempt=${i+1}/3`);
  try{
   const conn=await player.connect(channel,{selfDeaf:true});
   return valid()?conn:null;
  }catch(e){
   mark(`connect failed ${errorTag(e)}`);
   if(!valid()||i===2||[4014,403,50001,50013].includes(Number(e.code))||player.connection?.state?.closeCode===4014||/4014|missing access|permission/i.test(e.message))throw e;
   // Discard a failed local transport without sending Discord a leave packet.
   const c=player.connection;
   if(c?.state?.status==='ready')return c;
   if(c&&c.state.status!=='destroyed')c.destroy(false);
  }
 }
}
export function handoff(player){
 const conn=player?.connection;
 if(conn&&conn.state.status!=='destroyed')conn.destroy(false);
}
