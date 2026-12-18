// One row per consenting requester. Concurrent starts append atomically.
export function personal(pool){
 let init;
 async function db(){
  init??=pool.query(`CREATE TABLE IF NOT EXISTS luna_recent(owner TEXT PRIMARY KEY, songs JSONB NOT NULL DEFAULT '[]')`).catch(e=>{init=null;throw e});
  await init;
 }
 async function record(track){
  const id=track?.requestedBy?.id??track?.requestedBy;
  if(!pool||!/^\d{15,22}$/.test(id)||!/^https?:\/\/\S{1,2000}$/i.test(track?.url))return;
  const song={url:track.url,title:String(track.title||'Không tên').slice(0,90),artist:String(track.author?.name??(typeof track.author==='string'?track.author:'')).slice(0,60)};
  await db();
  await pool.query(`UPDATE luna_recent SET songs=jsonb_build_array($2::jsonb) || CASE WHEN jsonb_array_length(songs)>=100 THEN songs - 99 ELSE songs END WHERE owner=$1`,[id,JSON.stringify(song)]);
 }
 async function view(id,op){
  if(!pool)return {text:'⚠️ Lịch sử riêng cần PostgreSQL.'};
  await db();
  if(op==='enable')await pool.query('INSERT INTO luna_recent(owner) VALUES($1) ON CONFLICT DO NOTHING',[id]);
  if(op==='erase')await pool.query('DELETE FROM luna_recent WHERE owner=$1',[id]);
  const {rows}=await pool.query('SELECT songs FROM luna_recent WHERE owner=$1',[id]);
  if(op==='profile')return rows[0]?.songs??[];
  if(!rows.length)return {recent:'off',text:'**Lịch sử riêng đang tắt**\nKhi bật, Luna lưu tối đa 100 lượt bắt đầu phát mang tên bạn trên các máy chủ. Không theo dõi người nghe trong phòng. Bạn có thể tắt và xóa bất cứ lúc nào.'};
  if(op==='forget')return {recent:'confirm',text:'Tắt và xóa toàn bộ lịch sử riêng? Không thể hoàn tác. Playlist và bài yêu thích vẫn được giữ.'};
  return summary(rows[0].songs);
 }
 return {record,view};
}
export function summary(songs){
 const clean=x=>x.replace(/[\r\n@`*_~|<>]/g,' ').trim();
 function top(key,label){
  const counts=new Map();
  for(const s of songs){if(!s[key])continue;const k=s[key].toLowerCase();const item=counts.get(k)??{name:clean(s[label]),n:0};item.n++;counts.set(k,item)}
  return [...counts.values()].sort((a,b)=>b.n-a.n).slice(0,3).map(x=>`• ${x.name} · ${x.n} lượt`).join('\n')||'Chưa có dữ liệu';
 }
 const last=songs.slice(0,10).map((s,i)=>`${i+1}. ${clean(s.title)}`).join('\n');
 return {recent:'on',text:`**${songs.length} lượt phát gần nhất của bạn**\nTính khi bài bắt đầu, không phải số lần nghe hết.\n\n**Bài nổi bật**\n${top('url','title')}\n\n**Nghệ sĩ / kênh**\n${top('artist','artist')}\n\n**Mới phát**\n${last||'Hãy yêu cầu một bài bằng /play.'}`};
}
