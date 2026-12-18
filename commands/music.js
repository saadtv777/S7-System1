const {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus,
    NoSubscriberBehavior
} = require("@discordjs/voice");

const { EmbedBuilder } = require("discord.js");
const { spawn } = require("child_process");

const queues = new Map();

module.exports = async (message) => {
    const args = message.content.split(" ");
    const command = args[0];
    const serverId = message.guild.id;

    if (!message.member.voice.channel) {
        return message.reply("❌ ادخل روم صوتي أولاً.");
    }

    let queue = queues.get(serverId);

    if (!queue) {
        const connection = joinVoiceChannel({
            channelId: message.member.voice.channel.id,
            guildId: serverId,
            adapterCreator: message.guild.voiceAdapterCreator
        });

        const player = createAudioPlayer({
            behaviors: {
                noSubscriber: NoSubscriberBehavior.Pause
            }
        });

        connection.subscribe(player);

        queue = {
            connection,
            player,
            songs: [],
            process: null
        };

        queues.set(serverId, queue);

        player.on(AudioPlayerStatus.Idle, () => {
            playNext(serverId);
        });
    }

    if (command === "!ايقاف") {
        queue.player.stop();
        queue.process?.kill();
        queue.connection.destroy();
        queues.delete(serverId);

        return message.reply("⏹️ تم إيقاف الموسيقى.");
    }

    if (command === "!تخطي") {
        queue.player.stop();
        return message.reply("⏭️ تم تخطي الأغنية.");
    }

    if (command === "!قائمة") {
        const list = queue.songs.map((song, i) =>
            `${i + 1}. ${song.name}`
        ).join("\n");

        return message.reply(list || "القائمة فارغة.");
    }

    if (command === "!شغل") {
        const url = args[1];

        if (!url || !/^https:\/\//i.test(url)) {
            return message.reply("أرسل رابط بث صوتي مباشر HTTPS.");
        }

        queue.songs.push({
            name: url,
            url
        });

        if (queue.player.state.status === AudioPlayerStatus.Idle) {
            playNext(serverId);
        }

        return message.reply("🎵 تمت إضافة الرابط إلى قائمة التشغيل.");
    }
};

function playNext(serverId) {
    const queue = queues.get(serverId);
    if (!queue) return;

    const song = queue.songs.shift();

    if (!song) return;

    const ffmpeg = spawn("ffmpeg", [
        "-re",
        "-i", song.url,
        "-analyzeduration", "0",
        "-loglevel", "0",
        "-f", "s16le",
        "-ar", "48000",
        "-ac", "2",
        "pipe:1"
    ]);

    queue.process = ffmpeg;

    const resource = createAudioResource(ffmpeg.stdout);

    queue.player.play(resource);

    ffmpeg.on("error", error => {
        console.error("FFmpeg error:", error);
    });
}
