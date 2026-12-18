// Fixed FFmpeg graphs only. Convert before EQ to avoid integer clipping.
// One linked lookahead limiter; no automatic gain. Volume follows this stage.
const curves=new Map([
 ['safe',[]],
 ['crystal',['equalizer=f=285:t=q:w=0.85:g=-1.6','equalizer=f=2800:t=q:w=0.9:g=1.4','treble=f=9400:g=0.8']],
 ['deep',['highpass=f=30','bass=f=105:w=0.7:t=q:g=3.5','equalizer=f=270:t=q:w=1:g=-1.4']]
]);
export const studioNames=[...curves.keys()];
export function studio(name){
 const curve=curves.get(name);if(!curve)return null;
 const ffmpegFilter=['aformat=sample_fmts=dblp:sample_rates=48000:channel_layouts=stereo',...curve,
  'alimiter=limit=0.89:attack=5:release=100:level=0:latency=1'].join(',');
 return {name,description:'Luna Studio',category:'custom',ffmpegFilter};
}
