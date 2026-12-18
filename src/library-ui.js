const row=(...components)=>({type:1,components});
const button=(cmd,label,style=2)=>({type:2,style,label,custom_id:'lib:'+cmd});
const menu=(cmd,placeholder,options)=>row({type:3,custom_id:'lib:'+cmd,placeholder,options});
export function libraryView(r){
 const components=[];
 const nav=[button('list','Thư viện'),button('show tim','💜 Yêu thích'),button('save','Lưu bài đang phát',1)];
 if(r.shelves)components.push(row(button('profile','Thẻ nhạc của tôi',1)));
 if(r.code)components.push(row(button('listen '+r.code,'Phát ngay',1),button('copy '+r.code,'Lưu bản sao',3)));
 if(r.name&&r.songs?.length)components.push(row(button('share '+r.name,'Tạo mã chia sẻ'),button('revoke '+r.name,'Thu hồi mã')));
 if(r.shelves?.length)components.push(menu('show','Chọn playlist',r.shelves.slice(0,25).map(x=>({label:`${x.shelf} · ${x.n} bài`,value:x.shelf}))));
 if(r.songs?.length){
  components.push(row(button('all '+r.name,'Phát tất cả',1),button('mix '+r.name,'Phát ngẫu nhiên')));
  const choices=r.songs.map((x,i)=>({label:`${i+1}. ${x.title}`.slice(0,98),value:String(x.id)}));
  components.push(menu('play','▶ Phát hoặc thêm vào hàng đợi',choices),menu('confirm','Xóa một bài…',choices));
 }
 if(r.page>1)nav.push(button(`show ${r.name} ${r.page-1}`,'← Trước'));
 if(r.more)nav.push(button(`show ${r.name} ${r.page+1}`,'Sau →'));
 if(r.recent==='off')components.push(row(button('enable','Bật lịch sử riêng',1),button('list','Thư viện')));
 else if(r.recent==='on')components.push(row(button('list','Thư viện'),button('forget','Tắt và xóa…',4)));
 else if(r.recent==='confirm')components.push(row(button('erase','Xác nhận xóa',4),button('recent','Hủy')));
 else if(r.confirm)components.push(row(button('remove '+r.confirm,'Xác nhận xóa',4),button('list','Hủy')));
 else {if(!r.songs)nav.push(button('recent','Lịch sử riêng'));components.push(row(...nav))}
 return {content:'',embeds:[{color:0x995af7,title:'🌙  Luna Library',description:r.text}],components,allowedMentions:{parse:[]}};
}
