const { Client, GatewayIntentBits } = require(“discord.js”);

console.log(“S7 SYSTEM: Starting…”);

process.on(“unhandledRejection”, console.error);
process.on(“uncaughtException”, console.error);

let balance, salary, transfer, music;

try {
balance = require(”./commands/balance”);
salary = require(”./commands/salary”);
transfer = require(”./commands/transfer”);
music = require(”./commands/music”);
} catch (error) {
console.error(“COMMAND FILE ERROR:”, error);
process.exit(1);
}

const client = new Client({
intents: [
GatewayIntentBits.Guilds,
GatewayIntentBits.GuildMessages,
GatewayIntentBits.MessageContent,
GatewayIntentBits.GuildVoiceStates
]
});

client.once(“ready”, () => {
console.log(S7 SYSTEM ONLINE: ${client.user.tag});
});

client.on(“messageCreate”, async (message) => {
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

client.login(process.env.DISCORD_TOKEN)
.catch(error => {
console.error(“LOGIN ERROR:”, error);
});
