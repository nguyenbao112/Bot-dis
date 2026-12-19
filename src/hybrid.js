import {choose,suggest} from './search.js';
import {lunaText} from "./icons.js";
import {loadSettings,saveSetting} from './settings.js';
import {ChannelType,Events,MessageFlags} from 'discord.js';
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {MUSIC_ADMIN_ID} from './core.js';
const names={source:'Chọn nguồn nhạc mặc định của riêng bạn',voicestatus:'Hiện tên bài dưới phòng thoại · Music Admin',smartpause:'Tự tạm dừng khi phòng 24/7 trống',panel:'Đổi bảng nhạc hoặc màu viền · Music Admin',style:'Đổi kiểu tên bot trong server · Music Admin',abrepeat:'Lặp một đoạn bài hát',search:'Tìm và chọn đúng phiên bản bài hát',library:'Thư viện nhạc cá nhân',play:'Phát nhạc theo tên hoặc URL',soundcloud:'Tìm trên SoundCloud',playnext:'Ưu tiên bài tiếp theo',pause:'Tạm dừng',resume:'Tiếp tục phát',skip:'Bỏ qua bài',stop:'Dừng nhạc',previous:'Quay lại bài trước',replay:'Phát lại từ đầu',seek:'Tua đến một vị trí',nowplaying:'Xem bài hiện tại',queue:'Xem hàng đợi',shuffle:'Trộn hàng đợi',remove:'Xóa một bài chờ',clear:'Xóa hàng đợi',history:'Lịch sử nghe',loop:'Chọn chế độ lặp',autoplay:'Tự phát bài liên quan',volume:'Điều chỉnh âm lượng',filter:'Chọn hiệu ứng',clarity:'Bật Clarity',normalize:'Cân bằng âm lượng',crossfade:'Chuyển tiếp giữa các bài',gapless:'Tải trước bài kế tiếp',join:'Vào phòng thoại',leave:'Rời phòng thoại','247':'Chế độ thường trực',ping:'Độ trễ và tài nguyên',help:'Hướng dẫn nghe nhạc',setup:'Chọn kênh nhận tên bài hoặc link',settings:'Xem hoặc đổi cách nhận lệnh'};
const choices=(values)=>values.map(value=>({name:({on:'Bật',off:'Tắt',status:'Xem trạng thái',track:'Một bài',queue:'Hàng đợi',original:'Nguyên bản',crystal:'Crystal · Rõ giọng',deep:'Deep Bass · Bass dày',safe:'Safe · Hãm đỉnh'})[value]||value,value}));
const opt=(name,description,values,required=true)=>({type:3,name,description,required,...(values?{choices:choices(values)}:{})});
export function slashArgs(c,data){
 if(c==='style')return ['font','mau'].map(k=>data.find(x=>x.name===k)?.value).filter(Boolean).join(' ');
 return String(data[0]?.value??(['247','autoplay','smartpause','abrepeat','voicestatus'].includes(c)?'status':''));
}
function options(c){
  if(c==='source')return [{...opt('nguon','Chọn để lưu hoặc bỏ trống để mở bảng',null,false),choices:['YouTube','SoundCloud','Tự động','Luôn hỏi','Xem trạng thái'].map((name,i)=>({name,value:['youtube','soundcloud','auto','ask','status'][i]}))}];
  if(c==='voicestatus')return [opt('che_do','Bật, tắt hoặc xem trạng thái phòng nhạc',['on','off','status'],false)];
  if(c==='smartpause')return [opt('che_do','Chỉ áp dụng khi bật 24/7',['on','off','status'],false)];
  if(c==='panel')return [opt('kieu','Chọn mini, full, màu viền hoặc bật/tắt bảng cố định',['mini','full','lavender','sakura','ocean','galaxy','midnight','sunset','frost','on','off'])];
  if(c==='style')return [opt('font','Chọn kiểu chữ hoặc reset để bỏ kiểu',['sakura','jellybean','modern','8bit','reset']),opt('mau','Mã màu như #B388FF. Bỏ trống nếu reset.',null,false)];
  if(c==='abrepeat')return [opt('doan','Nhập 0:45 1:30 để lặp, off để tắt, bỏ trống để xem trạng thái',null,false)];
  if(c==='search')return [{...opt('bai_hat','Nhập tên bài hoặc ca sĩ'),autocomplete:true,maxLength:150}];
  if(c==='library')return [opt('lenh','list | profile | save tên | show tên | share tên | open mã | revoke tên',null,false)];
  if(['play','soundcloud','playnext'].includes(c))return [{...opt('bai_hat','Tên bài hoặc đường dẫn'),maxLength:1500}];
  if(c==='seek')return [opt('moc','Số giây hoặc phút:giây')];
  if(['volume','remove'].includes(c))return [{type:4,name:c==='volume'?'muc':'vi_tri',description:c==='volume'?'0 đến 200':'Số thứ tự từ 1',required:true,minValue:c==='volume'?0:1,...(c==='volume'?{maxValue:200}:{})}];
  if(c==='setup')return [{type:7,name:'kenh',description:'Kênh văn bản riêng cho nhạc',required:true,channelTypes:[ChannelType.GuildText]}];
  if(c==='settings')return ['prefix','requests','slash'].map(x=>opt(x,{prefix:'Lệnh B.',requests:'Nhận tên bài trong kênh đã chọn',slash:'Lệnh / (trừ setup và settings)'}[x],['on','off'],false));
  const modes={loop:['track','queue','off'],filter:['original','crystal','deep','safe','clarity','bass','lofi','nightcore','vaporwave','8d','karaoke'],crossfade:['off','1','2','3','4','5','6','7','8'],normalize:['on','off'],gapless:['on','off'],autoplay:['on','off','status'],'247':['on','off','status']};
  return modes[c]?[opt('che_do','Chọn chế độ',modes[c],!['247','autoplay'].includes(c))]:[];
}
export const commands=Object.entries(names).map(([name,description])=>({name,description,type:1,contexts:[0],options:options(name)}));
export function parseMessage(m,cfg){
  if(!m.guildId||m.author.bot||m.webhookId||m.system)return;
  const text=m.content.trim();
  if(/^b\./i.test(text)){
    if(!cfg.prefix)return;
    const [cmd,...words]=text.slice(2).trim().split(/\s+/);
    return [cmd.toLowerCase(),words.join(' ')];
  }
  if(cfg.requests && cfg.channel===m.channelId && text && !text.startsWith('/') && text.length<=1500 && m.member?.voice?.channelId)return ['play',text];
}
export async function removeDuplicates(globalApi,guildApi){
  const globalNames=new Set([...(await globalApi.fetch()).values()].filter(c=>c.type===1).map(c=>c.name));
  if(!commands.every(c=>globalNames.has(c.name)))throw Object.assign(Error('Incomplete global registration'),{code:'GLOBAL_NOT_READY'});
  const local=[...(await guildApi.fetch()).values()];
  const copies=local.filter(c=>c.type===1 && Object.hasOwn(names,c.name) && globalNames.has(c.name));
  for(const c of copies)await guildApi.delete(c.id);
  return copies.length;
}
export async function syncSlash(api){
  const defs=commands;
  const before=[...(await api.fetch()).values()];
  const ours=x=>x.type===1&&Object.hasOwn(names,x.name);
  if(before.every(ours))await api.set(defs);
  else for(const d of defs){
    const old=before.find(x=>ours(x)&&x.name===d.name);
    if(!old||!old.equals(d))await api.create(d);
  }
  return [...(await api.fetch()).values()].filter(ours).length;
}
export function install(client,run,pool=null){
  const file=process.env.MUSIC_SETTINGS_PATH||'.music-settings.json';
  let store={};
  try{store=JSON.parse(readFileSync(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
  let ready=!pool;
  async function restore(){
    try{
      const saved=await loadSettings(pool);
      store={...store,...saved}; ready=true;
      console.log('[DB] PostgreSQL ready:',Object.keys(saved).length,'servers');
    }catch(e){console.warn('[DB] restore failed; retry in 30s',e.code);setTimeout(restore,30000).unref();}
  }
  const initial=pool?restore():Promise.resolve();
  if(!pool)console.warn('[DB] DATABASE_URL missing: local settings only');
  const config=id=>store[id]??{prefix:true,slash:true,requests:false};
  const syncing=new Set();
  client.on(Events.MessageCreate,async m=>{
    if(m.guildId && !m.author.bot && !m.webhookId && /^b\.sync$/i.test(m.content.trim())){
      if(m.author.id!==MUSIC_ADMIN_ID||syncing.has(m.guildId))return;
      syncing.add(m.guildId);
      try{
        const n=await removeDuplicates(client.application.commands,m.guild.commands);
        await m.reply(`Đã xác nhận ${commands.length} lệnh toàn cục và xóa ${n} bản trùng của server. Mở lại Discord để làm mới danh sách.`);
      }catch(e){console.warn('Guild slash sync:',e.code,e.message);await m.reply(`Đồng bộ thất bại: ${e.code??'xem Render Logs'}`).catch(()=>{});}
      finally{syncing.delete(m.guildId)}
      return;
    }
    const args=parseMessage(m,config(m.guildId));if(args)return run(m,...args);
  });
  client.once(Events.ClientReady,async()=>{
    console.log('[Slash] Bắt đầu đăng ký lệnh toàn cục');
    try{
      const n=await syncSlash(client.application.commands);
      console.log(`[Slash] Discord xác nhận ${n}/${commands.length} lệnh toàn cục`);
    }catch(e){console.error('Slash sync failed:',e.code,e.message)}
  });
  client.on(Events.InteractionCreate,async i=>{
    if(i.isAutocomplete?.()&&i.commandName==='search')return i.respond(config(i.guildId).slash?suggest(i.guildId,i.user.id,i.options.getFocused()):[]).catch(()=>{});
    const pick=i.customId?.startsWith('find:')&&i.inCachedGuild()?choose(i):null;
    if(pick?.error)return i.reply({content:pick.error,flags:MessageFlags.Ephemeral}).catch(()=>{});
    if(pick?.view)return i.update(pick.view).catch(()=>{});
    const lib=i.customId?.startsWith('lib:') && i.inCachedGuild();
    const action=lib?[i.customId.slice(4),...(i.values||[])].join(' '):null;
    if(!pick&&!lib && (!i.isChatInputCommand()||!i.inCachedGuild()||!Object.hasOwn(names,i.commandName)))return;
    const c=pick?'play':lib?'library':i.commandName, admin=['setup','settings'].includes(c);
    try{
      const cfg={...config(i.guildId)};
      if(!pick&&!admin&&!cfg.slash)return await i.reply({content:'Lệnh / đang tắt. Dùng B.help.',flags:MessageFlags.Ephemeral});
      if(lib&&! /^(play|all|mix|listen|profile|share|revoke|copy)\b/.test(action))await i.deferUpdate();
      else await i.deferReply(admin||['help','ping','library','source'].includes(c)?{flags:MessageFlags.Ephemeral}:{});
      if(admin){
        if(i.user.id!==MUSIC_ADMIN_ID)return await i.editReply(lunaText('🔒 Chỉ Music Admin có thể cấu hình.'));
        if(c==='setup'){
          const channel=i.options.getChannel('kenh',true);
          if(!channel.permissionsFor(i.guild.members.me)?.has(['ViewChannel','SendMessages','EmbedLinks']))return await i.editReply(lunaText('Bot cần quyền xem, gửi tin và nhúng liên kết trong kênh này.'));
          cfg.channel=channel.id;cfg.requests=true;
        }else for(const x of i.options.data)if(['slash','requests','prefix'].includes(x.name))cfg[x.name]=x.value==='on';
        if(!cfg.slash&&!cfg.prefix)return await i.editReply(lunaText('Hãy giữ ít nhất một cách điều khiển: / hoặc B.'));
        if(cfg.requests&&!cfg.channel)return await i.editReply(lunaText('Chọn kênh bằng /setup trước.'));
        if(!ready)return await i.editReply(lunaText('⚠️ PostgreSQL chưa sẵn sàng. Thử lại sau 30 giây.'));
        if(i.options.data.length){
          const next={...store,[i.guildId]:cfg};
          if(pool){
            try{await saveSetting(pool,i.guildId,cfg)}catch(e){console.warn('[DB] save failed',e.code);return await i.editReply('❌ Chưa lưu được vào PostgreSQL. Thử lại sau.');}
            store[i.guildId]=cfg;
          }else{writeFileSync(file+'.tmp',JSON.stringify(next),{mode:0o600});renameSync(file+'.tmp',file);store=next;}
        }
        const state=x=>x?'Bật':'Tắt';
        return await i.editReply(lunaText(`🎧 **Cách nhận lệnh**\n/ · ${state(cfg.slash)}\nB. · ${state(cfg.prefix)}\nTên bài và link · ${state(cfg.requests)} ${cfg.channel?`<#${cfg.channel}>`:''}\nLưu trữ: ${pool?(i.options.data.length?'Đã lưu PostgreSQL':'PostgreSQL'):'Tệp tạm (có thể mất khi deploy)'}`));
      }
      const msg={fromLibraryButton:!!lib,privateLibrary:true,guildId:i.guildId,guild:i.guild,id:i.id,author:i.user,member:i.member,channel:i.channel,createdTimestamp:i.createdTimestamp,removeResponse:async()=>{await i.deleteReply();msg.removed=true},reply:data=>i.editReply(data)};
      await run(msg,c==='soundcloud'?'scplay':c,pick?.url??action??slashArgs(c,i.options.data));
      if(!i.replied&&!msg.removed)await i.editReply(lunaText('Không thể xử lý lệnh lúc này.'));
    }catch(e){console.warn('Slash:',e.message);if(i.deferred&&!i.replied)await i.editReply('Không thể xử lý lệnh.').catch(()=>{});}
  });
  return initial;
}
