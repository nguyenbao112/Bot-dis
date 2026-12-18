import {icon,helpKeys} from './icons.js';
import {ActionRowBuilder,EmbedBuilder,StringSelectMenuBuilder,Events,MessageFlags} from 'discord.js';
const pages=[
 ['🎧','Bắt đầu nghe nhạc',[]],
 ['🎵','Chọn bài',[
 ['search','search Lạc trôi','Muốn đúng bản gốc hoặc remix? Vào phòng thoại → tìm tên bài → lọc SoundCloud hoặc YouTube → chọn bài trong 60 giây. Gợi ý khi gõ `/search` lấy từ kết quả gần đây của bạn.'],
 ['play','p Nơi này có anh','Tìm theo tên hoặc dán link bài hát.'],
 ['soundcloud','sc Lạc trôi','Chỉ tìm trên SoundCloud.'],
 ['playnext','pn Lạc trôi','Đưa bài lên đầu hàng chờ. Chỉ người yêu cầu bài hiện tại hoặc Music Admin.'],
 ['nowplaying','np','Xem bài hiện tại và thời gian đã phát.']]],
 ['⏯️','Điều khiển phát nhạc',[
 ['pause','pause','Tạm dừng, giữ nguyên vị trí.'],['resume','resume','Nghe tiếp từ chỗ đã dừng.'],['skip','s','Bỏ qua bài hiện tại.'],['previous','prev','Quay lại bài vừa nghe.'],['stop','stop','Dừng phát và xóa hàng đợi.']]],
 ['⏱️','Tua, lặp và tự phát',[
 ['seek','seek 1:30','Tua đến phút 1 giây 30. Không dùng cho livestream.'],['replay','replay','Phát lại bài này từ đầu một lần.'],['loop','loop track','Lặp bài (track), cả danh sách (queue) hoặc tắt (off).'],['autoplay','autoplay on','Tìm bài liên quan khi hết hàng đợi. Dùng off để tắt.']]],
 ['📋','Quản lý hàng đợi',[
 ['queue','q','Xem tối đa 10 bài sắp phát.'],['remove','remove 3','Xóa bài số 3 trong hàng đợi.'],['shuffle','shuffle','Trộn thứ tự các bài đang chờ.'],['history','history','Xem tối đa 10 bài đã nghe trong phiên.'],['clear','clear','Xóa mọi bài chờ, giữ bài đang phát. Chỉ Admin.']]],
 ['🎛️','Âm lượng và hiệu ứng',[
 ['volume','vol 80','Đặt âm lượng 80%. Cho phép từ 0 đến 200%.'],['clarity','clarity','Tăng dải âm cao để tiếng sáng hơn.'],['filter','filter bass','Chọn bass, clarity, lofi, nightcore hoặc vaporwave. `B.filter 8d` tạo hiệu ứng trái phải khi đeo tai nghe. `B.filter karaoke` giảm âm ở giữa, không tách giọng hoàn toàn. Dùng original để bỏ hiệu ứng.']]],
 ['🔊','Phòng thoại và trợ giúp',[
 ['join','join','Gọi bot vào phòng thoại của bạn.'],['leave','leave','Cho bot rời phòng. Khi bật 24/7 chỉ Admin được dùng.'],['247','247 status','Xem chế độ ở lại phòng. Admin dùng on hoặc off để bật, tắt.'],['ping','ping','Kiểm tra độ trễ, CPU và RAM.'],['help','help','Mở lại hướng dẫn này.']]],
 ['⚙️','Thiết lập của Admin',[
 ['setup',null,'Chọn kênh nhận tên bài và đường dẫn trực tiếp.'],['settings',null,'Xem hoặc bật/tắt lệnh /, B. và yêu cầu nhạc trực tiếp.'],['normalize','normalize on','Cân bằng âm lượng giữa các bài.'],['crossfade','crossfade 3','Chuyển tiếp trong 3 giây. Chọn 1–8 giây hoặc off.'],['gapless','gapless on','Tải trước bài tiếp theo để giảm khoảng lặng.']]],
 ['💜','Lưu và nghe lại nhạc',[
 ['library','library','Dùng `/library` để mở bảng riêng. `B.library` gửi danh sách qua tin nhắn riêng.']]],
 ['🎛️','Các nút trên bảng nhạc',[]],
 ['🔎','Khi bot không hoạt động',[]],
 ['🌙','Trạng thái phòng, giao diện và lặp đoạn',[
 ['voicestatus','voicestatus on','Music Admin vào cùng phòng với bot, chọn Bật để thay trạng thái phòng bằng tên bài. Chọn Tắt để xóa. Bật lại sau khi bot khởi động lại.'],
 ['smartpause','smartpause status','Xem chế độ tự dừng sau 30 giây phòng trống khi bật 24/7. Music Admin có thể bật hoặc tắt.'],
 ['panel','panel mini','Music Admin chọn mini, full hoặc màu viền. Bật/tắt bảng cố định khi đã dừng nhạc.'],
 ['style','style sakura #B388FF','Music Admin chọn font và màu. Chọn reset và để trống màu để bỏ kiểu.'],
 ['abrepeat','abrepeat 0:45 1:30','Người yêu cầu bài hoặc Music Admin nhập hai mốc cách nhau ít nhất 5 giây. Nhập off để tắt.']]]
];
const hints=[
 'Phát bài đầu tiên trong 3 bước','Tìm theo tên, link hoặc SoundCloud','Tạm dừng, nghe tiếp, bỏ bài hoặc dừng hẳn',
 'Tua đến 1:30, lặp một bài hoặc cả danh sách','Xem bài tiếp theo, trộn, xóa hoặc xem lịch sử',
 'Chỉnh âm lượng, tăng bass, bỏ hiệu ứng','Gọi bot, cho bot rời hoặc kiểm tra 24/7','Chọn kênh nhạc, cố định bảng và chỉnh âm thanh',
 'Bấm tim, tạo playlist, phát tất cả hoặc trộn','Xem ý nghĩa từng hàng nút và ai được bấm','Không nghe tiếng, bị khóa nút, bot rời phòng','Hiện tên bài dưới phòng thoại, đổi font, bảng Mini, lặp đoạn'];
const tips={
 1:'Để tránh gửi trùng, mỗi người chờ 3 giây giữa hai lượt yêu cầu nhạc, 5 giây giữa hai lượt tìm và 1 giây giữa hai lần bấm bảng phát.',
 2:'**Muốn nghe tiếp sau đó?** Chọn Tạm dừng. Dừng hẳn sẽ xóa cả hàng chờ.',
 3:'**Lặp riêng điệp khúc:** `B.abrepeat 0:45 1:30` phát từ giây 45 và quay lại khi đến 1:30. Chọn đoạn ít nhất 5 giây. Không dùng cho livestream. Tua tay hoặc `B.abrepeat off` để tắt. Xem đoạn hiện tại: `B.abrepeat status`.\n\n**Nghe mãi một bài:** `B.loop track`\n**Lặp cả hàng chờ:** `B.loop queue`\n**Hết nhạc thì im:** `B.loop off` rồi `B.autoplay off`.',
 4:'Hàng chờ dùng chung trong phòng. Xóa ở đây không xóa bài đã lưu trong thư viện.',
 5:'Muốn nghe âm thanh gốc? Gõ `B.filter original`.',
 6:'**Phòng trống khi bật 24/7:** Sau 30 giây Luna tạm dừng và ở lại. Có người quay lại, Luna chỉ phát tiếp nếu đã tự dừng và không bị tắt mic. Xem `B.smartpause status`. Music Admin dùng `B.smartpause off` hoặc `B.smartpause on`.\n\n**Giữ bot trong phòng:** Music Admin dùng `B.247 on`. Tắt bằng `B.247 off`. Khi tắt, bot rời sau 3 phút phòng trống hoặc 5 phút hết nhạc.',
 8:'**Thẻ nhạc:** `/library` → Thẻ nhạc của tôi. Bật lịch sử riêng để có thống kê.\n**Chia sẻ:** Mở playlist → Tạo mã chia sẻ (50 bài mới nhất). Người nhận dùng `/library` → ô `lenh` nhập `open mã` → Phát ngay hoặc Lưu bản sao. Thu hồi mã không xóa bản sao.\n\n**1 · Lưu bài**\nNhấn 💜 dưới bài đang phát. Ai cũng lưu được, không cần là người chọn bài.\n\n**2 · Nghe lại**\nVào phòng thoại → mở `/library` → **💜 Yêu thích** → chọn bài. Nếu đang có nhạc, bài mới sẽ vào hàng chờ.\n\n**3 · Tạo danh sách riêng**\nKhi đang nghe, gõ `B.library save chill`. Thay `chill` bằng tên bạn muốn, không có dấu cách. Lần đầu lưu sẽ tự tạo danh sách.\n\n**4 · Nghe cả danh sách**\nMở `/library` → chọn **chill** → **Phát tất cả** hoặc **Phát ngẫu nhiên**. Tối đa 50 bài mỗi lần.\n\n**Xóa bài:** mở danh sách → **Xóa một bài** → chọn bài → xác nhận.\n\n**Lịch sử riêng và thống kê**\nVào `/library` → **Lịch sử riêng** → **Bật lịch sử riêng**. Xem 10 bài mới nhất và top 3 bài, nghệ sĩ hoặc kênh trong 100 lượt phát gần nhất do bạn yêu cầu. Chọn **Tắt và xóa** để ngừng lưu. Khác với `/history` của phòng.',
 9:'**Hàng 1 · Phát nhạc**\nBài trước → Lùi 10 giây → Tạm dừng / nghe tiếp → Tới 10 giây → Bỏ bài.\n\n**Hàng 2 · Âm lượng và thứ tự**\nGiảm âm → Tăng âm → Trộn hàng chờ → Lặp → Dừng và xóa hàng chờ.\n\n**Hàng 3 · Xem và lưu**\nHàng đợi → Tự phát bài liên quan → Menu hướng dẫn → 💜 lưu bài riêng.\n\n**Chọn màu âm** là nơi đổi hiệu ứng. Chọn Original để trở về âm gốc.\n\nBạn có thể xem hàng đợi, mở Menu và lưu bài. Các nút điều khiển cần người yêu cầu bài trong phòng hoặc Music Admin.',
 10:'**Gửi tên bài mà bot im lặng?**\nVào phòng thoại rồi thử `/play`. Chỉ kênh được thiết lập mới nhận tên bài trực tiếp.\n\n**Không nghe tiếng?**\nKiểm tra âm lượng Discord, quyền Nói và xem bot có bị tắt mic trên máy chủ không. Nếu đang tạm dừng, thử `/resume`.\n\n**Thấy ổ khóa?**\nVào cùng phòng với bot. Nhờ người đã chọn bài hoặc Music Admin điều khiển.\n\n**Bot rời khi hết bài?**\nGõ `B.247 status`. Nếu bot rời ngay, báo Music Admin kèm giờ xảy ra để kiểm tra log.\n\n**Không nhận được tin riêng?**\nDùng `/library` thay cho `B.library`.'
};
export function guide(owner,index=0){
 const [emoji,title,items]=pages[index]??pages[0];
 const embed=new EmbedBuilder().setColor(0xb39aff).setAuthor({name:'LUNA   /   TRỢ GIÚP'}).setTitle(`${emoji}  ${title}`);
 if(index===0)embed.setDescription('**1.** Vào phòng thoại cùng bạn bè.\n**2.** Gõ `B.p Nơi này có anh` rồi gửi.\n**3.** Nhấn 💜 dưới bài hát để lưu. Mở `/library` để nghe lại.')
   .addFields({name:'Thích dùng lệnh / hơn?',value:'Gõ `/play` → chọn lệnh → điền tên bài hoặc link vào `bai_hat` → gửi. Chỉ cần dùng **một** trong hai cách.'},
   {name:'Bạn muốn làm gì tiếp?',value:'Chọn mục bên dưới để xem cách dùng nút, tạo playlist hoặc xử lý lỗi.'});
 else if(!items.length)embed.setDescription(tips[index]||tips[10]);
 else {
   if(index===7)embed.setDescription('`B.style sakura #B388FF` đổi chữ neon của bot trong server. Xem font: `B.style`. Bỏ kiểu: `B.style reset`.\n`B.voicestatus on` thay trạng thái phòng hiện tại bằng tên bài (cần quyền đặt trạng thái). Dùng `B.voicestatus off` để xóa. Bật lại sau khi restart.\n`B.panel mini` thu gọn cho điện thoại. Nhấn Mở / Gọn để đổi tạm cho bài này. `B.panel full` trở về mặc định.\nĐổi màu viền: `B.panel sakura`. Các màu: lavender, sakura, ocean, galaxy, midnight, sunset, frost.\n`B.panel on` hoặc `B.panel off`: bật/tắt bảng cố định khi nhạc đã dừng.\nBa cài đặt âm thanh cuối áp dụng khi tạo trình phát mới. Dùng `off` để tắt.');
   else if([2,3,5].includes(index))embed.setDescription('Quyền điều khiển: người yêu cầu bài hoặc Music Admin.');
   const blocks=items.map(([cmd,example,description])=>{
     const slash='`/'+cmd+'`';
     return (example ? slash+'  ·  `B.'+example+'`' : slash)+'\n'+description;
   });
   embed.setDescription([tips[index],embed.data.description,...blocks].filter(Boolean).join('\n\n'));
 }
 embed.setFooter({text:'Chọn một mục bên dưới • Không cần nhớ hết lệnh'});
 const menu=new StringSelectMenuBuilder().setCustomId(`luna_help:${owner}`).setPlaceholder('Bạn muốn làm gì?').addOptions(pages.map(([,label],n)=>({emoji:icon(helpKeys[n]),description:hints[n],label,value:String(n),default:n===index})));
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
