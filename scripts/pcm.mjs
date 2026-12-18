// ZiPlayer 1.0.5 has no output format option on its playback filter.
// Only patch the pinned distribution. Never accept raw bytes from a plugin.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {createHash} from 'node:crypto';
const path=createRequire(import.meta.url).resolve('ziplayer');
const source=readFileSync(path,'utf8');
if(source.includes('const lunaPCMStreams = new WeakSet();'))process.exit(0);
if(createHash('sha256').update(source).digest('hex')!=='8dfe7d7ce7fe3a73ceac848e8e7ba41683567004530e651a993693f323ebc13a'){
 console.warn('[Audio] Unknown ZiPlayer build: keeping original pipeline');process.exit(0);
}
const patched=source.replace('var FilterEngine = class {','const lunaPCMStreams = new WeakSet();\nvar FilterEngine = class {')
.replace('const inputType = import_voice4.StreamType.OggOpus;',`const lunaPCM = Boolean(this.bus && filterString && process.env.LUNA_PCM !== 'off');
    const inputType = lunaPCM ? import_voice4.StreamType.Raw : import_voice4.StreamType.OggOpus;
    if (lunaPCM) args.push('-vn','-c:a','pcm_s16le','-f','s16le','-ar','48000','-ac','2','pipe:1'); else`)
.replace('output.inputType = inputType;', 'if (lunaPCM) lunaPCMStreams.add(output);\n    output.inputType = inputType;')
.replace('if (resolvedInputType === import_voice3.StreamType.Raw) {',`if (lunaPCMStreams.has(stream)) return this.createInlineVolumeResource(stream, track, import_voice3.StreamType.Raw, outputSignal);
    if (resolvedInputType === import_voice3.StreamType.Raw) {`);
writeFileSync(path+'.tmp',patched);renameSync(path+'.tmp',path);
console.log('[Audio] ZiPlayer filter PCM bridge installed');
