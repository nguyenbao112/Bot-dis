import {readFileSync} from 'node:fs';
export const helpKeys='listen melody deck repeat list mixer voice crown heart eq find moon'.split(' ');
const fallback={heart:'💜',yes:'✅',no:'❌',lock:'🔒',find:'🔎',mute:'🔇',signal:'📡',add:'🎶',exit:'👋',bin:'🗑️',moon:'🌙',listen:'🎧',melody:'🎵',deck:'⏯️',repeat:'⏱️',list:'📋',mixer:'🎛️',voice:'🔊',crown:'👑',prev:'⏮️',back:'⏪',play:'▶️',pause:'⏸️',forward:'⏩',skip:'⏭️',down:'🔉',up:'🔊',shuffle:'🔀',loop:'🔁',one:'🔂',stop:'⏹️',queue:'📋',autoplay:'📻',eq:'🎛️'};
const icons=new Map();
export const icon=k=>icons.get(k)??fallback[k];
export async function syncIcons(api){
  if(process.env.CUSTOM_ICONS==='off')return;
  try{
    const all=await api.fetch();
    for(const key of Object.keys(fallback)){
      const name='bd_luna_'+key+(['back','forward'].includes(key)?'_v2':'');
      try {
      const emoji=all.find(e=>e.name===name)??await api.create({name,attachment:readFileSync(new URL(`../icons/${key}.png`,import.meta.url))});
      icons.set(key,{id:emoji.id,name});
      }catch(e){console.warn('Luna icon',key,e.code,e.message);if(e.code!==50035)break;}
    }
    console.log('Luna icons:',icons.size);
  }catch(e){console.warn('Luna icons: using fallback',e.code??e.name,e.message)}
}
const prefixes=Object.entries(fallback).map(([k,v])=>[v,k]).concat([['📜','list'],['♾️','loop'],['📌','listen'],['🏓','signal'],['🧹','bin'],['⚠️','no'],['⚙️','mixer']]);
export function lunaText(text){
 for(const [symbol,key] of prefixes){
  if(!text.startsWith(symbol))continue;
  const e=icons.get(key);
  return e?`<:${e.name}:${e.id}>`+text.slice(symbol.length):text;
 }
 return text;
}
