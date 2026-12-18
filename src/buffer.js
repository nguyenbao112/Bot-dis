import {PassThrough,pipeline} from 'node:stream';
// Buffer compressed HLS segments only. Never wait for the buffer to fill.
export function ahead(source){
 if(!source?.pipe||!Number.isFinite(source.metadata?.segmentIndex)||process.env.SC_READ_AHEAD==='off')return source;
 const out=new PassThrough({readableHighWaterMark:384*1024,writableHighWaterMark:64*1024});
 out.metadata=source.metadata;
 pipeline(source,out,()=>{});
 return out;
}
const counters=new WeakMap();
export function sampleFrames(resource){
 if(typeof resource.read!=='function')return {miss:0,bursts:0,late:0};
 let count=counters.get(resource);
 if(!count){
  count={miss:0,bursts:0,late:0};let prev=0,empty=false;
  const read=resource.read;
  resource.read=function(...args){
   const now=performance.now(),packet=read.apply(this,args);
   if(prev&&now-prev>60)count.late=Math.max(count.late,Math.round(now-prev));
   prev=now;
   if(!packet&&!this.ended){count.miss++;if(!empty)count.bursts++}
   empty=!packet;return packet;
  };
  counters.set(resource,count);
 }
 const report={...count};count.miss=count.bursts=count.late=0;return report;
}
