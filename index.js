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
let audioPath = path.join(__dirname, "audio.m4a");

function playMusic() {
    if (!player || !fs.existsSync(audioPath)) return;

    if (ffmpegProcess) {
        ffmpegProcess.kill();
    }

    ffmpegProcess = spawn(ffmpeg, [
        "-re",
        "-i", audioPath,
        "-f", "s16le",
        "-ar", "48000",
        "-ac", "2",
        "pipe:1"
    ]);

    const resource = createAudioResource(
        ffmpegProcess.stdout,
        { inputType: StreamType.Raw }
    );

    player.play(resource);

    ffmpegProcess.on("error", console.error);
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
            "🎵 **S7 SYSTEM MUSIC**\n\n" +
            "`!تشغيل` تشغيل الموسيقى\n" +
            "`!تكرار` تشغيل أو إيقاف التكرار\n" +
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

        if (!ffmpeg) {
            return message.reply("❌ FFmpeg غير متوفر.");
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

            playMusic();

            return message.reply("🎵 بدأ تشغيل المقطع!");
        } catch (error) {
            console.error(error);
            return message.reply("❌ تعذر تشغيل الموسيقى.");
        }
    }

    if (command === "تكرار") {
        loop = !loop;

        return message.reply(
            loop
                ? "🔁 تم تفعيل تكرار الموسيقى."
                : "➡️ تم إيقاف تكرار الموسيقى."
        );
    }

    if (command === "ايقاف") {
        loop = false;

        if (player) player.stop();

        if (ffmpegProcess) {
            ffmpegProcess.kill();
            ffmpegProcess = null;
        }

        return message.reply("⏹️ تم إيقاف الموسيقى.");
    }

    if (command === "مغادرة") {
        loop = false;

        if (player) {
            player.stop();
            player = null;
        }

        if (ffmpegProcess) {
            ffmpegProcess.kill();
            ffmpegProcess = null;
        }

        if (connection) {
            connection.destroy();
            connection = null;
        }

        return message.reply("👋 غادرت الروم الصوتي.");
    }
});

if (player) {
    player.on(AudioPlayerStatus.Idle, () => {
        if (loop) {
            playMusic();
        }
    });
}

client.login(process.env.TOKEN);
