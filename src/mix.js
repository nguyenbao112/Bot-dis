import {youtubeId} from './youtube.js';
export function mixSeed(input){
 const id=youtubeId(input);
 return id&&/^RD[\w-]+$/.test(new URL(input).searchParams.get('list')||'')?id:null;
}
// Wait outside the guild FIFO, before joining or moving a voice connection.
export async function chooseMix(msg,id){
 const prompt=await msg.reply({embeds:[{color:0xb39aff,title:'🎧 YouTube Mix',description:`[Bài mở đầu](https://www.youtube.com/watch?v=${id}) hoặc bài này kèm các đề xuất của YouTube.\nDanh sách có thể khác Mix cá nhân của bạn.`,footer:{text:'Chỉ người gửi link được chọn · 60 giây'}}],components:[{type:1,components:[
  {type:2,style:1,custom_id:'mix:one',label:'Phát một bài',emoji:{name:'🎵'}},
  {type:2,style:2,custom_id:'mix:all',label:'Phát cả Mix',emoji:{name:'📚'}}
 ]}]});
 let click;
 try{click=await prompt.awaitMessageComponent({time:60000,componentType:2,filter:i=>{
  if(!['mix:one','mix:all'].includes(i.customId))return false;
  if(i.user.id===msg.author.id)return true;
  void i.reply({content:'Chỉ người gửi link được chọn nhé.',flags:64}).catch(()=>{});return false;
 }})}catch{await prompt.edit({components:[],embeds:[],content:'Đã hết thời gian chọn Mix. Gửi lại link để thử lại.'}).catch(()=>{});setTimeout(()=>prompt.delete().catch(()=>{}),15000).unref();return null}
 await click.deferUpdate();
 if(msg.privateLibrary)await msg.reply({components:[],embeds:[{description:'Đang kiểm tra phòng…'}]});
 else await prompt.delete().catch(()=>{});
 return click.customId==='mix:all'?'all':'one';
}
export async function loadMix(player,seed,user){
 const url=`https://www.youtube.com/watch?v=${seed}&list=RD${seed}`;
 const signal=AbortSignal.timeout(20000);
 const result=await Promise.race([player.search(url,{plugin:'youtube',requestedBy:user,signal}),new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('Mix timeout')),{once:true}))]);
 if(!result?.playlist)throw Error('Mix missing');
 const found=new Map();
 for(const t of result.tracks||[]){
  const id=youtubeId(t.url);
  if(!id||t.source!=='youtube'||(t.id&&t.id!==id)||found.has(id))continue;
  found.set(id,{...t,id,url:`https://www.youtube.com/watch?v=${id}`});
 }
 const first=found.get(seed);if(!first)throw Error('Mix seed missing');found.delete(seed);
 return {playlist:{name:'YouTube Mix',url},tracks:[first,...found.values()]};
}
