// Discord remains authoritative for membership. Never pull the bot back after a kick.
export function guardian({active,room,log=console.log,schedule=setTimeout}){
 const seen=new WeakSet();
 return (player,connection)=>{
  if(!connection?.on||seen.has(connection))return;
  seen.add(connection);
  let generation=0,attempts=0;
  connection.on('stateChange',(_,next)=>{
   const token=++generation;
   if(next.status==='ready'){attempts=0;return;}
   if(next.status!=='disconnected')return;
   log(`[Voice] disconnected reason=${next.reason} code=${next.closeCode??'-'}`);
   if(next.reason===3||next.closeCode===4014||!active(player))return;
   const check=()=>{
    if(token!==generation||!active(player)||connection.state.status!=='disconnected'||player.connection!==connection)return;
    const ch=room(player);
    if(!ch?.joinable||!ch.speakable||ch.id!==connection.joinConfig?.channelId)return;
    if(attempts>=3)return;
    attempts++;
    try{log(`[Voice] recovery ${attempts}/3`);connection.rejoin();}catch(e){log(`[Voice] rejoin failed: ${e.name}`)}
    if(token===generation && attempts<3)schedule(check,1200).unref();
   };
   schedule(check,1200).unref();
  });
 };
}
