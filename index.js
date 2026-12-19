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

const prefix = "!";

const queues = new Map();

client.once("ready", () => {
    console.log(`S7 Music Online: ${client.user.tag}`);
});

async function playSong(guildId) {
    const queue = queues.get(guildId);
    if (!queue) return;

    if (queue.songs.length === 0) {
        queue.player.stop();
        queue.connection.destroy();
        queues.delete(guildId);
        return;
    }

    const song = queue.songs[0];

    try {
        const stream = await play.stream(song.url);

        const resource = createAudioResource(stream.stream, {
            inputType: stream.type
        });

        queue.player.play(resource);

        console.log(`Playing: ${song.url}`);
    } catch (error) {
        console.error(error);
        queue.songs.shift();
        playSong(guildId);
    }
}

client.on("messageCreate", async message => {
    if (!message.guild || message.author.bot) return;
    if (!message.content.startsWith(prefix)) return;

    const args = message.content.slice(1).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === "play") {
        const url = args[0];

        if (!url || !play.yt_validate(url)) {
            return message.reply("❌ أرسل رابط YouTube صحيح.");
        }

        const voice = message.member.voice.channel;

        if (!voice) {
            return message.reply("❌ ادخل روم صوتي أولاً.");
        }

        let queue = queues.get(message.guild.id);

        if (!queue) {
            const connection = joinVoiceChannel({
                channelId: voice.id,
                guildId: message.guild.id,
                adapterCreator: message.guild.voiceAdapterCreator,
                selfDeaf: true
            });

            const player = createAudioPlayer();

            connection.subscribe(player);

            queue = {
                connection,
                player,
                songs: [],
                loop: false
            };

            queues.set(message.guild.id, queue);

            player.on(AudioPlayerStatus.Idle, () => {
                if (queue.loop && queue.songs.length) {
                    playSong(message.guild.id);
                } else {
                    queue.songs.shift();
                    playSong(message.guild.id);
                }
            });

            connection.on(VoiceConnectionStatus.Disconnected, () => {
                queues.delete(message.guild.id);
            });

            await entersState(
                connection,
                VoiceConnectionStatus.Ready,
                20_000
            );
        }

        queue.songs.push({ url });

        if (queue.songs.length === 1) {
            await playSong(message.guild.id);
        }

        return message.reply("🎵 تمت إضافة الرابط إلى قائمة التشغيل.");
    }

    const queue = queues.get(message.guild.id);

    if (command === "skip") {
        if (!queue) return message.reply("❌ لا توجد أغنية.");
        queue.player.stop();
        return message.reply("⏭️ تم التخطي.");
    }

    if (command === "stop") {
        if (!queue) return message.reply("❌ لا يوجد تشغيل.");
        queue.songs = [];
        queue.player.stop();
        queue.connection.destroy();
        queues.delete(message.guild.id);
        return message.reply("⏹️ تم إيقاف الموسيقى.");
    }

    if (command === "pause") {
        if (!queue) return;
        queue.player.pause();
        return message.reply("⏸️ تم الإيقاف المؤقت.");
    }

    if (command === "resume") {
        if (!queue) return;
        queue.player.unpause();
        return message.reply("▶️ تم استكمال التشغيل.");
    }

    if (command === "loop") {
        if (!queue) return message.reply("❌ لا توجد أغنية.");
        queue.loop = !queue.loop;
        return message.reply(queue.loop ? "🔁 التكرار مفعل." : "🔁 التكرار متوقف.");
    }
});

client.login(process.env.TOKEN);
