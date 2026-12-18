export function unattended(state,channel,empty,enabled,now){
 if(!state.keep||!enabled||!empty||!channel){delete state.vacant;return false}
 if(state.vacant?.channel!==channel)state.vacant={channel,since:now};
 return now-state.vacant.since>=30000;
}
const delay={search:5000,play:3000,button:1000};
export function cooldown(){
 const deadlines=new Map();
 return (guild,user,type,now=Date.now())=>{
  const key=`${guild}:${user}:${type}`;
  const left=(deadlines.get(key)||0)-now;
  if(left>0)return Math.ceil(left/1000);
  deadlines.delete(key);
  if(deadlines.size>=5000)deadlines.delete(deadlines.keys().next().value);
  deadlines.set(key,now+delay[type]);return 0;
 };
}
