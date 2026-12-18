import {share} from './share.js';
export function library(pool){
 let ready;
 return async(user,input='',track)=>{
  const [op='list',arg,...rest]=input.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const help='💜 **Luna Library** · `list` xem các danh sách · `show chill` xem bài · `save chill` lưu bài đang phát · `play 12` phát theo mã · `remove 12` xóa. Bỏ tên để dùng mục tim.';
  if(!pool)return {text:'⚠️ Thư viện cần PostgreSQL.'};
  try{
   ready??=pool.query(`CREATE TABLE IF NOT EXISTS luna_library(id BIGSERIAL PRIMARY KEY, owner TEXT NOT NULL, shelf TEXT NOT NULL, url TEXT NOT NULL,title TEXT NOT NULL, UNIQUE(owner,shelf,url))`).catch(e=>{ready=null;throw e});
   await ready;
   const run=async(sql,...args)=>(await pool.query(sql,[user,...args])).rows;
   if(op==='profile'){
    const [stats]=await run(`SELECT count(*) FILTER(WHERE shelf='tim') AS favs,count(DISTINCT shelf) FILTER(WHERE shelf<>'tim') AS lists FROM luna_library WHERE owner=$1`);
    return {stats};
   }
   if(['share','revoke','open','copy','listen'].includes(op)&&!rest.length)return await share(pool,user,op,arg);
   if(op==='list'){
    const rows=await run('SELECT shelf,count(*) AS n FROM luna_library WHERE owner=$1 GROUP BY shelf ORDER BY shelf LIMIT 30');
    return {shelves:rows,text:help+'\n'+(rows.map(r=>`• ${r.shelf} (${r.n})`).join('\n')||'Chưa có bài. Nhấn 💜 trên bảng phát nhạc.')};
   }
   if(op==='confirm'&&/^\d{1,18}$/.test(arg)){
    const [song]=await run('SELECT title FROM luna_library WHERE owner=$1 AND id=$2',arg);
    return song?{confirm:arg,text:`Xóa **${song.title}** khỏi thư viện?`}:{text:'Không tìm thấy bài.'};
   }
   if(['play','remove'].includes(op)&&/^\d{1,18}$/.test(arg)&&!rest.length){
    const [r]=await run(op==='play'?'SELECT url FROM luna_library WHERE owner=$1 AND id=$2':'DELETE FROM luna_library WHERE owner=$1 AND id=$2 RETURNING id',arg);
    return !r?{text:'Không tìm thấy mã bài.'}:op==='play'?{url:r.url}:{text:'Đã xóa khỏi thư viện.'};
   }
   const name=arg||'tim';
   if(!/^[\p{L}\p{N}_-]{1,24}$/u.test(name))return {text:'Tên danh sách: 1–24 chữ, số, _ hoặc -.'};
   if(['all','mix'].includes(op)&&!rest.length){
    const order=op==='mix'?'random()':'id DESC';
    const rows=await run(`SELECT url FROM luna_library WHERE owner=$1 AND shelf=$2 ORDER BY ${order} LIMIT 50`,name);
    return rows.length?{batch:rows.map(r=>r.url)}:{text:'Danh sách trống.'};
   }
   if(op==='save'&&!rest.length){
    if(!/^https?:\/\/\S{1,2000}$/i.test(track?.url))return {text:'Không có bài đang phát với liên kết hợp lệ.'};
    const rows=await run('INSERT INTO luna_library(owner,shelf,url,title) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id',name,track.url,String(track.title||'Nhạc').slice(0,100));
    return {text:rows.length?`💜 Đã lưu vào **${name}** · mã ${rows[0].id}`:`💜 Bài đã có trong **${name}**.`};
   }
   if(op==='show'&&/^([1-9]\d{0,4})$/.test(rest.join(' ')||'1')){
    const page=Number(rest[0]||1);
    const rows=await run('SELECT id,title FROM luna_library WHERE owner=$1 AND shelf=$2 ORDER BY id DESC LIMIT 11 OFFSET $3',name,(page-1)*10);
    const more=rows.length>10;rows.splice(10);
    return {songs:rows,name,page,more,text:`💜 **${name}** · Trang ${page} · Dùng play hoặc remove kèm mã\n`+(rows.map(r=>`\`${r.id}\` ${r.title.replace(/[\r\n`@]/g,' ')}`).join('\n')||'Trang trống.')};
   }
   return {text:help};
  }catch(e){console.warn('[Library]',e.code);return {text:'⚠️ Không truy cập được thư viện. Thử lại sau.'}}
 };
}
