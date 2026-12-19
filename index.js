require("dotenv").config();

const {
    Client,
    GatewayIntentBits
} = require("discord.js");

const {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus,
    VoiceConnectionStatus,
    NoSubscriberBehavior,
    entersState
} = require("@discordjs/voice");

const play = require("play-dl");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ]
});

const queues = new Map();

client.once("ready", () => {
    console.log("================================");
    console.log("S7 SYSTEM MUSIC ONLINE");
    console.log(client.user.tag);
    console.log("================================");
});

async function startSong(guildId) {
    const queue = queues.get(guildId);

    if (!queue || queue.songs.length === 0) return;

    const song = queue.songs[0];

    try {
        console.log("Loading:", song.url);

        const stream = await play.stream(song.url);

        const resource = createAudioResource(
            stream.stream,
            {
                inputType: stream.type
            }
        );

        queue.player.play(resource);

        console.log("Audio Started Successfully");

    } catch (error) {
        console.error("PLAY ERROR:", error);

        queue.songs.shift();

        await startSong(guildId);
    }
}

client.on("messageCreate", async message => {
    if (!message.guild || message.author.bot) return;

    const args = message.content.trim().split(/\s+/);
    const command = args.shift().toLowerCase();

    if (!command.startsWith("!")) return;

    let queue = queues.get(message.guild.id);

    // PLAY
    if (command === "!play") {

        const url = args[0];

        if (!url) {
            return message.reply("❌ أرسل رابط YouTube.");
        }

        if (play.yt_validate(url) !== "video") {
            return message.reply("❌ رابط YouTube غير صالح.");
        }

        const voice = message.member.voice.channel;

        if (!voice) {
            return message.reply("❌ ادخل روم صوتي أولاً.");
        }

        try {
            if (!queue) {

                const connection = joinVoiceChannel({
                    channelId: voice.id,
                    guildId: message.guild.id,
                    adapterCreator: message.guild.voiceAdapterCreator,
                    selfDeaf: false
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
                    loop: false,
                    skipOnce: false,
                    busy: false
                };

                queues.set(message.guild.id, queue);

                player.on(AudioPlayerStatus.Idle, async () => {

                    if (queue.skipOnce) {
                        queue.skipOnce = false;
                        queue.songs.shift();
                    } else if (!queue.loop) {
                        queue.songs.shift();
                    }

                    await startSong(message.guild.id);
                });

                player.on("error", async error => {
                    console.error("PLAYER ERROR:", error);

                    queue.songs.shift();
                    await startSong(message.guild.id);
                });

                connection.on("error", error => {
                    console.error("VOICE ERROR:", error);
                });

                await entersState(
                    connection,
                    VoiceConnectionStatus.Ready,
                    30000
                );
            }

            queue.songs.push({
                url: url
            });

            if (queue.songs.length === 1) {
                await startSong(message.guild.id);
            }

            return message.reply("🎵 تمت إضافة الأغنية إلى قائمة التشغيل.");

        } catch (error) {
            console.error("CONNECTION ERROR:", error);

            return message.reply("❌ تعذر الاتصال أو تشغيل الصوت.");
        }
    }

    // SKIP
    if (command === "!skip") {

        if (!queue || !queue.songs.length) {
            return message.reply("❌ لا توجد أغنية.");
        }

        queue.skipOnce = true;
        queue.player.stop();

        return message.reply("⏭️ تم تخطي الأغنية.");
    }

    // STOP
    if (command === "!stop") {

        if (!queue) {
            return message.reply("❌ لا توجد موسيقى.");
        }

        queue.songs = [];
        queue.loop = false;

        queues.delete(message.guild.id);

        queue.player.stop();
        queue.connection.destroy();

        return message.reply("⏹️ تم إيقاف الموسيقى.");
    }

    // PAUSE
    if (command === "!pause") {

        if (!queue) return;

        queue.player.pause();

        return message.reply("⏸️ تم إيقاف الموسيقى مؤقتاً.");
    }

    // RESUME
    if (command === "!resume") {

        if (!queue) return;

        queue.player.unpause();

        return message.reply("▶️ تم استكمال الموسيقى.");
    }

    // LOOP
    if (command === "!loop") {

        if (!queue) {
            return message.reply("❌ لا توجد أغنية.");
        }

        queue.loop = !queue.loop;

        return message.reply(
            queue.loop
                ? "🔁 تم تفعيل التكرار."
                : "🔁 تم إلغاء التكرار."
        );
    }

    // QUEUE
    if (command === "!queue") {

        if (!queue || !queue.songs.length) {
            return message.reply("📭 قائمة التشغيل فارغة.");
        }

        const list = queue.songs.map(
            (song, index) => `${index + 1}. ${song.url}`
        ).join("\n");

        return message.reply(`🎵 قائمة التشغيل:\n${list}`);
    }
});

client.on("error", console.error);

process.on("unhandledRejection", error => {
    console.error("UNHANDLED:", error);
});

client.login(process.env.TOKEN);
