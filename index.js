require("dotenv").config();
const {
    Client,
    GatewayIntentBits,
    ActivityType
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
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ]
});
let connection = null;
let player = null;
let ffmpegProcess = null;
let loop = false;
let isPlaying = false;
const audioPath = path.join(__dirname, "audio.m4a");
function stopFFmpeg() {
    if (ffmpegProcess) {
        ffmpegProcess.kill();
        ffmpegProcess = null;
    }
}
function playMusic() {
    if (!player || !fs.existsSync(audioPath) || !ffmpeg) {
        console.error("Audio file or FFmpeg missing");
        return;
    }
    stopFFmpeg();
    ffmpegProcess = spawn(ffmpeg, [
        "-re",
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
client.once("ready", () => {
    console.log(`S7 SYSTEM ONLINE: ${client.user.tag}`);
    client.user.setActivity("S7 SYSTEM", {
        type: ActivityType.Playing
    });
});
client.on("messageCreate", async message => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith("!")) return;
    const args = message.content.slice(1).trim().split(/\s+/);
    const command = args.shift().toLowerCase();
    if (command === "الاوامر") {
        return message.reply(
            "🎵 **S7 SYSTEM**\n\n" +
            "`!تشغيل` تشغيل الموسيقى\n" +
            "`!تكرار` تشغيل التكرار\n" +
            "`!الغاء_التكرار` إلغاء التكرار\n" +
            "`!ايقاف` إيقاف الموسيقى\n" +
            "`!مغادرة` مغادرة الروم"
        );
    }
    if (command === "تشغيل") {
        const channel = message.member.voice.channel;
        if (!channel) {
            return message.reply("❌ ادخل روم صوتي أولاً.");
        }
        if (!fs.existsSync(audioPath)) {
            return message.reply("❌ ملف audio.m4a غير موجود.");
        }
        try {
            if (connection) {
                connection.destroy();
            }
            connection = joinVoiceChannel({
                channelId: channel.id,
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
                if (loop && connection) {
                    setTimeout(() => {
                        if (loop && connection && player) {
                            playMusic();
                        }
                    }, 500);
                } else {
                    stopFFmpeg();
                }
            });
            player.on("error", error => {
                console.error("Player error:", error);
                stopFFmpeg();
            });
            playMusic();
            return message.reply("🎵 بدأ تشغيل المقطع!");
        } catch (error) {
            console.error(error);
            return message.reply("❌ حدث خطأ أثناء التشغيل.");
        }
    }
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
    if (command === "الغاء_التكرار") {
        if (!loop) {
            return message.reply("➡️ التكرار غير مفعّل أصلاً.");
        }
        loop = false;
        return message.reply("✅ تم إلغاء التكرار بنجاح!");
    }
    if (command === "ايقاف") {
        loop = false;
        isPlaying = false;
        if (player) player.stop();
        stopFFmpeg();
        return message.reply("⏹️ تم إيقاف الموسيقى.");
    }
    if (command === "مغادرة") {
        loop = false;
        isPlaying = false;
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
client.login(process.env.TOKEN);

// ===== S7 SEASON 6 COUNTDOWN =====

const { EmbedBuilder } = require("discord.js");

client.on("messageCreate", async (message) => {
    if (message.author.bot) return;

    if (message.content === "!سيزون") {

        const endTime = Math.floor(Date.now() / 1000) + (24 * 60 * 60);

        const embed = new EmbedBuilder()
            .setColor("#24105C")
            .setTitle("🌌 SEASON 6 – GALAXY")
            .setDescription(
                `🚀 THE GALAXY AWAITS!\n\n` +
                `⏳ **الوقت المتبقي لانتهاء الموسم:**\n\n` +
                `🕒 <t:${endTime}:R>\n\n` +
                `📅 ينتهي في: <t:${endTime}:F>`
            )
            .setFooter({
                text: "S7 | saadxdq754"
            })
            .setTimestamp();

        await message.channel.send({ embeds: [embed] });
    }
});
