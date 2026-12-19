require("dotenv").config();

const {
    Client,
    GatewayIntentBits
} = require("discord.js");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ]
});

client.once("ready", () => {
    console.log("S7 SYSTEM ONLINE");
    console.log(client.user.tag);
});

client.on("messageCreate", async message => {
    if (message.author.bot || !message.guild) return;

    if (message.content === "!ping") {
        return message.reply("🟢 S7 SYSTEM ONLINE");
    }
});

client.on("error", error => {
    console.error("BOT ERROR:", error);
});

process.on("unhandledRejection", error => {
    console.error("ERROR:", error);
});

if (!process.env.TOKEN) {
    console.error("TOKEN NOT FOUND!");
    process.exit(1);
}

client.login(process.env.TOKEN);
