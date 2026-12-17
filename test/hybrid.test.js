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
test('unique commands',()=>assert.equal(new Set(commands.map(x=>x.name)).size,31));
test('setup permission, slash 0 and routing',async()=>{
 const dir=mkdtempSync(tmpdir()+'/hybrid-');process.env.MUSIC_SETTINGS_PATH=dir+'/settings';
 try{const client=new EventEmitter(),calls=[];install(client,async(m,c,q)=>{calls.push([c,q]);await m.reply('ok')});const slash=client.listeners('interactionCreate')[0];
 const i={isChatInputCommand:()=>true,inCachedGuild:()=>true,guildId:'1',guild:{members:{}},commandName:'setup',options:{data:[{value:'2'}],getChannel:()=>({id:'2',permissionsFor:()=>({has:()=>true})})},user:{id:'nonadmin'},deferReply:async()=>{},editReply(text){this.replied=true;this.text=text}};
 await slash(i);assert.match(i.text,/🔒/);i.user.id=MUSIC_ADMIN_ID;await slash(i);assert.match(i.text,/<#2>/);i.commandName='volume';i.options.data=[{value:0}];await slash(i);assert.deepEqual(calls,[['volume','0']]);
 }finally{delete process.env.MUSIC_SETTINGS_PATH;rmSync(dir,{recursive:true})}
});
test('guild sync verifies Discord response without global contexts',async()=>{const {syncSlash}=await import('../src/hybrid.js');let rows=[];assert.equal(await syncSlash({fetch:async()=>rows,set:async data=>{assert(data.every(x=>!('contexts' in x)));rows=data}},true),31)});
test('preserve unrelated commands',async()=>{const {syncSlash}=await import('../src/hybrid.js');const rows=[{type:1,name:'other'}];assert.equal(await syncSlash({fetch:async()=>rows,create:async d=>rows.push(d)}),31);assert.equal(rows.length,32)});
