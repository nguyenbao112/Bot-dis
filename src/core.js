export const MUSIC_ADMIN_ID = '1243061570247069696';
export const canControl = (track,id) => Boolean(track && id && (id === MUSIC_ADMIN_ID || track.requestedBy === id));

export function eventGuard(limit=500, ttl=120000) {
  const events = new Map();
  return (id, now=Date.now()) => {
    if (events.get(id)>now) return false;
    events.delete(id);
    if (events.size>=limit) events.delete(events.keys().next().value);
    events.set(id,now+ttl);
    return true;
  };
}

export function guildQueue() {
  const tails = new Map();
  return async (guild, task) => {
    const pending = (tails.get(guild) ?? Promise.resolve()).then(task);
    const tail = pending.catch(()=>{});
    tails.set(guild,tail);
    try { return await pending; }
    finally { if (tails.get(guild)===tail) tails.delete(guild); }
  };
}
