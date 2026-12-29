import {icon,helpKeys} from './icons.js';
import {ActionRowBuilder,EmbedBuilder,StringSelectMenuBuilder,Events,MessageFlags} from 'discord.js';
const pages=[
 ['🎧','Bắt đầu nghe nhạc',[]],
 ['🎵','Chọn bài',[
 ['search','search Lạc trôi','Muốn đúng bản gốc hoặc remix? Vào phòng thoại → tìm tên bài → lọc SoundCloud hoặc YouTube → chọn bài trong 60 giây. Gợi ý khi gõ `/search` lấy từ kết quả gần đây của bạn.'],
 ['play','p Nơi này có anh','Tìm theo tên hoặc dán link bài hát. Có thể dán link TikTok công khai. Đổi nguồn bằng `/source`. Với YouTube Mix, chọn Phát một bài hoặc Phát cả Mix. Lưu ý: YouTube đôi khi giới hạn luồng từ máy chủ bot; video có thể mở trên điện thoại nhưng bot không phát được. Khi lỗi, bot sẽ báo rõ và không tự đổi sang bản khác.'],
 ['soundcloud','sc Lạc trôi','Chỉ tìm trên SoundCloud.'],
 ['playnext','pn Lạc trôi','Đưa bài lên đầu hàng chờ. Chỉ người yêu cầu bài hiện tại hoặc Music Admin.'],
 ['nowplaying','np','Xem bài hiện tại và thời gian đã phát.']]],
 ['⏯️','Điều khiển phát nhạc',[
 ['pause','pause','Tạm dừng, giữ nguyên vị trí.'],['resume','resume','Nghe tiếp từ chỗ đã dừng.'],['skip','s','Bỏ qua bài hiện tại.'],['previous','prev','Quay lại bài vừa nghe.'],['stop','stop','Dừng phát và xóa hàng đợi.']]],
 ['⏱️','Tua, lặp và tự phát',[
  ['abrepeat','abrepeat 0:45 1:30','Người yêu cầu bài hoặc Music Admin nhập hai mốc cách nhau ít nhất 5 giây. Nhập off để tắt.'],
 ['seek','seek 1:30','Tua đến phút 1 giây 30. Không dùng cho livestream.'],['replay','replay','Phát lại bài này từ đầu một lần.'],['loop','loop track','Lặp bài (track), cả danh sách (queue) hoặc tắt (off).'],['autoplay','autoplay on','Tìm bài liên quan khi hết hàng đợi. Dùng off để tắt.']]],
 ['📋','Quản lý hàng đợi',[
 ['queue','q','Xem tối đa 10 bài sắp phát.'],['remove','remove 3','Xóa bài số 3 trong hàng đợi.'],['shuffle','shuffle','Trộn thứ tự các bài đang chờ.'],['history','history','Xem tối đa 10 bài đã nghe trong phiên.'],['clear','clear','Xóa mọi bài chờ, giữ bài đang phát. Chỉ Admin.']]],
 ['🎛️','Âm lượng và hiệu ứng',[
 ['source','source youtube','Chọn youtube, soundcloud, auto hoặc ask. `B.source` mở bảng. Gõ `yt Lạc trôi` hoặc `sc Lạc trôi` trong kênh nhạc để chọn riêng một lần. Ngoài kênh dùng `B.yt` / `B.sc`.'],
 ['volume','vol 80','Đặt âm lượng 80%. Cho phép từ 0 đến 200%.'],['clarity','clarity','Tăng dải âm cao để tiếng sáng hơn.'],['filter','filter crystal','**crystal** rõ giọng · **deep** bass dày · **safe** hãm đỉnh. Cả 3 nên dùng vol ≤ 100%.\nKhác: bass, clarity, lofi, nightcore, vaporwave, 8d, karaoke. Dùng original để bỏ hiệu ứng.']]],
 ['🔊','Phòng thoại và trợ giúp',[
 ['join','join','Gọi bot vào phòng thoại của bạn.'],['leave','leave','Cho bot rời phòng. Khi bật 24/7 chỉ Admin được dùng.'],['247','247 status','Xem chế độ ở lại phòng. Admin dùng on hoặc off để bật, tắt.'],['ping','ping','Kiểm tra độ trễ, CPU và RAM.'],['help','help','Mở lại hướng dẫn này.']]],
 ['⚙️','Admin · Kênh và âm thanh',[
 ['setup',null,'Chọn kênh nhận tên bài và đường dẫn trực tiếp.'],['settings',null,'Xem hoặc bật/tắt lệnh /, B. và yêu cầu nhạc trực tiếp.'],['normalize','normalize on','Cân bằng âm lượng giữa các bài.'],['crossfade','crossfade 3','Chuyển tiếp trong 3 giây. Chọn 1–8 giây hoặc off.'],['gapless','gapless on','Tải trước bài tiếp theo để giảm khoảng lặng.']]],
 ['💜','Lưu và nghe lại nhạc',[
 ['library','library','Dùng `/library` để mở bảng riêng. `B.library` gửi danh sách qua tin nhắn riêng.']]],
 ['🎛️','Các nút trên bảng nhạc',[]],
 ['🔎','Khi bot không hoạt động',[]],
 ['🌙','Trạng thái & giao diện',[
 ['voicestatus','voicestatus on','Music Admin vào cùng phòng với bot, chọn Bật để thay trạng thái phòng bằng tên bài. Chọn Tắt để xóa. Tự bật lại đúng phòng. Kiểm tra: B.voicestatus status.'],
 ['smartpause','smartpause status','Xem chế độ tự dừng sau 30 giây phòng trống khi bật 24/7. Music Admin có thể bật hoặc tắt.'],
 ['panel','panel mini','Music Admin chọn mini, full hoặc màu viền. Bật/tắt bảng cố định khi đã dừng nhạc.'],
 ['style','style sakura #B388FF','Music Admin chọn font và màu. Chọn reset và để trống màu để bỏ kiểu.']]]
];
const hints=['Phát bài đầu tiên','Tìm tên bài, link hoặc bản remix','Dừng, tiếp tục hoặc bỏ qua','Tua đến 1:30, lặp đoạn A–B','Xem, trộn hoặc xóa bài chờ','Tăng bass, 8D, karaoke','Gọi bot, bật 24/7, xem độ trễ','Kênh yêu cầu, cài đặt và chuyển bài','Lưu tim, chia sẻ, xem thẻ nhạc','Ý nghĩa từng hàng nút','Không nghe tiếng, bị khóa nút','Tên bài dưới phòng, Smart Pause, Mini, font'];
const brief={
 search:'Chọn đúng phiên bản',play:'Phát tên bài hoặc link',soundcloud:'Tìm trên SoundCloud',playnext:'Ưu tiên phát tiếp',nowplaying:'Xem bài đang phát',
 pause:'Tạm dừng',resume:'Nghe tiếp',skip:'Bỏ qua bài',previous:'Quay lại bài trước',stop:'Dừng và xóa hàng chờ',
 abrepeat:'Lặp một đoạn',seek:'Tua đến một mốc',replay:'Nghe lại từ đầu',loop:'Lặp bài hoặc hàng chờ',autoplay:'Tự tìm bài tiếp',
 queue:'Xem hàng chờ',remove:'Xóa một bài chờ',shuffle:'Trộn bài',history:'Xem bài đã phát',clear:'Xóa hàng chờ · Admin',
 source:'Nguồn nhạc cá nhân',volume:'Chỉnh âm lượng',clarity:'Tăng âm cao',filter:'Đổi hoặc tắt hiệu ứng',
 join:'Vào phòng',leave:'Rời phòng','247':'Ở lại phòng',ping:'Độ trễ và âm thanh',help:'Mở hướng dẫn',
 setup:'Chọn kênh nhạc',settings:'Bật hoặc tắt cách nhận lệnh',normalize:'Cân bằng âm lượng',crossfade:'Chuyển bài mượt',gapless:'Giảm khoảng lặng',
 library:'Mở thư viện riêng',voicestatus:'Hiện tên bài dưới phòng',smartpause:'Tạm dừng khi phòng trống',panel:'Đổi bảng nhạc và màu',style:'Đổi font tên bot'};
const notes={
 0:'**1**  Vào phòng thoại.\n**2**  Gửi `B.p Lạc trôi` hoặc chọn `/play`.\n**3**  Nhấn 💜 để lưu bài.\n\nMuốn hiện tên bài dưới phòng?\nChọn **Trạng thái & giao diện** bên dưới.',
 8:'💜  **Lưu** · Nhấn tim dưới bài hát.\n**Nghe lại** · Chọn Yêu thích → chọn bài.\n**Cả playlist** · Phát tất cả hoặc Phát ngẫu nhiên.',
 9:'**Hàng 1** · Bài trước, lùi 10 giây, phát/dừng, tới 10 giây, bỏ bài.\n\n**Hàng 2** · Âm lượng, trộn, lặp, dừng hẳn.\n\n**Hàng 3** · Hàng đợi, tự phát, menu và 💜.\n\n**Mini** · Nhấn Mở để xem đủ nút.',
 10:'**Không phản hồi?** Vào phòng rồi thử `/play`.\n\n**Không nghe tiếng?** Kiểm tra âm lượng và quyền Nói của bot.\n\n**Bị khóa nút?** Nhờ người chọn bài hoặc Music Admin.\n\n**Bot tự rời?** Kiểm tra `B.247 status`.'};
const more={panel:'Chọn mini hoặc full, hoặc một màu như sakura. Khi không phát nhạc, chọn on/off để bật/tắt bảng cố định.',style:'Chọn font sakura, jellybean, modern hoặc 8bit. Màu ví dụ: #B388FF. Chọn reset để bỏ kiểu.',smartpause:'Chỉ áp dụng khi bật 24/7. Sau 30 giây phòng trống, bot tạm dừng. Có người quay lại thì bot phát tiếp nếu chính nó đã tự dừng và mic không bị khóa.',library:'Tạo playlist khi đang nghe: `B.library save chill`.\nThẻ nhạc và Lịch sử riêng nằm trong thư viện. Bật lịch sử để xem thống kê.',normalize:'Áp dụng từ phiên phát mới. Chọn off để tắt.',gapless:'Áp dụng từ phiên phát mới. Chọn off để tắt.',crossfade:'Áp dụng từ phiên phát mới. Chọn off để tắt.', '247':'Khi tắt, bot rời sau 3 phút phòng trống hoặc 5 phút hết nhạc.'};
const extras={share:['Chia sẻ playlist','Mở playlist → Tạo mã chia sẻ. Ai có mã đều có thể sao chép tối đa 50 bài. Thu hồi mã không xóa bản sao.'],open:['Nhập mã playlist','Chọn `/library` → ô lenh nhập `open mã` → Phát ngay hoặc Lưu bản sao.'],recent:['Lịch sử riêng','Mở `/library` → Lịch sử riêng → Bật. Xem 10 bài gần nhất và thống kê tối đa 100 lượt phát. Tắt và xóa để ngừng lưu.']};
export function guide(owner,index=0,detail=''){
 if(!pages[index])index=0;
 const [emoji,title,items]=pages[index];
 const selected=items.find(([cmd])=>cmd===detail);
 const extra=index===8&&Object.hasOwn(extras,detail)?extras[detail]:null;
 const deep=!!(selected||extra);
 const embed=new EmbedBuilder().setColor(0xb39aff).setTitle(`${emoji}  ${extra?.[0]|| (selected?brief[detail]:title)}`);
 let body=items.map(([cmd])=>`\`/${cmd}\`  ${brief[cmd]}`).join('\n\n');
 if(notes[index])body=[body,notes[index]].filter(Boolean).join('\n\n');
 if(extra)body=extra[1];
 if(selected){
  const [cmd,example,desc]=selected;
  body=[`\`/${cmd}\``,desc,more[cmd],example?`**Gõ nhanh**\n\`B.${example}\``:null].filter(Boolean).join('\n\n');
 }
 const restricted=index===7||index===11&&detail!=='smartpause';
 embed.setDescription(body).setFooter({text:restricted?'Music Admin · Chọn lệnh để xem cách dùng':[2,3,5].includes(index)?'Người chọn bài hoặc Music Admin':'Luna Music · Trợ giúp'});
 const menu=new StringSelectMenuBuilder().setCustomId(`luna_help:${owner}`).setPlaceholder('Chọn chủ đề').addOptions(pages.map(([,label],n)=>({emoji:icon(helpKeys[n]),description:hints[n],label,value:String(n),default:n===index&&!deep})));
 const components=[new ActionRowBuilder().addComponents(menu)];
 if(items.length){
  const opts=items.map(([cmd])=>({label:`/${cmd} · ${brief[cmd]}`,value:cmd}));
  if(index===8)for(const [key,[label]] of Object.entries(extras))opts.push({label,value:key});
  if(deep)opts.unshift({label:'← Quay lại danh sách',value:'back'});
  const select=new StringSelectMenuBuilder().setCustomId(`luna_detail:${owner}:${index}`).setPlaceholder(deep?'Quay lại hoặc chọn lệnh khác':'Cách dùng & ví dụ B.').addOptions(opts);
  components.push(new ActionRowBuilder().addComponents(select));
 }
 return {embeds:[embed],components};
}
export function installGuide(client){
 client.on(Events.InteractionCreate,async i=>{
  if(!i.isStringSelectMenu())return;
  const [kind,owner,page]=i.customId.split(':');
  if(!['luna_help','luna_detail'].includes(kind))return;
  const data=kind==='luna_help'?guide(i.user.id,Number(i.values[0])):guide(i.user.id,Number(page),i.values[0]);
  try{if(owner===i.user.id)await i.update(data);else await i.reply({...data,flags:MessageFlags.Ephemeral})}catch(e){console.warn('Help menu:',e.code)}
 });
}
