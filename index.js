require("dotenv").config();

const {
    Client,
    GatewayIntentBits
} = require("discord.js");

const {
    DisTube,
    DisTubeError
} = require("distube");

const {
    DiscordJSAdapter
} = require("@distube/discordjs");

const {
    YouTubePlugin
} = require("@distube/youtube");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ]
});

const distube = new DisTube({
    adapter: new DiscordJSAdapter(client),
    plugins: [
        new YouTubePlugin()
    ]
});

const loops = new Map();

client.once("ready", () => {
    console.log("S7 MUSIC ONLINE");
    console.log(client.user.tag);
});

client.on("messageCreate", async message => {

    if (!message.guild || message.author.bot) return;

    if (!message.content.startsWith("!")) return;

    const args = message.content.slice(1).trim().split(/\s+/);
    const command = args.shift().toLowerCase();

    try {

        // PLAY
        if (command === "play") {

            const url = args[0];

            if (!url) {
                return message.reply("❌ أرسل رابط YouTube.");
            }

            const voice = message.member.voice.channel;

            if (!voice) {
                return message.reply("❌ ادخل روم صوتي أولاً.");
            }

            await message.reply("⏳ جاري تجهيز الأغنية...");

            await distube.play(voice, url);

            return;
        }

        const queue = distube.getQueue(message.guild.id);

        if (!queue) {
            return message.reply("❌ لا توجد أغنية تعمل حالياً.");
        }

        // SKIP
        if (command === "skip") {
            await queue.skip();
            return message.reply("⏭️ تم التخطي.");
        }

        // STOP
        if (command === "stop") {
            await queue.stop();
            loops.delete(message.guild.id);
            return message.reply("⏹️ تم إيقاف الموسيقى.");
        }

        // PAUSE
        if (command === "pause") {
            await queue.pause();
            return message.reply("⏸️ تم الإيقاف المؤقت.");
        }

        // RESUME
        if (command === "resume") {
            await queue.resume();
            return message.reply("▶️ تم استكمال الموسيقى.");
        }

        // LOOP
        if (command === "loop") {

            const enabled = !loops.get(message.guild.id);

            loops.set(message.guild.id, enabled);

            queue.setRepeat(enabled ? "song" : "off");

            return message.reply(
                enabled
                    ? "🔁 تم تفعيل تكرار الأغنية."
                    : "🔁 تم إلغاء التكرار."
            );
        }

    } catch (error) {

        console.error("S7 MUSIC ERROR:", error);

        return message.reply(
            "❌ تعذر تنفيذ الأمر. راجع Console."
        ).catch(() => {});

    }

});

client.on("error", console.error);

client.login(process.env.TOKEN);
