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

const PREFIX = "!";

let connection;
let player;
let ffmpegProcess;

client.once("ready", () => {
    console.log("S7 SYSTEM ONLINE!");
    console.log(client.user.tag);

    client.user.setActivity("S7 SYSTEM", {
        type: ActivityType.Playing
    });
});

client.on("messageCreate", async (message) => {
    try {
        if (message.author.bot) return;
        if (!message.guild) return;
        if (!message.content.startsWith(PREFIX)) return;

        const args = message.content.slice(1).trim().split(/\s+/);
        const command = args.shift().toLowerCase();

        console.log("Command received:", command);

        if (command === "الاوامر") {
            return message.reply(
                "🎵 **S7 SYSTEM**\n\n" +
                "`!تشغيل` تشغيل الصوت\n" +
                "`!ايقاف` إيقاف الصوت\n" +
                "`!مغادرة` مغادرة الروم\n" +
                "`!الاوامر` قائمة الأوامر"
            );
        }

        if (command === "تشغيل") {
            const channel = message.member.voice.channel;

            if (!channel) {
                return message.reply("❌ ادخل روم صوتي أولاً.");
            }

            const audioPath = path.join(__dirname, "audio.m4a");

            if (!fs.existsSync(audioPath)) {
                return message.reply("❌ لم أجد ملف audio.m4a");
            }

            if (!ffmpeg) {
                return message.reply("❌ FFmpeg غير متوفر.");
            }

            if (!connection || connection.state.status === VoiceConnectionStatus.Destroyed) {
                connection = joinVoiceChannel({
                    channelId: channel.id,
                    guildId: message.guild.id,
                    adapterCreator: message.guild.voiceAdapterCreator,
                    selfDeaf: true
                });

                connection.on("error", console.error);

                await entersState(
                    connection,
                    VoiceConnectionStatus.Ready,
                    30000
                );
            }

            if (!player) {
                player = createAudioPlayer();
                connection.subscribe(player);
            }

            if (ffmpegProcess) {
                ffmpegProcess.kill();
            }

            ffmpegProcess = spawn(ffmpeg, [
                "-i", audioPath,
                "-f", "s16le",
                "-ar", "48000",
                "-ac", "2",
                "pipe:1"
            ]);

            ffmpegProcess.on("error", console.error);

            const resource = createAudioResource(
                ffmpegProcess.stdout,
                { inputType: StreamType.Raw }
            );

            player.play(resource);

            return message.reply("🎵 جاري تشغيل المقطع!");
        }

        if (command === "ايقاف") {
            if (!player) {
                return message.reply("❌ لا يوجد صوت يعمل.");
            }

            player.stop();

            if (ffmpegProcess) {
                ffmpegProcess.kill();
                ffmpegProcess = null;
            }

            return message.reply("⏹️ تم إيقاف الصوت.");
        }

        if (command === "مغادرة") {
            if (ffmpegProcess) {
                ffmpegProcess.kill();
                ffmpegProcess = null;
            }

            if (player) {
                player.stop();
                player = null;
            }

            if (connection) {
                connection.destroy();
                connection = null;
            }

            return message.reply("👋 غادرت الروم الصوتي.");
        }

    } catch (error) {
        console.error("COMMAND ERROR:", error);
        message.reply("❌ حدث خطأ، راجع سجل التشغيل.");
    }
});

client.on("error", console.error);

client.login(process.env.TOKEN);
