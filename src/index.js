import {sources,route,sourceCommand,sourceChoice} from './source.js';
import {TikTokPlugin,isTikTokUrl} from './tiktok.js';
import {mixSeed,chooseMix} from './mix.js';
import {protectVideo,youtubeId} from './youtube.js';
import {voiceExit} from './voice-exit.js';
import {roomRequests,roomBlock,followRoom,RoomError,retryDisposedConnect} from './room.js';
import {paceEncoder} from './opus-batch.js';
import {connectSaved,errorTag,handoff,savedRoom} from './handoff.js';
import {resumeSource,restoreTrack,resumeAfterDeploy,waitForAudio} from './restore.js';
import {cancelSegment} from './segment.js';
import {setStyle,voiceLabels} from './appearance.js';
import {unattended,cooldown} from './smart.js';
import {findSongs} from './search.js';
import {personal} from './personal.js';
import {libraryView} from './library-ui.js';
import {library} from './library.js';
import {guardian} from './guardian.js';
import {boards} from './board.js';
import {guardYouTube,extractMs,interval} from './stability.js';
import {lunaText} from "./icons.js";
import {syncMute,heldByMute} from './mute.js';
import {memory,capture,ended} from './memory.js';
import {monitorAudio,audioReport} from "./diagnostics.js";
import {database} from './settings.js';
import {stopPlayback} from "./stop.js";
import {guide,installGuide} from "./help.js";
import {syncIcons} from "./icons.js";
import {cleanup} from "./cleanup.js";
const expire=cleanup();
import {install} from "./hybrid.js";
import {panel,action,themes} from "./panel.js";
import {options,configure,filter,prioritize,watch,restoreEQ} from "./audio.js";
import { controls, control } from "./controls.js";
import { request } from "./match.js";
import {shouldLeave,linkCache,health} from "./runtime.js";
import { MUSIC_ADMIN_ID, canControl, guildQueue, eventGuard } from "./core.js";
import "dotenv/config";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";
import http from "http";
import https from "https";
import {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  PermissionFlagsBits,
  Events,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} from "discord.js";
import { PlayerManager } from "ziplayer";
import {
  YouTubePlugin,
  SpotifyPlugin,
  SoundCloudPlugin,
  TTSPlugin,
} from "@ziplayer/plugin";
import { InfinityPlugin } from "@ziplayer/infinity";

/* =========================================================
   CONFIG
========================================================= */

const acceptEvent = eventGuard();
const enqueue = guildQueue();
const waitFor=cooldown();
const batches=new Map();
const denied = "🔒 Chỉ người yêu cầu bài hiện tại hoặc quản trị viên nhạc mới được điều khiển.";

const TOKEN = process.env.DISCORD_TOKEN || process.env.TOKEN;

if (!TOKEN) {
  console.error("❌ Không tìm thấy DISCORD_TOKEN hoặc TOKEN trong .env");
  process.exit(1);
}

/* =========================================================
   DISCORD CLIENT
========================================================= */

const loop = monitorEventLoopDelay({ resolution: 20 });
loop.enable();
let loopP95 = "—", cpuPercent = "—";
let cpu = process.cpuUsage(), sampled = performance.now();
setInterval(() => {
  const now = performance.now(), current = process.cpuUsage();
  cpuPercent = ((current.user + current.system - cpu.user - cpu.system) / (now - sampled) / 10).toFixed(1);
  loopP95 = (loop.percentile(95) / 1e6).toFixed(1);
  loop.reset();
  cpu = current;
  sampled = now;
}, 10000).unref();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

/* =========================================================
   PLAYER MANAGER
========================================================= */

let lookup;
const manager = new PlayerManager({
  plugins: [
    new TikTokPlugin(),
    protectVideo(guardYouTube(new YouTubePlugin({preferYoutubei:true})),true),
    protectVideo(new SpotifyPlugin()),
    protectVideo(resumeSource(new SoundCloudPlugin())),
    protectVideo(new TTSPlugin()),
    protectVideo(new InfinityPlugin()),
  ],
  autoCleanup: false,
  leaveOnEmpty: false,
  leaveOnEnd: false,
  leaveTimeout: 0,
  extractorTimeout: extractMs,
});

/* =========================================================
   HELPER: RESOLVE SHORT LINK SOUNDCLOUD & FORMAT TIME
========================================================= */

const resolveUrl = linkCache(url => new Promise((resolve,reject)=>{
  const req=https.get(url,{signal:AbortSignal.timeout(4000)},res=>{
    res.resume();
    if(res.statusCode>=500) return reject(Error('SoundCloud unavailable'));
    try {
      const link=new URL(res.headers.location || url,url);
      resolve(link.protocol==='https:' && /(^|\.)soundcloud\.com$/i.test(link.hostname) ? link.href : url);
    } catch { resolve(url); }
  });
  req.on('error',reject);
}));
let closing=false;
const sessions=new Map(),exits=voiceExit();
const audioMonitor=monitorAudio(sessions,manager,loop,()=>cpuPercent);
function session(id){
  if(!sessions.has(id)) sessions.set(id,{keep:music.rows.get(id)?.keep===true,busy:0});
  return sessions.get(id);
}
function inspect(id,state){
  const channel=client.guilds.cache.get(id)?.members.me?.voice.channel;
  const p=manager.get(id);
  if(!channel || !p){
    delete state.vacant;
    state.empty=state.idle=null;
    if(!state.busy && !state.keep) sessions.delete(id);
    return;
  }
  const empty=!channel.members.some(m=>!m.user.bot);
  const away=unattended(state,channel.id,empty,music.rows.get(id)?.smartPause!==false,Date.now());
  if(!restoring.has(id)&&p.currentTrack)handleMute(p,client.guilds.cache.get(id)?.members.me?.voice.serverMute===true,away);
  const idle=!p.currentTrack && !p.isPlaying && !p.isPaused && !p.upcomingTracks?.length && !state.busy;
  if(idle && liveTracks.has(id) && !liveTracks.get(id).timer)finish(p);
  if(shouldLeave(state,empty,idle,Date.now()) && !state.busy){
    console.log(`[Voice] auto-leave guild=${id} empty=${empty} idle=${idle} keep=${state.keep}`);
    cancelSegment(p);
    liveTracks.delete(id);
    void persist(id,{current:null,queue:[],voice:null,position:0});
    exits.forget(id);sessions.delete(id);
    closePanel(id);
    Promise.resolve(manager.destroy(id)).catch(e=>console.warn(e.message));
  }
}
const guardVoice=guardian({
 active:p=>!closing && client.isReady() && sessions.get(p.guildId)?.keep && manager.get(p.guildId)===p,
 room:p=>client.guilds.cache.get(p.guildId)?.members.me?.voice.channel
});
function watchVoice(p,conn,current){
 const connection=conn??p.connection;
 watch(p,connection,current);
 guardVoice(p,connection);
 exits.ready(p.guildId,connection?.joinConfig?.channelId??client.guilds.cache.get(p.guildId)?.members.me?.voice.channelId);
 syncLabel(p.guildId,true);
}
function handleMute(p,muted,away=false){
  if(!p||closing)return;
  const reason=muted?'mute':away?'empty':null;
  const state=sessions.get(p.guildId);
  const previous=state?.pauseReason;
  if(state)state.pauseReason=reason;
  syncMute(p,Boolean(reason),on=>{
    void panels.get(p.guildId)?.refresh?.();
    const text=on?(muted?'🔇 Bot bị tắt mic trên server. Đã tạm dừng.':'⏸️ Phòng trống 30 giây. Luna tạm dừng nhưng vẫn ở lại.'):(previous==='empty'?'▶️ Luna phát tiếp bài đang nghe.':'🔊 Đã mở mic. Nhạc đang phát tiếp.');
    const ch=p.textChannel||client.channels.cache.get(p.textChannelId);
    ch?.send(notice(text)).then(m=>setTimeout(()=>m.delete().catch(()=>{}),20000).unref()).catch(e=>console.warn('Mute notice',e.code));
  }).catch(e=>console.warn('Mute sync',e.message));
}
client.on(Events.VoiceStateUpdate,(old,next)=>{
  const id=next.guild.id;
  if(!closing&&next.id===client.user?.id&&old.channelId){
    if(next.channelId)exits.ready(id,next.channelId);
    else{
      const p=manager.get(id);
      const ch=p?.textChannel||liveTracks.get(id)?.channel||client.channels.cache.get(p?.textChannelId||music.rows.get(id)?.text);
      exits.lost(id,old.channelId,()=>!closing&&client.isReady()&&client.guilds.cache.has(id)&&!next.guild.members.me?.voice.channelId,text=>{
        if(ch?.send&&ch.guildId===id)void ch.send(notice(text)).then(m=>setTimeout(()=>m.delete().catch(()=>{}),20000).unref()).catch(e=>console.warn('[Voice] exit notice',e.code));
      });
    }
  }
  if(next.id===client.user?.id && old.channelId && !next.channelId && !closing && sessions.get(id)?.keep){
    const state=sessions.get(id);
    const connection=manager.get(id)?.connection;
    // A failed join may produce its own disconnect just after connect() rejects.
    if(!state.failedJoin&&(!state.joining||connection?.state?.closeCode===4014)){
      state.cancelRestore=true;
      void persist(id,{voice:null});
    }
  }
  if(next.id===client.user?.id && old.channelId && !next.channelId)console.log(`[Voice] disconnected guild=${id} keep=${sessions.get(id)?.keep} closing=${closing}`);
  if(sessions.has(id)) inspect(id,session(id));
});
client.on(Events.GuildDelete,g=>{exits.forget(g.id);sessions.delete(g.id);audioSettings.delete(g.id);closePanel(g.id);});
const labels=voiceLabels(client.rest,(id,channel)=>{
 if(!closing&&music.rows.get(id)?.statusRoom===channel)void music.save(id,{statusRoom:null});
});
client.on('raw',packet=>{
 if(packet.t==='VOICE_CHANNEL_STATUS_UPDATE')labels.observe(packet.d.id??packet.d.channel_id,packet.d.status??null);
});
function syncLabel(id,resume=false){
  if(closing||(!resume&&!labels.active.has(id)))return;
  const room=client.guilds.cache.get(id)?.members.me?.voice.channelId;
  const p=liveTracks.has(id)&&!liveTracks.get(id).ended?manager.get(id):null;
  void (resume&&!labels.active.has(id)?labels.resume(id,room,p,music.rows.get(id)?.statusRoom):labels.update(id,room,p)).catch(e=>console.warn('[Voice status]',e.code));
}
const monitor=setInterval(()=>{
  if(client.isReady())for(const id of labels.active.keys())syncLabel(id);
  if(client.isReady()) for(const [id,state] of sessions) inspect(id,state);
  const limit=Number(process.env.RAM_LIMIT_MB);
  if(limit>0 && process.memoryUsage().rss>limit*1048576*0.8){
    resolveUrl.clear();
    console.warn('RAM > 80%: cleared link cache');
  }
},5000);

const formatDuration = (ms) => {
  if (!ms || Number.isNaN(ms)) return "Trực tiếp / Chưa rõ";
  const seconds = Math.floor((ms / 1000) % 60);
  const minutes = Math.floor((ms / (1000 * 60)) % 60);
  const hours = Math.floor(ms / (1000 * 60 * 60));

  const pad = (n) => (n < 10 ? `0${n}` : n);
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
};

/* =========================================================
   READY
========================================================= */

client.once(Events.ClientReady, (readyClient) => {
  void syncIcons(readyClient.application.emojis);
  console.log("========================================");
  console.log("🤖 BOT MUSIC ĐÃ ONLINE SẴN SÀNG");
  console.log(`👤 ${readyClient.user.tag}`);
  console.log("🎵 Nguồn hỗ trợ: YouTube, Spotify, SoundCloud, Infinity");
  console.log("========================================");
});

/* =========================================================
   EQUALIZER / FILTER
========================================================= */

const audioSettings=new Map();
/* =========================================================
   EVENTS
========================================================= */

const card = title => new EmbedBuilder().setColor(0x9985ff).setTitle(title);
function notice(text) {
  const color = /^(❌|🔒)/u.test(text) ? 0xff7187 : /^(🔎|🏓)/u.test(text) ? 0x9985ff : 0x42d9b0;
  return { embeds: [new EmbedBuilder().setColor(color).setDescription(lunaText(text.slice(0, 3900)))], allowedMentions: { parse: [], repliedUser: false } };
}
const panels=new Map();
const render=(p,t)=>panel(p,t,client.users.cache.get(t.requestedBy)?.username||t.requestedBy,sessions.get(p.guildId)?.keep,{...music.rows.get(p.guildId)?.view,open:panels.get(p.guildId)?.open});
function closePanel(id){
  const state=panels.get(id);
  if(!state)return;
  panels.delete(id);
  clearInterval(state.timer);
  state.collector?.stop();
  if(state.fixed){if(state.message)void board.idle(id,state.message);return;}
  if(state.stopping)return;
  state.message?.delete().catch(()=>state.message.edit({embeds:[card('⏹️ Đã kết thúc')],components:[]}).catch(()=>{}));
}
manager.on('trackStart',async(p,t)=>{
  paceEncoder(p.currentResource);
  if(!restoring.has(p.guildId))void historyStore.record(t).catch(e=>console.warn('[Recent]',e.code));
  const id=p.guildId, channel=p.textChannel||client.channels.cache.get(p.textChannelId);
  closePanel(id);
  session(id).idle=null;
  session(id).failedJoin=false;
  liveTracks.set(id,{title:t?.title,channel});
  syncLabel(id,true);
  if(!restoring.has(id)&&client.guilds.cache.get(id)?.members.me?.voice.serverMute)handleMute(p,true);
  if(!restoring.has(id))void persist(id);
  if(!channel||!t)return;
  const fixed=board.channel(id)?.id===channel.id;
  const state={fixed}; panels.set(id,state);
  const valid=()=>panels.get(id)===state && manager.get(id)===p && !!p.currentTrack;
  try{
    const data=render(p,t);
    const m=fixed?await board.show(id,channel,data):await channel.send(data);
    if(!valid()){if(fixed){if(!panels.has(id))void board.idle(id,m);return;}await m.delete().catch(()=>{});return;}
    state.message=m;
    let last=JSON.stringify(data),editing=false;
    async function refresh(){
      if(!valid()){if(panels.get(id)===state)closePanel(id);return;}
      if(editing)return;
      editing=true;
      try{
        const payload=render(p,t), key=JSON.stringify(payload);
        if(key!==last){await m.edit(payload);last=key;}
      }catch(e){console.warn('Panel:',e.message);}finally{editing=false;}
    }
    state.refresh=refresh;
    let nextTick=Date.now()+2000;
    state.timer=setInterval(()=>{
      const now=Date.now();if(now<nextTick)return;
      nextTick=now+interval(sessions.get(id),now);void refresh();
    },500);
    const collector=state.collector=m.createMessageComponentCollector();
    collector.on('end',()=>{if(panels.get(id)===state)closePanel(id)});
    collector.on('collect',async i=>{
      if(!acceptEvent(i.id))return;
      try{
        if(i.user.id!==MUSIC_ADMIN_ID&&waitFor(id,i.user.id,'button'))return await i.reply({content:'Chờ 1 giây rồi bấm lại nhé.',flags:64});
        if(i.customId==='heart'){
          const song=valid()?p.currentTrack:null;
          await i.deferReply({flags:64});
          return await i.editReply((await shelf(i.user.id,'save',song)).text);
        }
        await i.deferUpdate();
        if(['expand','collapse'].includes(i.customId)&&valid()){
          if(i.user.id!==MUSIC_ADMIN_ID&&(!i.member.voice.channelId||i.member.voice.channelId!==i.guild.members.me?.voice.channelId))return i.followUp({content:'Hãy vào cùng phòng với bot.',ephemeral:true});
          state.open=i.customId==='expand';return await refresh();
        }
        if(i.customId==='toggle' && i.guild.members.me?.voice.serverMute)return await i.followUp({content:'🔇 Hãy mở mic bot trên server trước.',ephemeral:true});
        const text=await enqueue(id,()=>valid()?action(p,i,()=>stopMusic(p,i.user.id)):'Bảng đã hết hiệu lực.');
        if(text)await i.followUp({content:lunaText(text),ephemeral:true,allowedMentions:{parse:[]}});
        if(i.customId!=="stop" && valid())void persist(id);
        await refresh();
      }catch(e){console.warn('Panel action:',e.message);if(i.deferred)await i.followUp({content:'Không thể thực hiện lúc này.',ephemeral:true}).catch(()=>{});}
    });
  }catch(e){if(panels.get(id)===state)closePanel(id);console.warn('Panel:',e.message);}
});
manager.on('trackEnd',p=>{cancelSegment(p);closePanel(p.guildId);finish(p)});
manager.on('queueEnd',p=>{
  const state=sessions.get(p.guildId);
  if(state){
    state.idle=null;
    if(state.keep){
      p.clearLeaveTimeout?.();
      guardVoice(p,p.connection);
    }
  }
  console.log(`[Voice] queue-end guild=${p.guildId} keep=${state?.keep}`);
  const last=liveTracks.get(p.guildId);
  if(last)last.ended=true;
  syncLabel(p.guildId);
  closePanel(p.guildId);finish(p);
});

manager.on("playerError", (player, error, track) => {
  console.error("========================================");
  console.error(`❌ PLAYER ERROR [${player?.guildId || "unknown"}]`);
  console.error("Track:", track?.title || "Không xác định");
  console.error(error);
  console.error("========================================");
  const channel=player?.textChannel||client.channels.cache.get(player?.textChannelId);
  if(channel&&track?.title){
    const source=track.source==='youtube'?'YouTube':track.source==='soundcloud'?'SoundCloud':track.source==='tiktok'?'TikTok':'nguồn nhạc';
    const text=`❌ Không phát được **${String(track.title).slice(0,160)}**: ${source} không cấp được luồng âm thanh. Bài chưa phát; thử lại sau hoặc gửi link khác.`;
    void channel.send(notice(text)).then(message=>expire(message,'play',text)).catch(e=>console.warn('[Playback notice]',e.message));
  }
});

/* =========================================================
   MESSAGE COMMAND
========================================================= */

installGuide(client);
const settingsPool=await database(process.env.DATABASE_URL);
const sourceStore=sources(settingsPool);
const historyStore=personal(settingsPool);
const shelf=library(settingsPool);
const music=memory(settingsPool);
const board=boards(client,music);
const liveTracks=new Map(), restoring=new Set();
function persist(id,patch={}){
 const p=manager.get(id),state=sessions.get(id);
 try{
 const voice=client.guilds.cache.get(id)?.members.me?.voice.channelId;
 const current=patch.current===null?null:p?.currentTrack;
 const resumeOnDeploy=Boolean(current?.requestedBy&&!p?.isPaused);
 return music.save(id,{...(p && !restoring.has(id)&&!state?.failedJoin?{...capture(p),...(heldByMute(p)?{paused:false}:{})}:{}),...(state?{keep:state.keep}:{}),...(voice?{voice}:{}),...(p?.textChannelId?{text:p.textChannelId}:{}),audio:audioSettings.get(id)||{},resumeOnDeploy,...patch});
 }catch(e){console.warn('[DB] snapshot',e.name);return Promise.resolve(false)}
}
function sessionOptions(id){return {volume:music.rows.get(id)?.volume??100,...options(audioSettings.get(id)),antiStuck:{enabled:true,maxRetries:1,retryDelayMs:1000,reusePreloadFirst:true,reduceQualityOnRetry:false},leaveOnEmpty:false,leaveOnEnd:false,leaveTimeout:0,extractorTimeout:extractMs,lowPerformance:false}}
async function preferences(p,data){
 if(!data)return;
 p.loop(data.loop||'off');p.autoPlay(!!data.auto);
 if(data.eq)await restoreEQ(p.filter,data.eq);
}
async function restoreMusic(){
 for(const [id,data] of music.rows){
  const resumeActive=resumeAfterDeploy(data),recover=data.keep===true||resumeActive;
  if(manager.get(id)||(!recover&&!client.guilds.cache.has(id)))continue;
  audioSettings.set(id,data.audio||{});
  if(data.board)void board.reset(id);
  if(!recover){console.log(`[Restore] ${id} keep=off no-active-track`);continue}
  const state=session(id);state.keep=data.keep===true;state.cancelRestore=false;

  restoring.add(id);
  let stage="lookup";
  const start=Date.now(),mark=stage=>console.log(`[Restore] ${id} ${stage} +${Date.now()-start}ms`);
  if(resumeActive&&!state.keep)mark('resume-after-deploy keep=off');
  try{
   const eligible=()=>!closing&&(state.keep||resumeActive)&&!state.cancelRestore&&sessions.get(id)===state&&!manager.get(id);
   const voice=await savedRoom(client,id,data.homeVoice||data.voice,eligible,mark);
   if(!voice||!eligible())continue;
   stage='create';
   const p=await manager.create(id,sessionOptions(id));
   const text=client.channels.cache.get(data.text);
   if(text?.guildId===id){p.textChannel=text;p.textChannelId=text.id}
   stage='connect';state.joining=true;
   const valid=()=>!closing&&(state.keep||resumeActive)&&!state.cancelRestore&&sessions.get(id)===state&&manager.get(id)===p;
   const conn=await connectSaved({player:p,channel:voice,valid,mark});
   if(!conn||!valid()){mark('cancelled');return}
   state.joining=false;state.failedJoin=false;
   watchVoice(p,conn,()=>manager.get(id));
   mark('voice-ready');stage='preferences';
   await preferences(p,data);
   if(!valid())return;
   stage="track";
   if(data.current && data.current.requestedBy){
    let audioReady=Boolean(data.paused);
    for(let attempt=1;attempt<=2;attempt++){
     if(!valid())break;
     await restoreTrack(p,data,mark);
     if(data.paused){audioReady=true;break}
     audioReady=await waitForAudio(p,data.current.url,{timeoutMs:12000});
     if(audioReady){mark('audio-progress');break}
     mark(`audio-start-timeout attempt=${attempt}`);
     if(attempt<2&&valid()){
      await p.stop().catch(()=>false);
      await new Promise(resolve=>setTimeout(resolve,500));
     }
    }
    if(resumeActive&&audioReady&&p.currentTrack?.url===data.current.url){await music.save(id,{resumeOnDeploy:false});mark('resume-marker-cleared')}
    else if(resumeActive)mark('resume-marker-retained');
   }
   if(valid()&&data.queue?.length){p.queue.addMultiple(data.queue);if(!data.current)await p.play(null)}
  }catch(e){mark(`failed stage=${stage} ${errorTag(e)}`)}finally{
   if(state.joining&&!state.cancelRestore&&state.keep)state.failedJoin=true;
   state.joining=false;restoring.delete(id);if(client.guilds.cache.get(id)?.members.me?.voice.serverMute)handleMute(manager.get(id),true)}
 }
}
async function loadMusic(){
 try{await music.load();if(settingsPool)console.log('[DB] Music ready:',music.rows.size,'servers');}
 catch(e){console.warn('[DB] music load failed',e.code);setTimeout(loadMusic,30000).unref();return;}
 if(client.isReady())await restoreMusic();else client.once(Events.ClientReady,restoreMusic);
}
const musicReady=loadMusic();
const checkpoint=setInterval(()=>{if(!closing)for(const id of sessions.keys())if(manager.get(id)&&!restoring.has(id))void persist(id)},15000).unref();
function finish(p){
 const id=p.guildId;
 if(restoring.has(id))return;
 const last=liveTracks.get(id);
 if(!last||closing||last.stopping)return;
 clearTimeout(last.timer);
 last.timer=setTimeout(async()=>{
  last.timer=null;
  if(closing||last.stopping||liveTracks.get(id)!==last||manager.get(id)!==p||p.isPlaying||p.isPaused||p.upcomingTracks.length)return;
  liveTracks.delete(id);syncLabel(id);closePanel(id);
  void persist(id,{current:null,queue:[],position:0,paused:false});
  try{const m=await last.channel?.send(ended(last.title,sessions.get(id)?.keep));if(m)setTimeout(()=>m.delete().catch(()=>{}),15000).unref()}catch(e){console.warn('End notice',e.code)}
 },1800);
}
async function stopMusic(p,user){
 cancelSegment(p);
 batches.delete(p.guildId);
 const id=p.guildId,last=liveTracks.get(id);if(last)last.stopping=true;
 try{const result=await stopPlayback(p,panels,closePanel,user,sessions.get(id)?.keep);
 if(result){if(liveTracks.get(id)===last)liveTracks.delete(id);syncLabel(id);void persist(id,{current:null,queue:[],position:0,paused:false})}
 return result;}finally{if(last)last.stopping=false}
}
const loaded=install(client,async (msg,command,query) => {
  try {
    const musicCommands = [...controls,'source','yt','style','voicestatus','smartpause','search','library','panel',
      "normalize", "crossfade", "gapless", "playnext", "pn", "help", "h", "play", "p", "scplay", "sc", "pause", "resume",
      "skip", "s", "stop", "volume", "vol", "filter", "clarity",
      "queue", "q", "nowplaying", "np", "join", "leave", "247", "ping"
    ];

    if (!musicCommands.includes(command)) return;

    const reply = async value => {
      const sent=await msg.reply(typeof value === "string" ? notice(value) : value);
      return expire(sent,command,typeof value==='string'?value:'',msg.removeResponse);
    };
    if (closing || !acceptEvent(msg.id)) return;
    if(command==='source')return await sourceCommand(msg,sourceStore,query);
    let sourceMode;
    if(['yt','play','p','scplay','sc','pn','playnext'].includes(command)){
      const parsed=route(command,query);query=parsed.q;sourceMode=parsed.mode;
      if(['yt','scplay','sc'].includes(command))command='play';
    }
    if(command==='style'||command==='voicestatus'){
      if(msg.author.id!==MUSIC_ADMIN_ID)return reply(denied);
      try{
        if(command==='style')return await reply(await setStyle(client.rest,msg.guildId,query));
        const room=msg.guild.members.me?.voice.channelId;
        const mode=query.trim().toLowerCase();
        if(!mode||mode==='status'){
          const saved=music.rows.get(msg.guildId)?.statusRoom;
          const active=labels.active.get(msg.guildId);
          if(!saved&&!active)return reply('Voice Status đang tắt · `B.voicestatus on` để bật.');
          const info=active?.channel===room&&active?(active.text?'Đang hiện tên bài':'Đang chờ bài'):'Chưa kích hoạt trong phòng hiện tại';
          return reply(`Voice Status · ${info}\nPhòng đã chọn: <#${saved||active.channel}>`);
        }
        if(!['on','off'].includes(mode))return reply('`B.voicestatus on` thay trạng thái phòng hiện tại bằng tên bài. `B.voicestatus off` xóa trạng thái Luna.');
        if(mode==='on'&&(!room||room!==msg.member.voice.channelId))return reply('Vào cùng phòng thoại với bot trước nhé.');
        const id=msg.guildId,on=mode==='on';
        const p=liveTracks.has(id)&&!liveTracks.get(id).ended?manager.get(id):null;
        const disabled=!on&&await music.save(id,{statusRoom:null});
        await labels.update(id,on?room:null,p,on);
        const saved=on?await music.save(id,{statusRoom:room}):disabled;
        if(!saved)return reply('⚠️ Đã đổi trạng thái nhưng chưa lưu được vào PostgreSQL. Hãy thử lại sau.');
        return reply(on?'✅ Đã lưu Voice Status cho phòng này. Bot tự bật lại khi kết nối lại.':'✅ Đã tắt và lưu lựa chọn Voice Status.');
      }catch(e){return reply(`Discord không cho cập nhật. Kiểm tra quyền hoặc tính năng được hỗ trợ. Mã: ${e.code??'không rõ'}`)}
    }
    if(command==='smartpause'){
      const id=msg.guildId,mode=query.trim().toLowerCase();
      if(!mode||mode==='status')return reply(`Tạm dừng khi phòng trống: ${music.rows.get(id)?.smartPause===false?'Tắt':'Bật'} · Chỉ áp dụng khi bật 24/7.`);
      if(msg.author.id!==MUSIC_ADMIN_ID)return reply(denied);
      if(!['on','off'].includes(mode))return reply('Dùng B.smartpause on hoặc B.smartpause off.');
      const saved=await music.save(id,{smartPause:mode==='on'});
      inspect(id,session(id));
      return reply(`Smart Pause ${mode==='on'?'bật':'tắt'} · Chỉ áp dụng với 24/7${saved?'':' · Chỉ lưu tạm'}`);
    }
    const type=command==='search'?'search':['play','p','sc','scplay','pn','playnext'].includes(command)||(command==='library'&&/^(play|all|mix|listen)\b/i.test(query.trim()))?'play':null;
    if(type&&msg.author.id!==MUSIC_ADMIN_ID){
      const seconds=waitFor(msg.guildId,msg.author.id,type);
      if(seconds)return reply(`Chờ ${seconds} giây rồi thử lại nhé.`);
    }
    let batch;
    if(command==='library'){
      const op=query.trim().toLowerCase();
      if(/^(share|revoke|open|listen|copy)\b/.test(op)&&!msg.privateLibrary)return reply('Dùng `/library` để giữ mã riêng tư.');
      if(op==='profile'){
        if(waitFor(msg.guildId,msg.author.id,'search'))return reply('Chờ 5 giây rồi thử lại.');
        try{
          const {stats}=await shelf(msg.author.id,'profile');if(!stats)throw Error();
          const songs=await historyStore.view(msg.author.id,'profile');
          const {card}=await import('./card.js');
          let avatar;
          try{const r=await fetch(msg.author.displayAvatarURL({extension:'png',size:256,forceStatic:true}),{signal:AbortSignal.timeout(4000)});if(r.ok)avatar=Buffer.from(await r.arrayBuffer())}catch{}
          const payload={files:[{name:'Luna.png',attachment:card(msg.author.displayName||msg.author.username,avatar,songs,stats)}]};
          if(msg.privateLibrary)return await msg.reply(payload);
          await msg.author.send(payload);return reply('Đã gửi thẻ qua tin riêng.');
        }catch{return reply('Chưa tạo được thẻ. Thử lại bằng `/library` sau nhé.')}
      }
      const recent=op==='recent'||(msg.fromLibraryButton&&['enable','forget','erase'].includes(op));
      const result=recent?await historyStore.view(msg.author.id,op).catch(()=>({text:'⚠️ Không truy cập được lịch sử riêng.'})):await shelf(msg.author.id,query,manager.get(msg.guildId)?.currentTrack);
      batch=result.batch;
      if(!result.url&&!batch){
        if(msg.privateLibrary)return await reply(libraryView(result));
        try{await msg.author.send({content:result.text,allowedMentions:{parse:[]}})}
        catch{return await reply('Không gửi được tin riêng. Dùng /library nhé.')}
        return await reply('💜 Đã gửi thư viện qua tin riêng.');
      }
      command='play';query=result.url??batch[0];
    }
    if(command==='panel'){
      if(msg.author.id!==MUSIC_ADMIN_ID)return await reply(denied);
      const mode=query.toLowerCase().trim();
      if(['mini','full'].includes(mode)||Object.hasOwn(themes,mode)){
        const id=msg.guildId,view={...music.rows.get(id)?.view};
        if(Object.hasOwn(themes,mode))view.theme=mode;else view.mini=mode==='mini';
        const live=panels.get(id);if(live)live.open=false;
        const saved=await music.save(id,{view});await live?.refresh?.();
        return reply(`Bảng nhạc: ${view.mini?'Mini':'Đầy đủ'} · ${view.theme||'lavender'}${saved?'':' · Chỉ lưu tạm'}`);
      }
      if(panels.has(msg.guildId)||manager.get(msg.guildId)?.currentTrack)return await reply('❌ Hãy dừng nhạc trước khi đổi bảng.');
      if(query==='on')return await reply(await board.enable(msg.guildId,msg.channel));
      if(query==='off')return await reply(await board.disable(msg.guildId));
      return await reply('`B.panel mini` / `B.panel full` · `B.panel sakura` · Bảng cố định: `B.panel on` / `B.panel off`.');
    }
    const received = Date.now();
    const delivery = received - msg.createdTimestamp;
    console.log(`[cmd ${msg.id}] ${command} delivery≈${delivery}ms`);
    if (command === "ping") {
      const sent = await reply("🏓 Đang đo độ trễ…");
      const api = Date.now() - received;
      const queue = manager.get(msg.guildId)?.upcomingTracks?.length ?? 0;
      const fields = [
        ['Nhận lệnh ≈', `${delivery} ms`], ['Gửi phản hồi', `${api} ms`], ['Gateway', client.ws.ping < 0 ? 'Chờ mẫu' : `${client.ws.ping} ms`],
        ['CPU · 1 lõi', `${cpuPercent} %`], ['RAM', `${Math.round(process.memoryUsage().rss / 1048576)} MiB`], ['Event loop p95', `${loopP95} ms`]
      ];
      const report=audioReport(sessions.get(msg.guildId));
      return await sent.edit({ embeds: [card('📡  Hiệu năng bot')
        .addFields(fields.map(([name, value]) => ({ name, value: `\`${value}\``, inline: true })))
        .addFields(report?[{name:'🎧 Âm thanh · 60 giây gần nhất',value:report}]:[])
        .setFooter({ text: `Đã chạy ${Math.floor(process.uptime()/60)} phút   •   ${queue} bài chờ   •   Mẫu CPU mỗi 10 giây` })] });
    }
    if (command === 'help' || command === 'h') {
      return await reply(guide(msg.author.id));
    }

    const voiceChannel = msg.member?.voice?.channel;

    let player = manager.get(msg.guildId);
    if(['normalize','crossfade','gapless'].includes(command)){
      if(msg.author.id!==MUSIC_ADMIN_ID)return await reply('🔒 Chỉ Music Admin.');
      const cfg=audioSettings.get(msg.guildId)??{};
      const text=configure(cfg,command,query.toLowerCase());
      audioSettings.set(msg.guildId,cfg);
      void persist(msg.guildId);
      return await reply(text);
    }
    if(command==='247'){
      const mode=query.toLowerCase();
      if(!['','status','on','off'].includes(mode)) return await reply('❌ B.247 on | off | status');
      const state=session(msg.guildId);
      if(mode!=='status'){
        if(msg.author.id!==MUSIC_ADMIN_ID) return await reply('🔒 Chỉ Music Admin có thể bật/tắt 24/7.');
        state.keep=mode ? mode==='on' : !state.keep;
        state.empty=state.idle=null;
        if(state.keep){player?.clearLeaveTimeout?.();guardVoice(player,player?.connection);}
        const saved=await persist(msg.guildId);
        if(!saved)return await reply(`⚠️ 24/7 đã ${state.keep?'bật':'tắt'} trong RAM, chưa lưu được vào PostgreSQL.`);
      }
      const record=music.rows.get(msg.guildId);
      const savedRoomId=record?.homeVoice||record?.voice;
      const currentRoom=msg.guild?.members.me?.voice.channelId;
      const location=currentRoom?`Đang ở <#${currentRoom}>`:restoring.has(msg.guildId)?'Đang tìm phòng…':'Chưa kết nối';
      return await reply(state.keep?`♾️ 24/7 bật · ${location}\n${savedRoomId?`Phòng đã ghi nhận: <#${savedRoomId}>`:'Chưa nhớ phòng · Vào voice rồi dùng /join.'}`:'🌙 24/7 tắt · Rời khi trống 3 phút hoặc hết nhạc 5 phút.');
    }

    if(restoring.has(msg.guildId)&&['join','play','p','sc','scplay','pn','playnext'].includes(command))return reply('Đang khôi phục phiên nhạc. Chờ một chút rồi thử lại nhé.');
    const botRoom=msg.guild?.members.me?.voice.channelId;
    if(command==='leave' && sessions.get(msg.guildId)?.keep && msg.author.id!==MUSIC_ADMIN_ID)
      return await reply('🔒 Chỉ Music Admin có thể cho bot rời phòng khi bật 24/7.');
    if(roomRequests.has(command)&&voiceChannel){
      const reason=roomBlock(player,botRoom,voiceChannel.id,sessions.get(msg.guildId)?.keep);
      if(reason)return reply(reason);
    }else if(botRoom && botRoom!==voiceChannel?.id && msg.author.id!==MUSIC_ADMIN_ID &&
        !['q','queue','np','nowplaying','history'].includes(command))
      return await reply('🔒 Hãy vào cùng phòng thoại với bot.');
    if (["leave", "volume", "vol", "clarity", "filter"].includes(command) &&
        player?.currentTrack && !canControl(player.currentTrack, msg.author.id)) {
      return await reply(denied);
    }

    const getOrCreatePlayer = async () => {
      if (!player) {
        player = await manager.create(msg.guildId,sessionOptions(msg.guildId));
        await preferences(player,music.rows.get(msg.guildId));
      }
      const id=msg.guildId;
      const read=()=>({caller:msg.member.voice.channelId,room:msg.guild.members.me?.voice.channelId,
        keep:sessions.get(id)?.keep,valid:!closing&&!restoring.has(id)&&manager.get(id)===player});
      const before=read().room;
      const connect=()=>followRoom(player,voiceChannel,read,conn=>watchVoice(player,conn,()=>manager.get(id)));
      await retryDisposedConnect(connect,async()=>{
        console.warn(`[Voice] stale connect bus; rebuilding guild player once guild=${id}`);
        const stale=player;
        if(manager.get(id)===stale)await manager.destroy(id);
        player=null;
        player=await manager.create(id,sessionOptions(id));
        await preferences(player,music.rows.get(id));
      });
      if(before!==voiceChannel.id){
        const state=session(id);state.empty=state.idle=null;delete state.vacant;state.failedJoin=false;
        if(state.keep&&command!=='join')void persist(id,{voice:voiceChannel.id});
        syncLabel(id,true);
      }
      player.textChannel = msg.channel;
      player.textChannelId = msg.channel.id;
      return player;
    };

    const inRoom=()=>!closing&&manager.get(msg.guildId)===player&&msg.member.voice.channelId===voiceChannel.id&&msg.guild.members.me?.voice.channelId===voiceChannel.id;
    if(command==='search'){
      if(!voiceChannel)return reply('Vào phòng thoại trước khi chọn bài nhé.');
      const q=query.trim();
      if(!q||q.length>150||/^\w+:/.test(q))return reply('Gõ `B.search Lạc trôi` để chọn bài. Với link, dùng `/play`.');
      lookup??=manager.create('100000000000000001').catch(e=>{lookup=null;throw e});
      return await reply(await findSongs(await lookup,msg,q));
    }
    /* JOIN */
    if (command === "join") {
      if (!voiceChannel) return await reply("❌ Bạn phải vào phòng voice trước.");
      try {
        return await enqueue(msg.guildId,async()=>{
        player=manager.get(msg.guildId);
        await getOrCreatePlayer();
        session(msg.guildId).failedJoin=false;
        const stored=await persist(msg.guildId,{voice:msg.guild.members.me?.voice.channelId||voiceChannel.id});
        if(!stored&&session(msg.guildId).keep)return reply('Đã vào voice nhưng chưa lưu được phòng 24/7. Thử lại B.247 on.');
        return await reply(`📌 Đã vào **${voiceChannel.name}**`);
        });
      } catch (error) {
        return await reply(error instanceof RoomError?error.message:"❌ Không thể vào voice.");
      }
    }

    /* LEAVE */
    if (command === "leave") {
      if (!player) return await reply("❌ Bot chưa ở trong phòng voice.");

      closePanel(msg.guildId);
      liveTracks.delete(msg.guildId);
      void persist(msg.guildId,{keep:false,voice:null,current:null,queue:[],paused:false,position:0});
      batches.delete(msg.guildId);
      exits.forget(msg.guildId);sessions.delete(msg.guildId);
      if(player)cancelSegment(player);
      await manager.destroy(msg.guildId);
      return await reply("👋 Bot đã rời phòng voice.");
    }

    /* PLAY / SCPLAY */
    const nextSong=["pn","playnext"].includes(command);
    if(nextSong && msg.author.id!==MUSIC_ADMIN_ID && !canControl(player?.currentTrack,msg.author.id)) return await reply(denied);
    if (nextSong || command === "play" || command === "p" || command === "scplay" || command === "sc") {
      if (!voiceChannel) return await reply("❌ Bạn phải vào phòng voice trước.");
      if (!query) return await reply("❌ Dùng: `B.play <tên bài/URL>` hoặc `B.sc <tên bài hát SoundCloud>`");

      if(!sourceMode&&!batch&&!/^(?:https?:\/\/|spotify:)/i.test(query)){
        sourceMode=await sourceChoice(msg,sourceStore);
        if(!sourceMode||closing)return;
        if(msg.member.voice.channelId!==voiceChannel.id||restoring.has(msg.guildId))return reply('Phòng đã thay đổi. Gửi lại yêu cầu nhé.');
      }
      let mix=null;
      const seed=!batch&&['play','p'].includes(command)&&mixSeed(query.trim());
      if(seed){
        const choice=await chooseMix(msg,seed);
        if(!choice||closing)return;
        if(msg.member.voice.channelId!==voiceChannel.id||restoring.has(msg.guildId))return reply('Phòng đã thay đổi hoặc bot đang khôi phục. Gửi lại link nhé.');
        if(choice==='all')mix=seed;
        query=`https://www.youtube.com/watch?v=${seed}`;
      }
      const started = Date.now();
      const mark = stage => console.log(`[play ${msg.id}] ${stage} +${Date.now()-started}ms ws=${client.ws.ping}ms`);
      mark("received");
      const status = reply("🔎 Đang tìm và tải nhạc...").then(message => {
        mark("reply");
        return message;
      }).catch(error => console.warn("Status failed:", error.message));
      const update = async ({ content }) => {
        const payload = notice(content);
        const message = await status;
        try {
          if(msg.privateLibrary)await msg.reply(payload);
          else if (message) expire(await message.edit(payload),command,content,msg.removeResponse);
          else await reply(content);
        } catch (error) {
          console.warn("Update failed:", error.message);
        }
      };
      if(batch){
        const id=msg.guildId, token={}, state=session(id), deadline=Date.now()+600000;
        if(batches.has(id))return update({content:'Đang thêm một danh sách khác. Vui lòng đợi.'});
        batches.set(id,token);state.busy++;
        let added=0;
        try{
          for(const url of batch){
            if(batches.get(id)!==token||closing||Date.now()>deadline)break;
            const proceed=await enqueue(id,async()=>{
              const room=msg.guild.members.me?.voice.channelId;
              if(batches.get(id)!==token||closing||msg.member.voice.channelId!==voiceChannel.id||(added>0&&room!==voiceChannel.id))return false;
              player=manager.get(id);
              const active=await getOrCreatePlayer();
              if(active.upcomingTracks.length>=100)return false;
              try{
                const result=await request(active,url,msg.author.id,true,false,()=>batches.get(id)===token&&inRoom());
                if(result.track)added++;
              }catch(e){console.warn('[Library] skipped',e.name)}
              return true;
            });
            if(!proceed)break;
          }
          return await update({content:`🎶 Đã thêm ${added}/${batch.length} bài. Tối đa 50 bài mỗi lần; bỏ qua bài trùng hoặc không tải được.`});
        }catch(e){return await update({content:e instanceof RoomError?e.message:`Không thể tiếp tục. Đã thêm ${added} bài.`})}
        finally{state.busy--;if(batches.get(id)===token)batches.delete(id)}
      }
      const resolved = resolveUrl(query.trim()).then(value => {
        mark("query-ready");
        return value;
      }).catch(() => query.trim());
      const state=session(msg.guildId);
      state.busy++;
      try { return await enqueue(msg.guildId, async () => {
        player = manager.get(msg.guildId);
        let activePlayer;
        try {
          activePlayer = await getOrCreatePlayer();
          mark("connected");
        } catch (error) {
          console.warn("Voice failed:", error.message);
          return await update({ content: error instanceof RoomError?error.message:"❌ Không kết nối được voice." });
        }

        try {
          const searchQuery=await resolved;
          const scOnly=sourceMode==='youtube'?'youtube':sourceMode==='soundcloud';
          if(nextSong && msg.author.id!==MUSIC_ADMIN_ID && (!canControl(activePlayer.currentTrack,msg.author.id) || msg.member.voice.channelId!==msg.guild.members.me?.voice.channelId))return await update({content:denied});
          const result = await request(activePlayer, searchQuery, msg.author.id,nextSong,scOnly,inRoom,mix);
          if(result.full)return update({content:"Hàng đợi đã đủ 100 bài."});
          if(result.cancelled)return update({content:"Phòng thoại đã thay đổi. Hãy gọi lại lệnh."});
          if(result.playlistRejected)return await update({content:'❌ B.pn chỉ nhận một bài.'});
          if(nextSong && result.track && await prioritize(activePlayer,result.track))return await update({content:`⏭️ Tiếp theo: **${result.track.title}**`});
          if (result.duplicate) return await update({ content: "🎧 Bài đã có trong hàng đợi hoặc đang phát." });
          mark("play-returned");

          if (result?.type === "PLAYLIST" || Array.isArray(result?.tracks)) {
            const count = result?.tracks?.length || 0;
            await update({ content: mix?`🎶 Đã thêm **${count} bài** từ YouTube Mix. Bỏ qua bài trùng, tối đa 100 bài chờ.`:`🎶 Đã thêm playlist **${count} bài** vào hàng đợi.` });
          } else {
            const addedTrack = result.track;
            const trackName = addedTrack?.title;

            if (!trackName) {
              await update({ content: "❌ Không tìm thấy thông tin bài hát từ đường link này." });
            } else {
              await update({ content: `🎶 Đã nhận **${trackName}** vào hàng đợi. Nếu nguồn không phát được, bot sẽ báo lỗi riêng.` });
            }
          }

          return;
        } catch (error) {
          if(sourceMode==='youtube')return update({content:'⚠️ YouTube đôi khi giới hạn luồng phát từ máy chủ bot. Vì vậy video có thể mở trên điện thoại nhưng bot vẫn không phát được. Bot chưa phát bài và sẽ không tự đổi sang remix/bản khác; thử lại sau nhé.'});
          if(sourceMode==='soundcloud')return update({content:'❌ Không tải được bài từ SoundCloud. Thử tên khác hoặc dùng /search.'});
          if(mix)return update({content:'❌ Không tải được Mix có đúng bài mở đầu. Gửi lại link và chọn Phát một bài nhé.'});
          if(isTikTokUrl(query)){
            const reason=String(error?.message??error);
            console.warn(`[TikTok] Resolve failed: ${reason.slice(0,180)}`);
            if(/cross_border_violation/i.test(reason))return update({content:'❌ TikTok đang giới hạn bài này theo khu vực của máy chủ bot. Bot không thể lấy âm thanh từ link này ở vùng hiện tại; hãy dùng bài công khai không bị giới hạn khu vực.'});
            return update({content:'❌ Bot chưa lấy được dữ liệu âm thanh TikTok từ link này. Kiểm tra bài còn công khai, rồi thử lại; bot không tự đổi sang bài khác.'});
          }
          if(youtubeId(query)&&!['sc','scplay'].includes(command))return update({content:'⚠️ YouTube đôi khi giới hạn luồng phát từ máy chủ bot. Vì vậy video có thể mở trên điện thoại nhưng bot vẫn không phát được. Bot chưa phát bài và sẽ không tự đổi sang remix/bản khác; thử lại sau nhé.'});
          console.error('PLAY ERROR',error?.code,String(error?.message??error).slice(0,180));
          return update({ content: "❌ Không tải được nguồn nhạc. Thử `/soundcloud` kèm tên bài thay vì link YouTube." });
        }
      }); } finally { state.busy--; }
    }

    if (!player) return await reply("❌ Hiện tại bot chưa hoạt động trong Server này.");

    if(controls.includes(command)) {
      try {
        const result=await enqueue(msg.guildId,()=>{
          const room=msg.guild.members.me?.voice.channelId;
          if(command==='clear'&&msg.author.id===MUSIC_ADMIN_ID)batches.delete(msg.guildId);
          return control(manager.get(msg.guildId),command,query,msg.author.id,Boolean(room && room===msg.member?.voice.channelId));
        });
        return await reply(result);
      } catch(error){
        console.warn('Control failed:',error.message);
        return await reply('❌ Không thể thực hiện lệnh lúc này.');
      }
    }
    // Helper kiểm tra quyền sở hữu bài hát cho các lệnh văn bản
    const checkRequesterPermission = () => {
      const currentTrack = player.currentTrack;
      if (!currentTrack) return { allowed: false, reason: "❌ Không có bài hát nào đang phát." };
      if (!canControl(currentTrack, msg.author.id)) {
        return { allowed: false, reason: denied };
      }
      return { allowed: true };
    };

    /* PAUSE */
    if (command === "pause") {
      if (!player.isPlaying) return await reply("❌ Nhạc không đang phát.");
      const check = checkRequesterPermission();
      if (!check.allowed) return await reply(check.reason);

      await player.pause();
      return await reply("⏸️ Đã tạm dừng.");
    }

    /* RESUME */
    if (command === "resume") {
      if (!player.isPaused) return await reply("❌ Nhạc đang phát rồi.");
      const check = checkRequesterPermission();
      if (!check.allowed) return await reply(check.reason);

      if(msg.guild.members.me?.voice.serverMute)return await reply('🔇 Hãy mở mic bot trên server trước.');
      await player.resume();
      return await reply("▶️ Đã phát tiếp.");
    }

    /* SKIP */
    if (command === "skip" || command === "s") {
      if (!voiceChannel && msg.author.id !== MUSIC_ADMIN_ID) return await reply("❌ Bạn phải vào phòng voice để sử dụng lệnh này.");
      const check = checkRequesterPermission();
      if (!check.allowed) return await reply(check.reason);

      await player.skip();
      return await reply(`⏭️ **${msg.author.displayName}** đã bỏ qua bài hát!`);
    }

    /* STOP */
    if (command === "stop") {
      const check = checkRequesterPermission();
      if (!check.allowed) return await reply(check.reason);

      const stopped=await stopMusic(player,msg.author.id);
      if(!stopped)return await reply("❌ Không thể dừng nhạc.");
      if(stopped==='summary'){if(msg.removeResponse)await msg.removeResponse().catch(()=>{});return;}
      return await reply("⏹️ Đã dừng nhạc.");
    }

    /* VOLUME */
    if (command === "volume" || command === "vol") {
      const vol = Number.parseInt(query, 10);
      if (Number.isNaN(vol) || vol < 0 || vol > 200) return await reply("❌ Volume từ 0 đến 200.");
      player.setVolume(vol);
      return await reply(`🔊 Volume: **${vol}%**`);
    }

    /* CLARITY / FILTER */
    if (command === "clarity" || command === "filter") {
      if (!player.currentTrack && !player.isPlaying) {
        return await reply("❌ Không có bài hát nào đang phát để áp dụng bộ lọc.");
      }

      return await reply(await filter(player,command==='clarity'?'clarity':query.toLowerCase()));
    }

    /* QUEUE */
    if (command === "queue" || command === "q") {
      const tracks = player.upcomingTracks?.slice(0, 10) || [];
      const list = tracks.map((t, i) => `\`${String(i+1).padStart(2,'0')}\`  ${String(t.title || 'Không rõ').slice(0, 100)}  ·  ${formatDuration(t.duration)}`);
      const queue = card(`🎶  Hàng đợi  ·  ${player.upcomingTracks?.length || 0} bài`)
        .setDescription(list.join('\n') || 'Chưa có bài tiếp theo. Thêm nhạc với `B.p <tên bài>`.')
        .setFooter({ text: 'Tối đa 10 bài tiếp theo   •   B.np để xem bài hiện tại' });
      return await reply({ embeds: [queue] });
    }

    /* NOW PLAYING */
    if (command === "nowplaying" || command === "np") {
      const track = player.currentTrack;
      if (!track) return await reply("❌ Không có bài nào đang phát.");
      return await reply({ embeds: [render(player,track).embeds[0]] });
    }

  } catch (error) {
    console.error("🔥 ERROR:", error);
  } finally {
    if(!closing && ['seek','replay','pause','resume'].includes(command))void panels.get(msg.guildId)?.refresh?.();
    if(!closing && /^(?:b\.)?(?:volume|vol|filter|clarity|loop|autoplay|pause|resume|remove|clear|shuffle|play|p|sc|scplay|playnext|pn)$/.test(command) && manager.get(msg.guildId))void persist(msg.guildId);
  }
},settingsPool);

/* =========================================================
   LOGIN & WEB SERVER FOR RENDER
========================================================= */

await Promise.all([loaded,musicReady]);
client.login(TOKEN);

const port = process.env.PORT || 3000;

const server=http.createServer((req,res)=>{
  const ready=client.isReady() && !closing;
  res.writeHead(health(req.url.split('?')[0],ready,closing),{'Content-Type':'application/json'});
  res.end(JSON.stringify({ready}));
}).listen(port);
async function shutdown(){
  if(closing)return;
  closing=true;
  setTimeout(()=>process.exit(1),10000).unref();
  for(const id of panels.keys())closePanel(id);
  clearInterval(monitor);
  clearInterval(checkpoint);
  clearInterval(audioMonitor);
  loop.disable();
  server.close();
  // Save the exact live track/position before Render retires this process. A playing track
  // can be resumed once after deploy even when persistent 24/7 retention is disabled.
  const snapshots=[];
  for(const [id,state] of sessions){
    const p=manager.get(id);if(!p)continue;
    const active=Boolean(p.currentTrack?.requestedBy&&!p.isPaused);
    snapshots.push(persist(id,{resumeOnDeploy:active}));
  }
  if(snapshots.length){
    const timeout=new Promise(resolve=>{const t=setTimeout(()=>resolve(false),7500);t.unref?.()});
    const saved=await Promise.race([Promise.all(snapshots).then(()=>true),timeout]);
    console.log(`[Shutdown] playback snapshot ${saved?'saved':'timed out'}`);
  }
  // Render can overlap two processes. The retiring one must not kick its replacement.
  for(const [id,state] of sessions)if(state.keep){
    try{handoff(manager.get(id))}catch(e){console.warn('[Voice] handoff',errorTag(e))}
  }
  try { await manager.destroy(); } finally { await client.destroy(); await settingsPool?.end(); }
}
for(const signal of ['SIGTERM','SIGINT']) process.once(signal,shutdown);
