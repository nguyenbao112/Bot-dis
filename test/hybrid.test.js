import test from 'node:test';
import assert from 'node:assert/strict';
import {commands,install,parseMessage} from '../src/hybrid.js';
import {EventEmitter} from 'node:events';
import {MUSIC_ADMIN_ID} from '../src/core.js';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
const msg={guildId:'1',channelId:'2',content:'B.p hello',author:{},member:{voice:{channelId:'3'}}};
const cfg={prefix:true,requests:true,channel:'2'};
test('prefix once',()=>assert.deepEqual(parseMessage(msg,cfg),['p','hello']));
test('plain text + url',()=>{for(const content of ['nhạc chill','https://example.org/x'])assert.deepEqual(parseMessage({...msg,content},cfg),['play',content])});
test('ignore other channels, bots and non-listeners',()=>{for(const patch of [{channelId:'4'},{author:{bot:true}},{member:null},{webhookId:'4'}])assert.equal(parseMessage({...msg,content:'abc',...patch},cfg),undefined)});
test('disabled prefix never turns into song',()=>assert.equal(parseMessage(msg,{...cfg,prefix:false}),undefined));
test('unique commands',()=>assert.equal(new Set(commands.map(x=>x.name)).size,38));
test('setup permission, slash 0 and routing',async()=>{
 const dir=mkdtempSync(tmpdir()+'/hybrid-');process.env.MUSIC_SETTINGS_PATH=dir+'/settings';
 try{const client=new EventEmitter(),calls=[];install(client,async(m,c,q)=>{calls.push([c,q]);await m.reply('ok')});const slash=client.listeners('interactionCreate')[0];
 const i={isChatInputCommand:()=>true,inCachedGuild:()=>true,guildId:'1',guild:{members:{}},commandName:'setup',options:{data:[{value:'2'}],getChannel:()=>({id:'2',permissionsFor:()=>({has:()=>true})})},user:{id:'nonadmin'},deferReply:async()=>{},editReply(text){this.replied=true;this.text=text}};
 await slash(i);assert.match(i.text,/🔒/);i.user.id=MUSIC_ADMIN_ID;await slash(i);assert.match(i.text,/<#2>/);i.commandName='volume';i.options.data=[{value:0}];await slash(i);assert.deepEqual(calls,[['volume','0']]);
 }finally{delete process.env.MUSIC_SETTINGS_PATH;rmSync(dir,{recursive:true})}
});
import {removeDuplicates} from '../src/hybrid.js';
test('only remove guild copies, safe twice',async()=>{
 const local=[{id:'a',type:1,name:'play'},{id:'b',type:2,name:'play'},{id:'c',type:1,name:'extra'}];
 const api={fetch:async()=>local,delete:async id=>local.splice(local.findIndex(c=>c.id===id),1)};
 const global={fetch:async()=>commands};
 assert.equal(await removeDuplicates(global,api),1);assert.equal(await removeDuplicates(global,api),0);assert.deepEqual(local.map(x=>x.id),['b','c']);
});
test('retain local if globals missing',async()=>assert.rejects(removeDuplicates({fetch:async()=>[]},{}),/Incomplete/));
test('preserve unrelated commands',async()=>{const {syncSlash}=await import('../src/hybrid.js');const rows=[{type:1,name:'other'}];assert.equal(await syncSlash({fetch:async()=>rows,create:async d=>rows.push(d)}),38);assert.equal(rows.length,39)});
test('new slash options map to the existing prefix handlers',async()=>{
 const {slashArgs}=await import('../src/hybrid.js');
 assert.deepEqual(commands.find(x=>x.name==='voicestatus').options[0].choices.map(x=>x.value),['on','off','status']);
 assert.equal(slashArgs('voicestatus',[]),'status');
 assert.equal(slashArgs('voicestatus',[{value:'on'}]),'on');
 assert.equal(slashArgs('style',[{name:'mau',value:'#B388FF'},{name:'font',value:'sakura'}]),'sakura #B388FF');
 assert.equal(slashArgs('panel',[{value:'mini'}]),'mini');
 for(const c of ['abrepeat','smartpause'])assert.equal(slashArgs(c,[]),'status');
});
