const { Client, GatewayIntentBits } = require("discord.js");

const balance = require("./commands/balance");
const salary = require("./commands/salary");
const transfer = require("./commands/transfer");
const music = require("./commands/music");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ]
});

client.once("ready", () => {
    console.log(`S7 SYSTEM ONLINE: ${client.user.tag}`);
});

client.on("messageCreate", async (message) => {
    if (message.author.bot || !message.guild) return;

    try {
        if (message.content === "!رصيدي") return await balance(message);
        if (message.content === "!راتب") return await salary(message);
        if (message.content.startsWith("!تحويل")) return await transfer(message);

        if (
            message.content.startsWith("!شغل") ||
            ["!تخطي", "!ايقاف", "!قائمة"].includes(message.content)
        ) {
            return await music(message);
        }

    } catch (error) {
        console.error("COMMAND ERROR:", error);
        await message.reply("❌ حدث خطأ أثناء تنفيذ الأمر.");
    }
});

client.login(process.env.DISCORD_TOKEN);
