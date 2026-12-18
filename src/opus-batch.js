// Limit synchronous PCM work on the voice timer's event loop. Keep Prism's
// original assembler, encoder state and backpressure (one callback per write).
const installed=new WeakSet();
export function paceEncoder(resource,enabled=process.env.OPUS_BATCH!=='off'){
 const enc=resource?.encoder;
 if(!enabled||enc?._required!==3840||typeof enc._transform!=='function'||enc.destroyed||installed.has(enc))return false;
 const transform=enc._transform;
 enc._transform=function(chunk,encoding,done){
  const limit=3840*4;
  if(chunk.length<=limit)return transform.call(this,chunk,encoding,done);
  let pos=0;
  const step=()=>{
   if(this.destroyed)return done();
   const part=chunk.subarray(pos,pos+limit);pos+=part.length;
   let failure;
   try{transform.call(this,part,encoding,err=>{
    if(err||pos===chunk.length)return done(err);
    setImmediate(step);
   });}catch(err){failure=err}
   if(failure)done(failure);
  };
  step();
 };
 installed.add(enc);return true;
}
