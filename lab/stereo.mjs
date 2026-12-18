import {Transform,pipeline} from 'node:stream';
// Interleaved stereo signed 16-bit PCM, 48 kHz. No stream recreation.
const low=1-Math.exp(-2*Math.PI*160/48000),high=1-Math.exp(-2*Math.PI*4200/48000);
const curves=new Map([['original',[0,0]],['bass',[.55,0]],['clarity',[0,.32]]]);
// Stereo-linked sample peak limiter: immediate attack, 50 ms hold, 150 ms release.
const ceiling=29204, release=1-Math.exp(-1/7200);
// Peaking EQ, 48 kHz. Independent transposed direct form II states per channel.
function peak(hz,db,q){
 const w=2*Math.PI*hz/48000,A=10**(db/40),alpha=Math.sin(w)/(2*q),a=1+alpha/A;
 const b0=(1+alpha*A)/a,b1=-2*Math.cos(w)/a,b2=(1-alpha*A)/a,a2=(1-alpha/A)/a;
 const u=[0,0],v=[0,0];
 return (x,c)=>{const y=b0*x+u[c];u[c]=b1*(x-y)+v[c];v[c]=b2*x-a2*y;return y};
}
curves.set('crystal',[0,0,1]);
export class Stereo extends Transform{
 constructor(){super();this.gain=1;this.hold=0;this.tail=Buffer.alloc(0);this.lo=[0,0];this.hi=[0,0];this.b=this.h=this.left=this.mix=0;this.mid=peak(290,-1.7,.85);this.voice=peak(3100,1.6,.9);this.air=peak(10500,1.1,.8);this.target=curves.get('original')}
 effect(key){const t=curves.get(key);if(!t)throw Error('Unsupported preset');if(t!==this.target){this.target=t;this.left=1440}return key}
 _transform(chunk,encoding,done){
  const data=this.tail.length?Buffer.concat([this.tail,chunk]):chunk;
  const n=data.length-data.length%4;this.tail=Buffer.from(data.subarray(n));const out=Buffer.allocUnsafe(n);
  for(let i=0;i<n;i+=4){
   if(this.left){this.b+=(this.target[0]-this.b)/this.left;this.h+=(this.target[1]-this.h)/this.left;this.mix+=((this.target[2]||0)-this.mix)/this.left;this.left--}
   const wet=Math.min(1,this.b/.55+this.h/.32+this.mix);
   let l,r;
   for(let c=0;c<2;c++){
    const j=i+2*c,x=data.readInt16LE(j);
    this.lo[c]+=low*(x-this.lo[c]);this.hi[c]+=high*(x-this.hi[c]);
    let y=x+this.b*this.lo[c]+this.h*(x-this.hi[c]);
    if(this.mix)y+=this.mix*(.77*this.air(this.voice(this.mid(x,c),c),c)-x);
    if(c===0)l=y;else r=y;
   }
   const amp=Math.max(Math.abs(l),Math.abs(r));
   const cap=32768+(ceiling-32768)*wet;
   if(!wet){this.gain=1;this.hold=0}
   else if(amp*this.gain>=cap){this.gain=cap/amp;this.hold=2400}
   else if(this.hold>0)this.hold--;
   else this.gain=Math.min(this.gain+(1-this.gain)*release,amp?cap/amp:1);
   const g=wet===0?1:Math.min(1+wet*(this.gain-1),amp?cap/amp:1);
   out.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(l*g))),i);
   out.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(r*g))),i+2);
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
