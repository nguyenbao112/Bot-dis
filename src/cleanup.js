// Only schedule messages returned by our own command replies, never channel history.
export function lifetime(command,text='') {
  if (/^(❌|🔒)/u.test(text)) return 20000;
  if (/^🔎/u.test(text)) return 600000;
  if (['help','h','history','queue','q','np','nowplaying'].includes(command)) return 120000;
  return 60000;
}
export function cleanup(schedule=setTimeout,cancel=clearTimeout) {
  const pending=new Map();
  return (message,command,text,remove)=>{
    if(!message?.id || message.flags?.has?.(64) || (!remove && !message.delete)) return message;
    const id=message.id;
    if(pending.has(id))cancel(pending.get(id));
    const timer=schedule(async()=>{
      pending.delete(id);
      try {await (remove ? remove() : message.delete());}
      catch(e){if(![10008,10015].includes(e.code))console.warn('Reply cleanup:',e.code??e.name);}
    },lifetime(command,text));
    timer.unref?.();
    pending.set(id,timer);
    return message;
  };
}
