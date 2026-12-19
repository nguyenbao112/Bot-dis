const labels=new Map([['youtube','YouTube'],['soundcloud','SoundCloud'],['auto','Tự động'],['ask','Luôn hỏi']]);
export function sources(pool){
 let ready;
 async function init(){
  if(!pool)throw Error('no database');
  ready??=pool.query('CREATE TABLE IF NOT EXISTS luna_sources (owner text PRIMARY KEY, mode text NOT NULL)').catch(e=>{ready=null;throw e});
  await ready;
 }
 return {
  async get(user){await init();const r=await pool.query('SELECT mode FROM luna_sources WHERE owner=$1',[user]);const mode=r.rows[0]?.mode;return labels.has(mode)?mode:'ask'},
  async save(user,mode){if(!labels.has(mode))throw Error('invalid source');await init();await pool.query('INSERT INTO luna_sources(owner,mode) VALUES($1,$2) ON CONFLICT(owner) DO UPDATE SET mode=EXCLUDED.mode',[user,mode])}
 };
}
export function route(command,text){
 let q=text.trim(),mode=({yt:'youtube',sc:'soundcloud',scplay:'soundcloud'})[command];
 const prefix=!mode&&/^(yt|sc)\s+(.+)$/is.exec(q);
 if(prefix){q=prefix[2].trim();mode=prefix[1].toLowerCase()==='yt'?'youtube':'soundcloud'}
 const link=/^(?:https?:\/\/|spotify:)/i.test(q);
 return {q,mode:link?'direct':mode};
}
function view(settings,remember,current){
 const button=(key,label,style=2)=>({type:2,custom_id:'src:'+key,label,style});
 const row=(...components)=>({type:1,components});
 return {embeds:[{title:settings?'🎧 Nguồn nhạc của bạn':'🎧 Tìm bài ở đâu?',color:0xb39aff,
 description:settings?`Hiện tại: **${labels.get(current)||'Chưa đọc được'}**\nChọn một nguồn để lưu cho tài khoản của bạn.`:remember?'Nguồn bạn chọn sẽ được lưu cho lần sau.':'Chọn cho bài này. Muốn dùng lâu dài? Bấm **Ghi nhớ** trước.',
 footer:{text:'Chỉ người gửi được chọn · 30 giây'}}],components:[row(button('youtube','YouTube',1),button('soundcloud','SoundCloud',1)),row(button('auto','Tự động'),settings?button('ask','Luôn hỏi'):button('remember',remember?'✓ Ghi nhớ':'Ghi nhớ',remember?3:2))]};
}
const pending=new Set();
export async function sourceChoice(msg,store,settings=false){
 const user=msg.author.id;
 if(pending.has(user)){await msg.reply('Bạn đang có một bảng chọn nguồn. Hãy chọn ở bảng trước nhé.');return null}
 pending.add(user);
 try{
  const current=await store.get(user).catch(()=>null);
  if(!settings&&current&&current!=='ask')return current;
  let remember=false;
  const panel=await msg.reply(view(settings,remember,current));
  const end=Date.now()+30000;
  const finish=async text=>{
   if(!msg.privateLibrary){await panel.edit({components:[],embeds:[],content:text});setTimeout(()=>panel.delete().catch(()=>{}),15000).unref()}
   else await msg.reply({components:[],embeds:[{description:text,color:0xb39aff}]});
  };
  while(Date.now()<end){
   const click=await panel.awaitMessageComponent({componentType:2,time:Math.max(1,end-Date.now()),filter:i=>{
    if(!i.customId.startsWith('src:'))return false;
    if(i.user.id===user)return true;
    void i.reply({content:'Chỉ người gửi yêu cầu được chọn.',flags:64}).catch(()=>{});return false;
   }}).catch(()=>null);
   if(!click)break;
   const mode=click.customId.slice(4);
   if(mode==='remember'){remember=!remember;await click.update(view(settings,remember,current));continue}
   await click.deferUpdate();
   if(!labels.has(mode)||(!settings&&mode==='ask'))break;
   const save=settings||remember;
   const ok=save&&await store.save(user,mode).then(()=>true,()=>false);
   const note=save&&!ok?'⚠️ Không lưu được vào PostgreSQL.':ok?'Đã lưu mặc định.':'Chỉ áp dụng lần này.';
   await finish(`${labels.get(mode)} · ${note}`);
   if(!settings&&save&&!ok&&msg.privateLibrary)await click.followUp({content:note,flags:64}).catch(()=>{});
   return mode;
  }
  await finish('Hết thời gian chọn nguồn. Gửi lại yêu cầu nhé.');return null;
 }finally{pending.delete(user)}
}
export async function sourceCommand(msg,store,arg){
 const mode=arg.trim().toLowerCase(),id=msg.author.id;
 if(!mode)return sourceChoice(msg,store,true);
 if(mode!=='status'&&!labels.has(mode))return msg.reply('`B.source youtube | soundcloud | auto | ask | status`');
 try{
  if(mode==='status')return await msg.reply(`🎧 Nguồn mặc định: **${labels.get(await store.get(id))}**`);
  await store.save(id,mode);return await msg.reply(`✅ Đã lưu nguồn cá nhân: **${labels.get(mode)}**`);
 }catch{return msg.reply('⚠️ Chưa truy cập được PostgreSQL. Thử lại sau nhé.')}
}
