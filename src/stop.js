export async function stopPlayback(player,panels,close){
  const id=player.guildId, before=panels.get(id);
  if(await player.stop()===false)return false;
  if(before && panels.get(id)===before)close(id);
  return true;
}
