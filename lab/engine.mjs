// Per-guild ownership, no automatic fallback during playback.
export class Engines {
 #active=new Map();
 attach(id,adapter){
  if(this.#active.has(id))throw Error('Voice session already owned');
  this.#active.set(id,adapter);
  return ()=>{if(this.#active.get(id)===adapter)this.#active.delete(id)};
 }
 async effect(id,key){
  const player=this.#active.get(id);if(!player)throw Error('No session');
  return player.effect(key);
 }
}
export const zi=(player,filter)=>({effect:key=>filter(player,key)});
const curves=new Map([['original',[]],['bass',[.20,.16,.12,.08]],['clarity',[0,0,0,0,0,0,0,0,.03,.06,.09,.10,.08,.05]]]);
export function dp(queue){
 return {effect(key){
  const eq=queue.filters.equalizer,curve=curves.get(key);
  if(!eq||eq.disabled||!curve)throw Error('EQ unavailable or unsupported preset');
  eq.setEQ(Array.from({length:15},(_,band)=>({band,gain:curve[band]??0})));
  return key;
 }};
}
