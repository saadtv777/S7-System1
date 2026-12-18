const {
joinVoiceChannel,
createAudioPlayer,
createAudioResource,
AudioPlayerStatus,
NoSubscriberBehavior,
StreamType
} = require(”@discordjs/voice”);

const { spawn } = require(“child_process”);
const ffmpegPath = require(“ffmpeg-static”);
const fs = require(“fs”);
const path = require(“path”);

const queues = new Map();

module.exports = async (message) => {
const args = message.content.trim().split(/\s+/);
const command = args[0];
const guildId = message.guild.id;

if (command === "!ايقاف") {
    const queue = queues.get(guildId);
    if (!queue) return message.reply("لا توجد موسيقى تعمل.");
    queue.songs = [];
    queue.process?.kill();
    queue.player.stop();
    queue.connection.destroy();
    queues.delete(guildId);
    return message.reply("⏹️ تم إيقاف الموسيقى.");
}
if (!message.member.voice.channel) {
    return message.reply("❌ ادخل روم صوتي أولاً.");
}
let queue = queues.get(guildId);
if (!queue) {
    const connection = joinVoiceChannel({
        channelId: message.member.voice.channel.id,
        guildId,
        adapterCreator: message.guild.voiceAdapterCreator
    });
    const player = createAudioPlayer({
        behaviors: {
            noSubscriber: NoSubscriberBehavior.Play
        }
    });
    connection.subscribe(player);
    queue = {
        connection,
        player,
        songs: [],
        process: null
    };
    queues.set(guildId, queue);
    player.on(AudioPlayerStatus.Idle, () => {
        queue.process?.kill();
        queue.process = null;
        playNext(guildId);
    });
}
if (command === "!شغل") {
    const filename = args[1];
    if (!filename) {
        return message.reply("اكتب اسم ملف الصوت.");
    }
    const filePath = path.join(__dirname, "..", "songs", filename);
    if (!fs.existsSync(filePath)) {
        return message.reply("❌ الملف غير موجود داخل مجلد songs.");
    }
    queue.songs.push({
        name: filename,
        filePath
    });
    if (queue.player.state.status === AudioPlayerStatus.Idle) {
        playNext(guildId);
    }
    return message.reply(`🎵 تمت إضافة ${filename} إلى قائمة التشغيل.`);
}
if (command === "!تخطي") {
    if (queue.songs.length === 0 &&
        queue.player.state.status === AudioPlayerStatus.Idle) {
        return message.reply("لا توجد أغنية لتخطيها.");
    }
    queue.player.stop();
    return message.reply("⏭️ تم تخطي الأغنية.");
}
if (command === "!قائمة") {
    const list = queue.songs.map((song, i) =>
        `${i + 1}. ${song.name}`
    ).join("\n");
    return message.reply(list || "القائمة فارغة.");
}

};

function playNext(guildId) {
const queue = queues.get(guildId);
if (!queue) return;

const song = queue.songs.shift();
if (!song) return;
const ffmpeg = spawn(ffmpegPath, [
    "-i", song.filePath,
    "-vn",
    "-f", "s16le",
    "-ar", "48000",
    "-ac", "2",
    "pipe:1"
]);
queue.process = ffmpeg;
ffmpeg.on("error", error => {
    console.error("FFmpeg:", error);
    queue.process = null;
    playNext(guildId);
});
ffmpeg.on("close", code => {
    if (code !== 0) {
        console.error("FFmpeg exited:", code);
    }
});
const resource = createAudioResource(ffmpeg.stdout, {
    inputType: StreamType.Raw
});
queue.player.play(resource);

}
