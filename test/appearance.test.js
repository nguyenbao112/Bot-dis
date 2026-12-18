import test from 'node:test';
import assert from 'node:assert/strict';
import {styleBody,setStyle,voiceLabels} from '../src/appearance.js';
test('Sakura lavender and validation',async()=>{
 assert.equal(styleBody('sakura').display_name_font_id,3);assert.equal(styleBody('sakura #xyz'),null);
 assert.match(await setStyle({patch:async()=>({display_name_styles:{font_id:3,effect_id:3,colors:[11766015]}})},'1','sakura'),/✅/);
});
test('voice opt-in, dedup, pause and manual change',async()=>{
 const calls=[],v=voiceLabels({put:async(_,x)=>calls.push(x.body.status)}),p={currentTrack:{title:'Test'}};
 await v.update('1','2',p);await v.update('1','2',p,true);await v.update('1','2',p);p.isPaused=true;await v.update('1','2',p);v.observe('2','manual');await v.update('1',null,p);assert.deepEqual(calls,['🎵 Test','⏸️ Test']);
});
test('leaving clears owned label',async()=>{const calls=[],v=voiceLabels({put:async(_,x)=>calls.push(x.body.status)});await v.update('1','2',null,true);await v.update('1',null,null);assert.equal(calls.at(-1),null)});
test('idle clears title even during pending write, next track still works',async()=>{
 const calls=[],v=voiceLabels({put:async(_,x)=>calls.push(x.body.status)}),p={currentTrack:{title:'A'}};
 await v.update('1','2',p,true);p.isPaused=true;await Promise.all([v.update('1','2',p),v.update('1','2',null)]);await v.update('1','2',null);await v.update('1','2',{currentTrack:{title:'B'}});assert.deepEqual(calls,['🎵 A','⏸️ A',null,'🎵 B']);
});
