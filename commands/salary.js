const { EmbedBuilder } = require("discord.js");
const economy = require("../systems/economy");

const cooldowns = new Map();

module.exports = async (message) => {
    const userId = message.author.id;
    const now = Date.now();

    const last = cooldowns.get(userId) || 0;

    if (now - last < 86400000) {
        return message.reply("⏳ استلمت راتبك بالفعل، حاول غدًا.");
    }

    try {
        await economy.addMoney(userId, 2000);
        cooldowns.set(userId, now);

        const embed = new EmbedBuilder()
            .setColor("#2ECC71")
            .setTitle("💵 تم استلام الراتب")
            .setDescription("تم إيداع **2,000 SAAD COINS** في محفظتك!")
            .setFooter({ text: "S7 SYSTEM" });

        await message.reply({ embeds: [embed] });

    } catch (error) {
        console.error(error);
        message.reply("❌ تعذر حفظ الراتب.");
    }
};
