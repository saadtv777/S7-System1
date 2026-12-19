require("dotenv").config();
console.log("S7 SYSTEM STARTING...");
const {
    Client,
    GatewayIntentBits,
    ActivityType,
    EmbedBuilder
} = require("discord.js");
const {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus,
    VoiceConnectionStatus,
    StreamType,
    entersState
} = require("@discordjs/voice");
const ffmpeg = require("ffmpeg-static");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
// ===============================
// S7 SYSTEM CLIENT
// ===============================
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ]
});
// ===============================
// MUSIC SYSTEM
// ===============================
let connection = null;
let player = null;
let ffmpegProcess = null;
let loop = false;
let isPlaying = false;
let currentPosition = 0;
let musicStartedAt = 0;
const audioPath = path.join(__dirname, "audio.m4a");
function stopFFmpeg() {
    if (ffmpegProcess) {
        ffmpegProcess.kill();
        ffmpegProcess = null;
    }
}
function getCurrentPosition() {
    if (!isPlaying) return currentPosition;
    return currentPosition +
        (Date.now() - musicStartedAt) / 1000;
}
function playMusic(startAt = 0) {
    if (!player || !fs.existsSync(audioPath) || !ffmpeg) {
        console.error("Audio file or FFmpeg missing");
        return;
    }
    stopFFmpeg();
    currentPosition = Math.max(0, startAt);
    musicStartedAt = Date.now();
    ffmpegProcess = spawn(ffmpeg, [
        "-hide_banner",
        "-loglevel", "error",
        "-re",
        "-ss", String(currentPosition),
        "-i", audioPath,
        "-f", "s16le",
        "-ar", "48000",
        "-ac", "2",
        "pipe:1"
    ]);
    ffmpegProcess.on("error", error => {
        console.error("FFmpeg error:", error);
    });
    const resource = createAudioResource(
        ffmpegProcess.stdout,
        { inputType: StreamType.Raw }
    );
    player.play(resource);
    isPlaying = true;
}
// ===============================
// SEASON 5 COUNTDOWN SYSTEM
// ===============================
const SEASON_CHANNEL_ID = "1581253376379850763";
const SEASON_FILE = path.join(__dirname, "season.json");
const SEASON_DURATION = 4 * 24 * 60 * 60 * 1000;
let seasonData = {
    season: 5,
    endTime: null,
    messageId: null,
    channelId: SEASON_CHANNEL_ID
};
if (fs.existsSync(SEASON_FILE)) {
    try {
        const saved = JSON.parse(
            fs.readFileSync(SEASON_FILE, "utf8")
        );
        if (saved.season === 5) {
            seasonData = {
                ...seasonData,
                ...saved
            };
        }
    } catch (error) {
        console.error("Season data error:", error);
    }
}
function saveSeason() {
    fs.writeFileSync(
        SEASON_FILE,
        JSON.stringify(seasonData, null, 2)
    );
}
function createSeasonEmbed() {
    const remaining = Math.max(
        0,
        seasonData.endTime - Date.now()
    );
    const days = Math.floor(remaining / 86400000);
    const hours = Math.floor(
        (remaining % 86400000) / 3600000
    );
    const minutes = Math.floor(
        (remaining % 3600000) / 60000
    );
    const seconds = Math.floor(
        (remaining % 60000) / 1000
    );
    const finished = remaining <= 0;
    return new EmbedBuilder()
        .setColor(finished ? "#FF0000" : "#8B1AFF")
        .setTitle("🦸 SEASON 5")
        .setDescription(
            finished
                ? "🏁 **انتهى الموسم الخامس!**\n\n" +
                  "✨ شكراً لجميع المشاركين!"
                :
                  "⏳ **العد التنازلي:**\n\n" +
                  `\`\`\`${days} يوم | ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}\`\`\`\n\n` +
                  "🏁 عند الصفر: انتهى الموسم الخامس!\n\n" +
                  "✨ S7 | saadxdq754"
        )
        .setFooter({
            text: "S7 SYSTEM • SEASON 5"
        });
}
async function updateSeason() {
    try {
        if (!seasonData.endTime || !seasonData.messageId) {
            return;
        }
        const channel = await client.channels.fetch(
            seasonData.channelId
        );
        if (!channel || !channel.isTextBased()) return;
        const msg = await channel.messages.fetch(
            seasonData.messageId
        );
        await msg.edit({
            embeds: [createSeasonEmbed()]
        });
    } catch (error) {
        console.error("Season update error:", error.message);
    }
}
async function startSeason(message) {
    if (!message.member.permissions.has("Administrator")) {
        return message.reply("❌ هذا الأمر للإدارة فقط.");
    }
    if (
        seasonData.endTime &&
        seasonData.endTime > Date.now()
    ) {
        return message.reply("⚠️ الموسم بدأ بالفعل!");
    }
    try {
        const channel = await client.channels.fetch(
            SEASON_CHANNEL_ID
        );
        if (!channel || !channel.isTextBased()) {
            return message.reply("❌ روم العداد غير موجود.");
        }
        seasonData.endTime = Date.now() + SEASON_DURATION;
        seasonData.channelId = SEASON_CHANNEL_ID;
        const sentMessage = await channel.send({
            embeds: [createSeasonEmbed()]
        });
        seasonData.messageId = sentMessage.id;
        saveSeason();
        return message.reply(
            "🦸 تم تشغيل الموسم الخامس!\n" +
            "⏳ مدة الموسم: 4 أيام."
        );
    } catch (error) {
        console.error("Season start error:", error);
        return message.reply(
            "❌ حدث خطأ أثناء تشغيل العداد."
        );
    }
}
// ===============================
// BOT READY
// ===============================
client.once("ready", async () => {
    console.log(`S7 SYSTEM ONLINE: ${client.user.tag}`);
    client.user.setActivity("SEASON 5", {
        type: ActivityType.Playing
    });
    await updateSeason();
    setInterval(updateSeason, 15000);
});
// ===============================
// COMMANDS
// ===============================
client.on("messageCreate", async message => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith("!")) return;
    const args = message.content
        .slice(1)
        .trim()
        .split(/\s+/);
    const command = args.shift().toLowerCase();
    // ===============================
    // SAY COMMAND
    // ===============================
    if (command === "say") {
        if (!message.member.permissions.has("Administrator")) {
            return message.reply("❌ هذا الأمر للإدارة فقط.");
        }
        const match = message.content.match(
            /^!say\s+<#(\d+)>\s+([\s\S]+)$/i
        );
        if (!match) {
            return message.reply(
                "❌ الاستخدام الصحيح:\n`!say #الروم الرسالة`"
            );
        }
        const channelId = match[1];
        const text = match[2].trim();
        const targetChannel = message.guild.channels.cache.get(channelId);
        if (!targetChannel || !targetChannel.isTextBased()) {
            return message.reply("❌ الروم المحدد غير صالح.");
        }
        try {
            await targetChannel.send({
                content: text,
                allowedMentions: {
                    parse: []
                }
            });
            await message.delete().catch(() => {});
        } catch (error) {
            console.error("SAY ERROR:", error);
            return message.reply("❌ تعذر إرسال الرسالة.");
        }
        return;
    }
    // ===============================
    // HELP COMMAND
    // ===============================
    if (command === "الاوامر") {
        return message.reply(
            "🎵 **S7 SYSTEM**\n\n" +
            "`!تشغيل` تشغيل الموسيقى أو رفع أغنية جديدة\n" +
            "`!تكرار` تشغيل التكرار\n" +
            "`!الغاء_التكرار` إلغاء التكرار\n" +
            "`!رجوع` الرجوع 5 ثوانٍ ⏪\n" +
            "`!تقديم` التقديم 5 ثوانٍ ⏩\n" +
            "`!ايقاف` إيقاف الموسيقى\n" +
            "`!مغادرة` مغادرة الروم\n" +
            "`!say #الروم الرسالة` إرسال رسالة في روم محدد\n\n" +
            "🦸 **SEASON 5**\n" +
            "`!بدءالسيزون` تشغيل عداد الموسم"
        );
    }
    // ===============================
    // START SEASON
    // ===============================
    if (command === "بدءالسيزون") {
        return startSeason(message);
    }
    // ===============================
    // PLAY MUSIC + M4A UPLOAD
    // ===============================
    if (command === "تشغيل") {
        const voiceChannel = message.member.voice.channel;
        if (!voiceChannel) {
            return message.reply("❌ ادخل روم صوتي أولاً.");
        }
        const attachment = message.attachments.first();
        try {
            if (attachment) {
                if (!message.member.permissions.has("Administrator")) {
                    return message.reply("❌ رفع الأغاني للإدارة فقط.");
                }
                if (!attachment.name.toLowerCase().endsWith(".m4a")) {
                    return message.reply("❌ يجب أن يكون الملف بصيغة M4A.");
                }
                if (attachment.size > 25 * 1024 * 1024) {
                    return message.reply("❌ حجم الملف أكبر من 25MB.");
                }
                const response = await fetch(attachment.url);
                if (!response.ok) {
                    return message.reply("❌ تعذر تحميل الملف.");
                }
                const buffer = Buffer.from(
                    await response.arrayBuffer()
                );
                const tempPath = audioPath + ".tmp";
                fs.writeFileSync(tempPath, buffer);
                fs.renameSync(tempPath, audioPath);
            }
            if (!fs.existsSync(audioPath)) {
                return message.reply(
                    "❌ لا توجد أغنية محفوظة. أرفق ملف M4A مع الأمر."
                );
            }
            loop = false;
            isPlaying = false;
            currentPosition = 0;
            stopFFmpeg();
            if (player) {
                player.stop();
                player = null;
            }
            if (connection) {
                connection.destroy();
                connection = null;
            }
            connection = joinVoiceChannel({
                channelId: voiceChannel.id,
                guildId: message.guild.id,
                adapterCreator: message.guild.voiceAdapterCreator,
                selfDeaf: true
            });
            await entersState(
                connection,
                VoiceConnectionStatus.Ready,
                30000
            );
            player = createAudioPlayer();
            connection.subscribe(player);
            player.on(AudioPlayerStatus.Idle, () => {
                isPlaying = false;
                stopFFmpeg();
                if (loop && connection && player) {
                    setTimeout(() => {
                        if (loop && connection && player) {
                            playMusic(0);
                        }
                    }, 500);
                }
            });
            player.on("error", error => {
                console.error("Player error:", error);
                isPlaying = false;
                stopFFmpeg();
            });
            playMusic(0);
            return message.reply(
                attachment
                    ? "🎵 تم حفظ الأغنية الجديدة وتشغيلها!"
                    : "🎵 بدأ تشغيل آخر أغنية محفوظة!"
            );
        } catch (error) {
            console.error("Music error:", error);
            return message.reply(
                "❌ حدث خطأ أثناء تحميل الأغنية أو تشغيلها."
            );
        }
    }
    // ===============================
    // LOOP ON
    // ===============================
    if (command === "تكرار") {
        if (!player || !isPlaying) {
            return message.reply("❌ شغّل الموسيقى أولاً.");
        }
        if (loop) {
            return message.reply("🔁 التكرار مفعّل بالفعل.");
        }
        loop = true;
        return message.reply("🔁 تم تفعيل التكرار المستمر.");
    }
    // ===============================
    // LOOP OFF
    // ===============================
    if (command === "الغاء_التكرار") {
        if (!loop) {
            return message.reply("➡️ التكرار غير مفعّل أصلاً.");
        }
        loop = false;
        return message.reply("✅ تم إلغاء التكرار بنجاح!");
    }
    // ===============================
    // BACKWARD 5 SECONDS
    // ===============================
    if (command === "رجوع") {
        if (!player || !isPlaying) {
            return message.reply("❌ شغّل الموسيقى أولاً.");
        }
        const newPosition = Math.max(
            0,
            getCurrentPosition() - 5
        );
        playMusic(newPosition);
        return message.reply("⏪ تم الرجوع 5 ثوانٍ.");
    }
    // ===============================
    // FORWARD 5 SECONDS
    // ===============================
    if (command === "تقديم") {
        if (!player || !isPlaying) {
            return message.reply("❌ شغّل الموسيقى أولاً.");
        }
        const newPosition = getCurrentPosition() + 5;
        playMusic(newPosition);
        return message.reply("⏩ تم التقديم 5 ثوانٍ.");
    }
    // ===============================
    // STOP MUSIC
    // ===============================
    if (command === "ايقاف") {
        loop = false;
        isPlaying = false;
        currentPosition = 0;
        if (player) player.stop();
        stopFFmpeg();
        return message.reply("⏹️ تم إيقاف الموسيقى.");
    }
    // ===============================
    // LEAVE VOICE
    // ===============================
    if (command === "مغادرة") {
        loop = false;
        isPlaying = false;
        currentPosition = 0;
        if (player) {
            player.stop();
            player = null;
        }
        stopFFmpeg();
        if (connection) {
            connection.destroy();
            connection = null;
        }
        return message.reply("👋 غادرت الروم الصوتي.");
    }
});
// ===============================
// LOGIN
// ===============================
client.login(process.env.TOKEN);
