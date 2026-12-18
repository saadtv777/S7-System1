const { Client, GatewayIntentBits } = require("discord.js");

const balance = require("./commands/balance");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

client.once("ready", () => {
    console.log(`S7 SYSTEM ONLINE: ${client.user.tag}`);
});

client.on("messageCreate", async (message) => {
    if (message.author.bot) return;

    if (message.content === "!رصيدي") {
        await balance(message);
    }
});

client.login(process.env.DISCORD_TOKEN);
