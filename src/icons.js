import {readFileSync} from 'node:fs';
const fallback={prev:'⏮️',back:'⏪',play:'▶️',pause:'⏸️',forward:'⏩',skip:'⏭️',down:'🔉',up:'🔊',shuffle:'🔀',loop:'🔁',one:'🔂',stop:'⏹️',queue:'📋',autoplay:'📻',eq:'🎛️'};
const icons=new Map();
export const icon=k=>icons.get(k)??fallback[k];
export async function syncIcons(api){
  if(process.env.CUSTOM_ICONS==='off')return;
  try{
    const all=await api.fetch();
    for(const key of Object.keys(fallback)){
      const name='bd_luna_'+key+(['back','forward'].includes(key)?'_v2':'');
      const emoji=all.find(e=>e.name===name)??await api.create({name,attachment:readFileSync(new URL(`../icons/${key}.png`,import.meta.url))});
      icons.set(key,{id:emoji.id,name});
    }
    console.log('Luna icons:',icons.size);
  }catch(e){console.warn('Luna icons: using fallback',e.code??e.name,e.message)}
}
