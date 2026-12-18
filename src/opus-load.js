// OPUS_SET_COMPLEXITY, not bitrate. Apply once per affected encoder.
const tuned=new WeakMap();
export function adapt(resource,{gap,late,throttled},enabled=process.env.OPUS_ADAPT!=='off'){
 const enc=resource.encoder?.encoder;
 if(!enabled||typeof enc?.encoderCTL!=='function')return 'default';
 if(tuned.has(enc))return tuned.get(enc);
 if(!(throttled>150&&(late>=120||gap>=150)))return 'default';
 try{enc.encoderCTL(4010,5);tuned.set(enc,5)}catch{tuned.set(enc,'unsupported')}
 return tuned.get(enc);
}
