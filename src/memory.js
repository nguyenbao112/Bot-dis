import {presets} from './audio.js';
import {guildQueue} from './core.js';
export function snapshot(t){
 if(!t || !/^https?:\/\//i.test(t.url||''))return null;
 const {id,title,url,source,duration,thumbnail,author,isLive,requestedBy}=t;
 return {id,title,url,source,duration,thumbnail,author,isLive,requestedBy:typeof requestedBy==='string'?requestedBy:requestedBy?.id};
}
export function capture(p){
 const eq=[...presets.values()].find(x=>x&&p.filter.hasFilter(x));
 return {volume:p.volume,loop:p.queue.getLoopMode(),auto:p.autoPlay(),eq:eq||null,
 current:snapshot(p.currentTrack),position:Math.floor(p.getTime().current/15000)*15000,paused:p.isPaused,
 queue:p.upcomingTracks.slice(0,100).map(snapshot).filter(Boolean)};
}
export function memory(pool){
 const rows=new Map(), saved=new Map(),serialize=guildQueue();let ready=false;
 async function load(){
  if(!pool)return;
  await pool.query('CREATE TABLE IF NOT EXISTS luna_music (guild_id text PRIMARY KEY, data jsonb NOT NULL)');
  const {rows:list}=await pool.query('SELECT guild_id,data FROM luna_music');
  for(const {guild_id,data} of list){saved.set(guild_id,JSON.stringify(data));rows.set(guild_id,{...data,...rows.get(guild_id)})}
  ready=true;
 }
 function save(id,patch){
  const previous=rows.get(id);
  const data={...previous,...patch};
  // A gateway disconnect clears live membership, not the next startup target.
  if(data.keep){
   const home=patch.voice||previous?.homeVoice||previous?.voice;
   if(home)data.homeVoice=home;
  }else delete data.homeVoice;
  rows.set(id,data);
  if(!ready)return Promise.resolve(false);
  return serialize(id,async()=>{
   const json=JSON.stringify(rows.get(id));if(saved.get(id)===json)return true;
   await pool.query('INSERT INTO luna_music(guild_id,data) VALUES($1,$2::jsonb) ON CONFLICT(guild_id) DO UPDATE SET data=EXCLUDED.data',[id,json]);
   saved.set(id,json);return true;
  }).catch(e=>{console.warn('[DB] music save failed',e.code);return false});
 }
 return {rows,load,save};
}
export function ended(title,keep){return {embeds:[{color:0xb39aff,author:{name:'LUNA  /  NHẠC'},title:'🎧 Hàng đợi đã hết',description:`Bài cuối: **${String(title||'Không rõ').slice(0,200)}**\nDùng \`/play\` để nghe tiếp.`,footer:{text:keep?'24/7 đang bật · Mình vẫn ở trong phòng':'Mình sẽ rời phòng nếu không có bài mới.'}}],allowedMentions:{parse:[]}}}
