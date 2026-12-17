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

const MUSIC_ADMIN_ID = "1243061570247069696";
const canControl = (track, id) => Boolean(track && id && (id === MUSIC_ADMIN_ID || track.requestedBy === id));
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

const manager = new PlayerManager({
  plugins: [
    new YouTubePlugin(),
    new SpotifyPlugin(),
    new SoundCloudPlugin(),
    new TTSPlugin(),
    new InfinityPlugin(),
  ],
  autoCleanup: false,
  leaveOnEmpty: false,
  leaveOnEnd: false,
  extractorTimeout: 60000,
});

/* =========================================================
   HELPER: RESOLVE SHORT LINK SOUNDCLOUD & FORMAT TIME
========================================================= */

const resolveUrl = (url) => {
  return new Promise((resolve) => {
    if (!/^https:\/\/on\.soundcloud\.com\//i.test(url)) return resolve(url);

    const clientReq = https.get(url, (res) => {
      res.resume();
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(res.headers.location.split("?")[0]);
      }
      resolve(url);
    });

    clientReq.on("error", () => resolve(url));
    clientReq.setTimeout(5000, () => {
      clientReq.destroy();
      resolve(url);
    });
  });
};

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
  console.log("========================================");
  console.log("🤖 BOT MUSIC ĐÃ ONLINE SẴN SÀNG");
  console.log(`👤 ${readyClient.user.tag}`);
  console.log("🎵 Nguồn hỗ trợ: YouTube, Spotify, SoundCloud, Infinity");
  console.log("========================================");
});

/* =========================================================
   EQUALIZER / FILTER
========================================================= */

const applyClarity = async (player) => {
  if (!player) return false;

  try {
    if (player.filter && typeof player.filter.applyFilter === "function") {
      await player.filter.applyFilter("trebleboost");
    }
    return true;
  } catch (error) {
    console.warn("⚠️ Bỏ qua lỗi áp dụng EQ:", error?.message || error);
    return true;
  }
};

/* =========================================================
   EVENTS
========================================================= */

const card = title => new EmbedBuilder().setColor(0x9985ff).setTitle(title);
function notice(text) {
  const color = /^(❌|🔒)/u.test(text) ? 0xff7187 : /^(🔎|🏓)/u.test(text) ? 0x9985ff : 0x42d9b0;
  return { embeds: [new EmbedBuilder().setColor(color).setDescription(text.slice(0, 3900))], allowedMentions: { parse: [], repliedUser: false } };
}
function song(track, user, paused = false) {
  const embed = card(String(track?.title || 'Chưa rõ tên bài').slice(0, 250))
    .setAuthor({ name: paused ? '⏸  TẠM DỪNG' : '♫  ĐANG PHÁT' })
    .addFields({ name: 'Thời lượng', value: formatDuration(track?.duration), inline: true },
      { name: 'Yêu cầu bởi', value: String(user || 'Ẩn danh').slice(0, 128), inline: true })
    .setFooter({ text: 'B.q  ·  Hàng đợi     /     B.help  ·  Lệnh nhạc' });
  for (const [link, method] of [[track?.url, 'setURL'], [track?.thumbnail, 'setThumbnail']]) {
    try {
      const url = new URL(link);
      if (['https:', 'http:'].includes(url.protocol) && url.href.length <= 2048) embed[method](url.href);
    } catch { /* Nguồn nhạc có thể thiếu liên kết hoặc ảnh. */ }
  }
  return embed;
}

manager.on("trackStart", async (player, track) => {
  console.log(`[${player.guildId}] ▶️ Đang phát: ${track?.title || "Unknown"}`);
  await applyClarity(player);

  // Xóa bảng Now Playing cũ nếu có
  if (player.nowPlayingMessage) {
    try {
      await player.nowPlayingMessage.delete();
    } catch (e) {}
    player.nowPlayingMessage = null;
  }

  // Tải thông tin người yêu cầu bài hát
  const requesterName = client.users.cache.get(track?.requestedBy)?.username ?? track?.requestedBy ?? "Unknown";

  const textChannel = player.textChannel || client.channels.cache.get(player.textChannelId);
  if (!textChannel) return;

  const embed = song(track, requesterName);
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("btn_pause_resume")
      .setLabel("Tạm dừng / Phát tiếp")
      .setEmoji("⏯️")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("btn_skip")
      .setLabel("Bỏ qua")
      .setEmoji("⏭️")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("btn_stop")
      .setLabel("Kết thúc")
      .setEmoji("⏹️")
      .setStyle(ButtonStyle.Danger)
  );

  try {
    const response = await textChannel.send({
      embeds: [embed],
      components: [row],
    });

    player.nowPlayingMessage = response;

    const collector = response.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: track?.duration || 3600000,
    });

    collector.on("collect", async (interaction) => {
      try {
        const p = manager.get(player.guildId);
        if (!p) {
          return await interaction.reply({ content: "❌ Không tìm thấy trình phát nhạc.", ephemeral: true });
        }

        if (p.nowPlayingMessage?.id !== response.id || !p.currentTrack) {
          return await interaction.reply({ content: "Bảng điều khiển đã hết hiệu lực.", ephemeral: true });
        }
        if (!canControl(p.currentTrack, interaction.user.id)) {
          return await interaction.reply({
            content: denied,
            ephemeral: true
          });
        }

        if (interaction.customId === "btn_pause_resume") {
          if (p.isPaused) {
            await p.resume();
            await interaction.reply({ content: "▶️ Đã tiếp tục phát nhạc.", ephemeral: true });
          } else {
            await p.pause();
            await interaction.reply({ content: "⏸️ Đã tạm dừng phát nhạc.", ephemeral: true });
          }
        } else if (interaction.customId === "btn_skip") {
          await interaction.deferUpdate();
          await p.skip();
        } else if (interaction.customId === "btn_stop") {
          await p.stop();
          await interaction.reply({ content: "⏹️ Đã dừng phát nhạc và xóa hàng đợi.", ephemeral: true });
        }
      } catch (error) {
        console.error("Button interaction failed:", error);
      }
    });
  } catch (err) {
    console.error("❌ Error sending Now Playing embed:", err);
  }
});

manager.on("trackEnd", (player, track) => {
  console.log(`[${player.guildId}] ⏹️ Kết thúc: ${track?.title || "Unknown"}`);
});

manager.on("queueEnd", async (player) => {
  console.log(`[${player.guildId}] 📭 Hàng đợi đã hết.`);
  if (player.nowPlayingMessage) {
    try {
      await player.nowPlayingMessage.delete();
    } catch (e) {}
    player.nowPlayingMessage = null;
  }
});

manager.on("playerError", (player, error, track) => {
  console.error("========================================");
  console.error(`❌ PLAYER ERROR [${player?.guildId || "unknown"}]`);
  console.error("Track:", track?.title || "Không xác định");
  console.error(error);
  console.error("========================================");
});

/* =========================================================
   MESSAGE COMMAND
========================================================= */

client.on(Events.MessageCreate, async (msg) => {
  try {
    if (!msg.guildId || msg.author.bot) return;

    // Kiểm tra tiền tố lệnh B. hoặc b.
    const prefix = "B.";
    if (!msg.content.toLowerCase().startsWith(prefix.toLowerCase())) return;

    const parts = msg.content.slice(prefix.length).trim().split(/\s+/);
    const command = parts.shift()?.toLowerCase();
    const query = parts.join(" ").trim();

    const musicCommands = [
      "help", "h", "play", "p", "scplay", "sc", "pause", "resume", 
      "skip", "s", "stop", "volume", "vol", "filter", "clarity", 
      "queue", "q", "nowplaying", "np", "join", "leave", "ping"
    ];

    if (!musicCommands.includes(command)) return;

    const reply = value => msg.reply(typeof value === "string" ? notice(value) : value);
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
      return await sent.edit({ embeds: [card('📡  Hiệu năng bot')
        .addFields(fields.map(([name, value]) => ({ name, value: `\`${value}\``, inline: true })))
        .setFooter({ text: `Đã chạy ${Math.floor(process.uptime()/60)} phút   •   ${queue} bài chờ   •   Mẫu CPU mỗi 10 giây` })] });
    }
    if (command === 'help' || command === 'h') {
      const helpEmbed = card('🎧  Trình phát nhạc')
        .setDescription('Thử `B.p Nơi này có anh` hoặc dán link sau `B.p`.')
        .addFields(
          { name: '01   /   Chọn nhạc', value: '`B.p` Tìm hoặc phát từ link  ·  `B.sc` Tìm trên SoundCloud\n`B.np` Bài hiện tại  ·  `B.q` Hàng đợi' },
          { name: '02   /   Điều khiển', value: '`B.pause` Tạm dừng  ·  `B.resume` Phát tiếp\n`B.skip` Bỏ qua  ·  `B.stop` Dừng phát' },
          { name: '03   /   Âm thanh', value: '`B.vol 80` Âm lượng (0–200)  ·  `B.clarity` Làm rõ âm' },
          { name: '04   /   Phòng thoại', value: '`B.join` Vào phòng  ·  `B.leave` Rời phòng  ·  `B.ping` Độ trễ' })
        .setFooter({ text: 'YouTube   •   Spotify   •   SoundCloud   •   Infinity' });
      return await reply({ embeds: [helpEmbed] });
    }

    const voiceChannel = msg.member?.voice?.channel;

    let player = manager.get(msg.guildId);

    if (["leave", "volume", "vol", "clarity", "filter"].includes(command) &&
        player?.currentTrack && !canControl(player.currentTrack, msg.author.id)) {
      return await reply(denied);
    }

    const getOrCreatePlayer = async () => {
      if (!player) {
        player = await manager.create(msg.guildId, {
          volume: 100,
          loudnessNormalization: { enabled: false },
          antiStuck: {
            enabled: true,
            maxRetries: 3,
            retryDelayMs: 1000,
            reusePreloadFirst: true,
            reduceQualityOnRetry: true,
          },
          leaveOnEmpty: false,
          leaveOnEnd: false,
          extractorTimeout: 60000,
          lowPerformance: false,
          preload: {
            enabled: true,
            autoDisableInLowPerformance: true,
          },
        });
      }
      player.textChannel = msg.channel;
      player.textChannelId = msg.channel.id;
      return player;
    };

    /* JOIN */
    if (command === "join") {
      if (!voiceChannel) return await reply("❌ Bạn phải vào phòng voice trước.");
      try {
        const activePlayer = await getOrCreatePlayer();
        if (!activePlayer.connection) {
          await activePlayer.connect(voiceChannel, { selfDeaf: true });
        }
        return await reply(`📌 Đã vào **${voiceChannel.name}**`);
      } catch (error) {
        return await reply("❌ Không thể vào voice.");
      }
    }

    /* LEAVE */
    if (command === "leave") {
      if (!player) return await reply("❌ Bot chưa ở trong phòng voice.");

      player.destroy();
      return await reply("👋 Bot đã rời phòng voice.");
    }

    /* PLAY / SCPLAY */
    if (command === "play" || command === "p" || command === "scplay" || command === "sc") {
      if (!voiceChannel) return await reply("❌ Bạn phải vào phòng voice trước.");
      if (!query) return await reply("❌ Dùng: `B.play <tên bài/URL>` hoặc `B.sc <tên bài hát SoundCloud>`");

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
          if (message) await message.edit(payload);
          else await reply(payload);
        } catch (error) {
          console.warn("Update failed:", error.message);
        }
      };
      const resolved = resolveUrl(query.trim()).then(value => {
        mark("query-ready");
        return value;
      }).catch(() => query.trim());
      let activePlayer;
      try {
        activePlayer = await getOrCreatePlayer();
        if (!activePlayer.connection) {
          await activePlayer.connect(voiceChannel, { selfDeaf: true });
        }
        mark("connected");
      } catch (error) {
        console.warn("Voice failed:", error.message);
        return await update({ content: "❌ Không kết nối được voice." });
      }

      try {
        let searchQuery = await resolved;
        const isUrl = searchQuery.startsWith("http://") || searchQuery.startsWith("https://");

        if ((command === "scplay" || command === "sc") && !isUrl && !searchQuery.startsWith("scsearch:")) {
          searchQuery = `scsearch:${searchQuery}`;
        }

        const result = await activePlayer.play(searchQuery, msg.author.id);
        mark("play-returned");

        if (result?.type === "PLAYLIST" || Array.isArray(result?.tracks)) {
          const count = result?.tracks?.length || 0;
          await update({ content: `🎶 Đã thêm playlist **${count} bài** vào hàng đợi.` });
        } else {
          // Lấy chính xác bài hát vừa được thêm vào cuối hàng đợi (hoặc bài đang phát nếu là bài đầu tiên)
          const upcoming = activePlayer.upcomingTracks || [];
          const addedTrack = upcoming.length > 0 ? upcoming[upcoming.length - 1] : (result?.track || activePlayer.currentTrack);
          const trackName = addedTrack?.title;

          if (!trackName) {
            await update({ content: "❌ Không tìm thấy thông tin bài hát từ đường link này." });
          } else {
            await update({ content: `🎶 Đã thêm **${trackName}** vào hàng đợi.` });
          }
        }

        return;
      } catch (error) {
        console.error("❌ PLAY ERROR:", error);
        return update({ content: "❌ Không thể tải/phát bài hát này." });
      }
    }

    if (!player) return await reply("❌ Hiện tại bot chưa hoạt động trong Server này.");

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

      await player.stop();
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
      await applyClarity(player);
      return await reply("✨ Đã bật **Clarity EQ** – dải âm thanh đã được tối ưu!");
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
      return await reply({ embeds: [song(track, client.users.cache.get(track.requestedBy)?.username || track.requestedBy, player.isPaused)] });
    }

  } catch (error) {
    console.error("🔥 ERROR:", error);
  }
});

/* =========================================================
   LOGIN & WEB SERVER FOR RENDER
========================================================= */

client.login(TOKEN);

const port = process.env.PORT || 3000;

http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Bot Discord Online 24/7!");
}).listen(port, () => {
  console.log(`🌐 Web server running on port ${port}`);
});
