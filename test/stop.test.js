import test from 'node:test';
import assert from 'node:assert/strict';
import {stopPlayback} from '../src/stop.js';
for(const mode of ['silent','event','next','failed'])test(mode,async()=>{
 const panels=new Map([['1','old']]);let count=0;
 const close=id=>{count++;panels.delete(id)};
 const p={guildId:'1',stop:async()=>{if(mode==='event')close('1');if(mode==='next')panels.set('1','new');return mode!=='failed'}};
 assert.equal(await stopPlayback(p,panels,close),mode!=='failed');
 assert.equal(count,['silent','event'].includes(mode)?1:0);
 assert.equal(panels.get('1'),mode==='next'?'new':mode==='failed'?'old':undefined);
});
