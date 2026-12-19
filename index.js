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
    entersState,
    VoiceConnectionStatus
} = require("@discordjs/voice");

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
    console.log("S7 MUSIC ONLINE: " + client.user.tag);
});

client.on("messageCreate", async message => {
    if (!message.guild || message.author.bot) return;

    const args = message.content.trim().split(/\s+/);
    const command = args.shift().toLowerCase();

    if (!command.startsWith("!")) return;

    let queue = queues.get(message.guild.id);

    if (command === "!play") {
        const url = args[0];

        if (!url) {
            return message.reply("أرسل رابط صوت مباشر.");
        }

        const voice = message.member.voice.channel;

        if (!voice) {
            return message.reply("ادخل روم صوتي أولاً.");
        }

        try {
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
                    loop: false
                };

                queues.set(message.guild.id, queue);

                player.on(AudioPlayerStatus.Idle, () => {
                    if (queue.loop && queue.resource) {
                        queue.player.play(queue.resource);
                    }
                });

                connection.on(
                    VoiceConnectionStatus.Disconnected,
                    () => queues.delete(message.guild.id)
                );

                await entersState(
                    connection,
                    VoiceConnectionStatus.Ready,
                    20000
                );
            }

            const resource = createAudioResource(url);

            queue.resource = resource;
            queue.player.play(resource);

            return message.reply("🎵 S7 بدأ تشغيل الصوت!");
        } catch (error) {
            console.error(error);
            return message.reply("❌ تعذر تشغيل الصوت.");
        }
    }

    if (!queue) {
        return message.reply("لا توجد موسيقى تعمل حالياً.");
    }

    if (command === "!pause") {
        queue.player.pause();
        return message.reply("⏸️ تم الإيقاف المؤقت.");
    }

    if (command === "!resume") {
        queue.player.unpause();
        return message.reply("▶️ تم الاستكمال.");
    }

    if (command === "!stop") {
        queue.player.stop();
        queue.connection.destroy();
        queues.delete(message.guild.id);
        return message.reply("⏹️ تم الإيقاف.");
    }

    if (command === "!loop") {
        queue.loop = !queue.loop;
        return message.reply(queue.loop ? "🔁 التكرار مفعل." : "التكرار متوقف.");
    }
});

client.login(process.env.TOKEN);
