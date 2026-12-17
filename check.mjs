import {Client} from 'discord.js';
let bot;Client.prototype.login=async function(){bot=this};
process.env.DISCORD_TOKEN='offline';process.env.PORT='18945';
await import('./src/index.js');
for(const url of ['/live','/ready','/health','/bad'])console.log(url,(await fetch('http://127.0.0.1:18945'+url)).status);
for(const c of ['help','ping','247 status','247 on','filter','np']){const reply=x=>{console.log(c,x.embeds?.[0].toJSON().title||x.embeds?.[0].toJSON().description);return {edit:reply}};await bot.listeners('messageCreate').at(-1)({guildId:'1',id:c,content:'B.'+c,author:{id:'1'},createdTimestamp:Date.now(),reply})}
const run=async(content,id)=>{let result;await bot.listeners("messageCreate").at(-1)({guildId:"1",id:content+id,content:"B."+content,author:{id},createdTimestamp:Date.now(),reply:x=>result=x.embeds[0].toJSON().description});return result};
if(!(await run("247 on","1243061570247069696")).includes("bật")||!(await run("leave","2")).includes("🔒"))throw Error("247 check failed");
process.emit('SIGTERM');
