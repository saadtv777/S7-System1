const { EmbedBuilder } = require("discord.js");
const economy = require("../systems/economy");

const cooldowns = new Map();

module.exports = async (message) => {
    const userId = message.author.id;
    const now = Date.now();

    const last = cooldowns.get(userId) || 0;
    const remaining = 86400000 - (now - last);

    if (remaining > 0) {
        const hours = Math.ceil(remaining / 3600000);
        return message.reply(`⏳ انتظر ${hours} ساعة لاستلام راتبك.`);
    }

    economy.addMoney(userId, 2000);
    cooldowns.set(userId, now);

    const embed = new EmbedBuilder()
        .setColor("#2ECC71")
        .setTitle("💵 تم استلام الراتب")
        .setDescription(
            `تم إيداع **2,000 SAAD COINS** في محفظتك!`
        )
        .setFooter({ text: "S7 SYSTEM" });

    message.reply({ embeds: [embed] });
};
