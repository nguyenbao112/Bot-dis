import {icon,helpKeys} from './icons.js';
import {ActionRowBuilder,EmbedBuilder,StringSelectMenuBuilder,Events,MessageFlags} from 'discord.js';
const pages=[
 ['🎧','Bắt đầu nghe nhạc',[]],
 ['🎵','Chọn bài',[
 ['play','p Nơi này có anh','Tìm theo tên hoặc dán link bài hát.'],
 ['soundcloud','sc Lạc trôi','Chỉ tìm trên SoundCloud.'],
 ['playnext','pn Lạc trôi','Đặt một bài ngay sau bài đang phát.'],
 ['nowplaying','np','Xem bài hiện tại và thời gian đã phát.']]],
 ['⏯️','Điều khiển phát nhạc',[
 ['pause','pause','Tạm dừng, giữ nguyên vị trí.'],['resume','resume','Nghe tiếp từ chỗ đã dừng.'],['skip','s','Bỏ qua bài hiện tại.'],['previous','prev','Quay lại bài vừa nghe.'],['stop','stop','Dừng phát và xóa hàng đợi.']]],
 ['⏱️','Tua và lặp bài',[
 ['library','library','Thư viện riêng: save chill, show chill, play 12, remove 12.'],['seek','seek 1:30','Tua đến phút 1 giây 30. Không dùng cho livestream.'],['replay','replay','Phát lại bài này từ đầu một lần.'],['loop','loop track','Lặp bài (track), cả danh sách (queue) hoặc tắt (off).'],['autoplay','autoplay on','Tìm bài liên quan khi hết hàng đợi. Dùng off để tắt.']]],
 ['📋','Quản lý hàng đợi',[
 ['queue','q','Xem tối đa 10 bài sắp phát.'],['remove','remove 3','Xóa bài số 3 trong hàng đợi.'],['shuffle','shuffle','Trộn thứ tự các bài đang chờ.'],['history','history','Xem tối đa 10 bài đã nghe trong phiên.'],['clear','clear','Xóa mọi bài chờ, giữ bài đang phát. Chỉ Admin.']]],
 ['🎛️','Âm lượng và hiệu ứng',[
 ['volume','vol 80','Đặt âm lượng 80%. Cho phép từ 0 đến 200%.'],['clarity','clarity','Tăng dải âm cao để tiếng sáng hơn.'],['filter','filter bass','Chọn bass, clarity, lofi, nightcore hoặc vaporwave. Dùng original để bỏ hiệu ứng.']]],
 ['🔊','Phòng thoại và trợ giúp',[
 ['join','join','Gọi bot vào phòng thoại của bạn.'],['leave','leave','Cho bot rời phòng. Khi bật 24/7 chỉ Admin được dùng.'],['247','247 status','Xem chế độ ở lại phòng. Admin dùng on hoặc off để bật, tắt.'],['ping','ping','Kiểm tra độ trễ, CPU và RAM.'],['help','help','Mở lại hướng dẫn này.']]],
 ['⚙️','Thiết lập của Admin',[
 ['setup',null,'Chọn kênh nhận tên bài và đường dẫn trực tiếp.'],['settings',null,'Xem hoặc bật/tắt lệnh /, B. và yêu cầu nhạc trực tiếp.'],['normalize','normalize on','Cân bằng âm lượng giữa các bài.'],['crossfade','crossfade 3','Chuyển tiếp trong 3 giây. Chọn 1–8 giây hoặc off.'],['gapless','gapless on','Tải trước bài tiếp theo để giảm khoảng lặng.']]]
];
export function guide(owner,index=0){
 const [emoji,title,items]=pages[index]??pages[0];
 const embed=new EmbedBuilder().setColor(0xb39aff).setAuthor({name:'LUNA   /   TRỢ GIÚP'}).setTitle(`${emoji}  ${title}`);
 if(!items.length)embed.setDescription('**1.** Vào một phòng thoại.\n**2.** Gõ `/play`, chọn lệnh rồi điền tên bài hoặc link vào `bai_hat`.\n**3.** Nhấn Gửi. Dùng các nút dưới bài hát để điều khiển.')
   .addFields({name:'Cách nhanh',value:'`B.p Nơi này có anh`\nTrong kênh yêu cầu nhạc đã bật, bạn chỉ cần gửi tên bài hoặc link.'});
 else {
   if(index===7)embed.setDescription('`B.panel on` hoặc `B.panel off`: bật/tắt bảng cố định khi nhạc đã dừng.\nBa cài đặt âm thanh cuối áp dụng khi tạo trình phát mới. Dùng `off` để tắt.');
   else if([2,3,5].includes(index))embed.setDescription('Quyền điều khiển: người yêu cầu bài hoặc Music Admin.');
   const blocks=items.map(([cmd,example,description])=>{
     const slash='`/'+cmd+'`';
     return (example ? slash+'  ·  `B.'+example+'`' : slash)+'\n'+description;
   });
   embed.setDescription([embed.data.description,...blocks].filter(Boolean).join('\n\n'));
 }
 embed.setFooter({text:'Chọn mục bên dưới để đổi trang'});
 const menu=new StringSelectMenuBuilder().setCustomId(`luna_help:${owner}`).setPlaceholder('Chọn mục hướng dẫn').addOptions(pages.map(([,label],n)=>({emoji:icon(helpKeys[n]),label,value:String(n),default:n===index})));
 return {embeds:[embed],components:[new ActionRowBuilder().addComponents(menu)]};
}
export function installGuide(client){
 client.on(Events.InteractionCreate,async i=>{
  if(!i.isStringSelectMenu()||!i.customId.startsWith('luna_help:'))return;
  const data=guide(i.user.id,Number(i.values[0]));
  try{if(i.customId===`luna_help:${i.user.id}`)await i.update(data);
  else await i.reply({...data,flags:MessageFlags.Ephemeral});}catch(e){console.warn('Help menu:',e.code)}
 });
}
