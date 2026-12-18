import {randomBytes} from 'node:crypto';
export async function share(pool,user,op,arg){
 await pool.query(`CREATE TABLE IF NOT EXISTS luna_shares(code TEXT PRIMARY KEY,owner TEXT NOT NULL,shelf TEXT NOT NULL,songs JSONB NOT NULL,UNIQUE(owner,shelf))`);
 if(op==='share'||op==='revoke'){
  const name=arg||'tim';if(!/^[\p{L}\p{N}_-]{1,24}$/u.test(name))return {text:'Tên playlist không hợp lệ.'};
  if(op==='revoke'){
   const r=await pool.query('DELETE FROM luna_shares WHERE owner=$1 AND shelf=$2',[user,name]);
   return {text:r.rowCount?'Đã thu hồi mã. Bản sao đã lưu vẫn còn.':'Không có mã đang mở.'};
  }
  const code='luna-'+randomBytes(10).toString('hex');
  const r=await pool.query(`INSERT INTO luna_shares(owner,shelf,code,songs)
    SELECT $1::text,$2::text,$3::text,jsonb_agg(s ORDER BY s.id DESC) FROM
    (SELECT id,title,url FROM luna_library WHERE owner=$1 AND shelf=$2 ORDER BY id DESC LIMIT 50) s HAVING count(*)>0
    ON CONFLICT(owner,shelf) DO UPDATE SET code=excluded.code,songs=excluded.songs RETURNING jsonb_array_length(songs) AS n`,[user,name,code]);
  return {text:r.rowCount?`Gửi mã này cho bạn bè: \`${code}\`\nBản chụp ${r.rows[0].n} bài mới nhất. Ai có mã đều có thể sao chép. Mã trước đã hết hiệu lực. Thu hồi: \`/library\` → \`revoke ${name}\`.`:'Playlist trống.'};
 }
 if(!/^luna-[a-f0-9]{20}$/.test(arg||''))return {text:'Mã không hợp lệ.'};
 const {rows:[r]}=await pool.query('SELECT songs FROM luna_shares WHERE code=$1',[arg]);
 if(!r)return {text:'Không tìm thấy mã hoặc đã thu hồi.'};
 if(op==='listen')return {batch:r.songs.map(s=>s.url)};
 if(op==='copy'){
  const name='mix-'+arg.slice(-10);
  const res=await pool.query(`INSERT INTO luna_library(owner,shelf,url,title) SELECT $1,$2,s.url,s.title FROM jsonb_to_recordset($3::jsonb) AS s(id bigint,url text,title text) ORDER BY s.id ON CONFLICT DO NOTHING`,[user,name,JSON.stringify(r.songs)]);
  return {text:`Đã thêm ${res.rowCount} bài vào ${name}. Bỏ qua bài trùng.`};
 }
 return {code:arg,text:`Playlist chia sẻ · ${r.songs.length} bài\n`+r.songs.slice(0,5).map(s=>'• '+s.title).join('\n')};
}
