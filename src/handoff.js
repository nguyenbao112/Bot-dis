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
export async function savedRoom(client,id,room,valid,mark,sleep=wait){
 if(!room){mark('missing-room');return null}
 let reason='guild-unavailable';
 for(const delay of [0,2000,5000,10000]){
  if(delay)await sleep(delay);
  if(!valid())return null;
  const guild=client.guilds.cache.get(id);
  if(!guild||guild.available===false){mark('guild-unavailable');continue}
  try{
   if(!guild.members.me)await guild.members.fetchMe();
   const cached=guild.channels.cache.get(room);
   const ch=cached?.joinable&&cached.speakable!==false?cached:await guild.channels.fetch(room,{force:true});
   if(!valid())return null;
   if(ch&&(!ch.isVoiceBased()||ch.guildId!==id)){mark('invalid-room');return null}
   if(ch?.joinable&&ch.speakable!==false)return ch;
   reason=ch?'not-joinable-or-speakable':'room-unavailable';
  }catch(e){reason=errorTag(e);if(e.code===10003){mark('deleted-room');return null}}
  mark(`lookup ${reason}`);
 }
 mark('lookup exhausted');return null;
}
