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

let connection = null;
let player = null;

client.once("ready", () => {
    console.log(`S7 SYSTEM ONLINE: ${client.user.tag}`);

    client.user.setActivity("S7 SYSTEM", {
        type: ActivityType.Playing
    });
});

client.on("messageCreate", async message => {
    if (message.author.bot) return;
    if (!message.content.startsWith(PREFIX)) return;

    const args = message.content.slice(1).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === "تشغيل") {

        const channel = message.member.voice.channel;

        if (!channel) {
            return message.reply("❌ ادخل روم صوتي أولاً.");
        }

        const audioPath = path.join(__dirname, "audio.m4a");

        if (!fs.existsSync(audioPath)) {
            return message.reply("❌ ملف audio.m4a غير موجود.");
        }

        try {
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

            const resource = createAudioResource(audioPath);

            player.play(resource);

            connection.subscribe(player);

            player.on(AudioPlayerStatus.Playing, () => {
                console.log("Audio Playing");
            });

            player.on("error", error => {
                console.error(error);
            });

            message.reply("🎵 تم تشغيل الموسيقى!");

        } catch (error) {
            console.error(error);
            message.reply("❌ حدث خطأ أثناء تشغيل الصوت.");
        }
    }

    if (command === "ايقاف") {
        if (!player) return message.reply("لا يوجد صوت يعمل.");

        player.stop();
        message.reply("⏹️ تم إيقاف الموسيقى.");
    }

    if (command === "مغادرة") {
        if (connection) {
            connection.destroy();
            connection = null;
            player = null;
        }

        message.reply("👋 غادرت الروم الصوتي.");
    }

    if (command === "الاوامر") {
        message.reply(`
🎵 **S7 SYSTEM MUSIC**

\`!تشغيل\` تشغيل الموسيقى
\`!ايقاف\` إيقاف الموسيقى
\`!مغادرة\` مغادرة الروم
\`!الاوامر\` عرض الأوامر
        `);
    }
});

client.login(process.env.TOKEN);
