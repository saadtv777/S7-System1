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
    console.log("S7 SYSTEM ONLINE!");
    console.log("Bot: " + client.user.tag);
});

client.on("messageCreate", message => {
    if (message.author.bot) return;

    if (message.content === "!ping") {
        message.reply("S7 SYSTEM ONLINE 🟢");
    }
});

client.login(process.env.TOKEN).catch(error => {
    console.error("LOGIN ERROR:", error.message);
});
