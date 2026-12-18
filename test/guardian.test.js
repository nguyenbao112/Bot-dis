import {EventEmitter} from 'node:events';
import test from 'node:test';
import assert from 'node:assert/strict';
import {guardian} from '../src/guardian.js';
for(const scenario of ['outage','kick','off','leave','removed','moved','permission','recovered'])test('guardian '+scenario,()=>{
 const tasks=[];let n=0,on=true;const c=new EventEmitter(),p={connection:c};c.joinConfig={channelId:'a'};c.rejoin=()=>n++;
 const g=guardian({active:()=>on,room:()=>scenario==='removed'?null:{id:scenario==='moved'?'b':'a',joinable:scenario!=='permission',speakable:true},log:()=>{},schedule:f=>{tasks.push(f);return {unref(){}}}});
 g(p,c);g(p,c);c.state={status:'disconnected',reason:scenario==='leave'?3:0,closeCode:scenario==='kick'?4014:1006};c.emit('stateChange',{},c.state);
 if(scenario==='off')on=false;if(scenario==='recovered')c.emit('stateChange',c.state,{status:'ready'});
 while(tasks.length)tasks.shift()();assert.equal(n,scenario==='outage'?3:0);
});
