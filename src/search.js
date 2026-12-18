const sessions=new Map(),pending=new Set();
const sources=['all','soundcloud','youtube'];
const clean=s=>String(s||'').replace(/[\r\n@`*_~|<>]/g,' ').trim();
function prune(){for(const [key,s] of sessions)if(Date.now()>=s.until)sessions.delete(key)}
export function suggest(guild,user,q){
 prune();const names=new Set();
 for(const s of sessions.values())if(s.guild===guild&&s.user===user)for(const t of s.tracks){
  if(t.title.toLowerCase().includes(q.trim().toLowerCase()))names.add(t.title);
 }
 return [...names].slice(-5).map(name=>({name,value:name}));
}
function display(key,s,source){
 const tracks=s.tracks.filter(t=>source==='all'||source===t.source).slice(0,5);
 const rows=[];
 if(tracks.length)rows.push({type:1,components:[{type:3,custom_id:`find:${key}:pick`,placeholder:'Chọn bài để phát hoặc thêm vào hàng đợi',options:tracks.map((t,i)=>({label:`${i+1}. ${t.title}`,description:t.info,value:String(s.tracks.indexOf(t))}))}]});
 rows.push({type:1,components:sources.map((x,i)=>({type:2,custom_id:`find:${key}:${x}`,label:['Tất cả','SoundCloud','YouTube'][i],style:x===source?1:2,disabled:x===source||!s.tracks.some(t=>x==='all'||x===t.source)}))});
 return {embeds:[{title:'🔎 Luna Search',color:0x995af7,description:tracks.map((t,i)=>`**${i+1}. ${t.title}**\n${t.info}`).join('\n\n'),footer:{text:'Chỉ người tìm được chọn • Có hiệu lực 60 giây'}}],components:rows,allowedMentions:{parse:[]}};
}
export async function findSongs(player,msg,q){
 const user=msg.author.id,guild=msg.guildId,key=msg.id;
 if(pending.has(user)||pending.size>=6)return 'Đang tìm nhạc, thử lại sau vài giây nhé.';
 pending.add(user);
 try{
  const lists=await Promise.all(sources.slice(1).map(async source=>{
   try{
    const signal=AbortSignal.timeout(8000);
    const r=await Promise.race([player.search(q,{plugin:source,requestedBy:user,signal}),new Promise(resolve=>signal.addEventListener('abort',()=>resolve(null),{once:true}))]);
    return (r?.tracks||[]).filter(t=>t.source===source&&/^https?:\/\//i.test(t.url)).slice(0,5).map(t=>{
     const sec=Math.floor(t.duration/1000),time=sec>0?`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')} · `:'';
     return {source,title:clean(t.title).slice(0,90)||'Không tên',url:t.url,info:`${time}${source==='youtube'?'YouTube':'SoundCloud'} · ${clean(t.author?.name||t.author).slice(0,55)}`};
    });
   }catch{return []}
  }));
  const tracks=[];for(let n=0;n<5;n++)for(const list of lists)if(list[n]&&!tracks.some(t=>t.url===list[n].url))tracks.push(list[n]);
  if(!tracks.length)return 'Không tìm được bài. Thử thêm tên ca sĩ hoặc dùng /play với link.';
  prune();if(sessions.size>=100)sessions.delete(sessions.keys().next().value);
  const s={tracks,user,guild,until:Date.now()+60000};sessions.set(key,s);return display(key,s,'all');
 }finally{pending.delete(user)}
}
export function choose(i){
 prune();const [,key,op]=i.customId.split(':'),s=sessions.get(key);
 if(!s||s.guild!==i.guildId)return {error:'Đã hết hạn. Dùng /search để tìm lại.'};
 if(i.user.id!==s.user)return {error:'Chỉ người tìm được chọn. Bạn có thể dùng /search riêng.'};
 if(sources.includes(op))return {view:display(key,s,op)};
 const song=s.tracks[Number(i.values?.[0])];
 return op==='pick'&&song?{url:song.url}:{error:'Bài không hợp lệ.'};
}
