import {Resvg} from '@resvg/resvg-js';
import {fileURLToPath} from 'node:url';
function top(songs,key,label){
 const m=new Map();for(const song of songs){const k=song[key]?.toLowerCase();if(!k)continue;const v=m.get(k)||{name:song[label],n:0};v.n++;m.set(k,v)}
 return [...m.values()].sort((a,b)=>b.n-a.n)[0]?.name||'Chưa có dữ liệu';
}
export function card(name,avatar,songs,stats){
 const text=(x,y,size,str,color='#fff',max=35)=>{
 let val=Array.from(String(str).replace(/[\x00-\x1f]/g,' '));if(val.length>max)val=val.slice(0,max-1).concat('…');
 return `<text x="${x}" y="${y}" fill="${color}" font-size="${size}">${val.join('').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}</text>`};
 const lilac='#ddceff';
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="600" font-family="DejaVu Sans">
 <defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#422568"/><stop offset=".6" stop-color="#181532"/><stop offset="1" stop-color="#30245f"/></linearGradient><radialGradient id="h"><stop stop-color="#be87ff" stop-opacity=".8"/><stop offset="1" stop-color="#7957f0" stop-opacity="0"/></radialGradient><clipPath id="c"><circle cx="153" cy="170" r="83"/></clipPath></defs>
 <rect width="1080" height="600" fill="url(#g)"/><circle cx="900" cy="100" r="350" fill="url(#h)"/>
 ${Array.from({length:190},(_,i)=>`<circle cx="${i*179%1080}" cy="${i*i*17%601}" r="${i%4*.5}" fill="white" opacity=".45"/>`).join('')}
 <path d="M927 57 A76 76 0 1 0 1004 158 A87 87 0 0 1 927 57" fill="#ffe6ce"/>
 ${[0,1,2,3,4,5,6,7].map(n=>`<path d="M-10 ${262+n*6} Q300 190 630 ${248+n*4} T1100 ${212+n*9}" fill="none" stroke="#e0c1ff" opacity=".23"/>`).join('')}
 <circle cx="153" cy="170" r="90" stroke="#e4cfff" stroke-width="3" fill="#503975"/>
 ${avatar?`<image clip-path="url(#c)" x="70" y="87" width="166" height="166" xlink:href="data:image/png;base64,${avatar.toString('base64')}"/>`:text(125,195,70,'♫')}
 ${text(282,127,21,'L U N A    /    M U S I C',lilac)}${text(280,192,48,name,'white',15)}
 ${[songs.length,stats.favs,stats.lists].map((n,i)=>`<rect x="${56+i*328}" y="302" width="312" height="113" rx="22" fill="#ffffff" fill-opacity=".085" stroke="#9886bd" stroke-opacity=".4"/>${text(81+i*328,353,38,n)}${text(81+i*328,389,21,['Lượt phát gần đây','Bài yêu thích','Playlist riêng'][i],lilac)}`).join('')}
 ${text(60,468,19,'BÀI NỔI BẬT',lilac)}${text(555,468,19,'NGHỆ SĨ / KÊNH',lilac)}
 ${text(60,513,27,top(songs,'url','title'),'white',21)}${text(555,513,27,top(songs,'artist','artist'),'white',21)}
 ${text(60,565,17,'Dựa trên tối đa 100 lượt phát gần nhất của bạn.','#b2a5d2',80)}</svg>`;
 return new Resvg(svg,{font:{loadSystemFonts:false,fontFiles:[fileURLToPath(new URL('../assets/DejaVuSans.ttf',import.meta.url))]}}).render().asPng();
}
