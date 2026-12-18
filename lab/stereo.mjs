import {Transform,pipeline} from 'node:stream';
// Interleaved stereo signed 16-bit PCM, 48 kHz. No stream recreation.
const low=1-Math.exp(-2*Math.PI*160/48000),high=1-Math.exp(-2*Math.PI*4200/48000);
const curves=new Map([['original',[0,0]],['bass',[.55,0]],['clarity',[0,.32]]]);
function limit(v){const a=Math.abs(v);if(a<=28000)return Math.round(v);return Math.sign(v)*Math.round(28000+4767*Math.tanh((a-28000)/4767))}
export class Stereo extends Transform{
 constructor(){super();this.tail=Buffer.alloc(0);this.lo=[0,0];this.hi=[0,0];this.b=this.h=this.left=0;this.target=curves.get('original')}
 effect(key){const t=curves.get(key);if(!t)throw Error('Unsupported preset');if(t!==this.target){this.target=t;this.left=1440}return key}
 _transform(chunk,encoding,done){
  const data=this.tail.length?Buffer.concat([this.tail,chunk]):chunk;
  const n=data.length-data.length%4;this.tail=Buffer.from(data.subarray(n));const out=Buffer.allocUnsafe(n);
  for(let i=0;i<n;i+=4){
   if(this.left){this.b+=(this.target[0]-this.b)/this.left;this.h+=(this.target[1]-this.h)/this.left;this.left--}
   const wet=Math.min(1,this.b/.55+this.h/.32);
   for(let c=0;c<2;c++){
    const j=i+2*c,x=data.readInt16LE(j);
    this.lo[c]+=low*(x-this.lo[c]);this.hi[c]+=high*(x-this.hi[c]);
    const y=x+this.b*this.lo[c]+this.h*(x-this.hi[c]);
    out.writeInt16LE(wet?Math.max(-32768,Math.min(32767,Math.round(y+wet*(limit(y)-y)))):x,j);
   }
  }
  done(null,out);
 }
 _flush(done){done(this.tail.length?Error('Incomplete PCM stereo frame'):null)}
}
export function stereoSession(){
 let current,key='original';
 return {playerOptions:{skipFFmpeg:false},nodeOptions:{disableEqualizer:true,async onAfterCreateStream(stream){
  const eq=new Stereo();eq.effect(key);current=eq;
  pipeline(stream,eq,()=>{if(current===eq)current=null});return {stream:eq,type:'raw'};
 }},effect(name){if(!curves.has(name))throw Error('Unsupported preset');current?.effect(name);key=name;return key}};
}
