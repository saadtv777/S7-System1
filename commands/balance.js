const { EmbedBuilder } = require("discord.js");
const economy = require("../systems/economy");

module.exports = async (message) => {
    const balance = economy.getBalance(message.author.id);

    const embed = new EmbedBuilder()
        .setColor("#F1C40F")
        .setTitle("🪙 محفظتك")
        .setDescription(
            `👤 العضو: ${message.author}\n\n` +
            `💰 الرصيد: **${balance.toLocaleString()} SAAD COINS**`
        )
        .setThumbnail(message.author.displayAvatarURL())
        .setFooter({ text: "S7 SYSTEM" });

    message.reply({ embeds: [embed] });
};
