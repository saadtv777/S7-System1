const { EmbedBuilder } = require("discord.js");
const economy = require("../systems/economy");
const config = require("../config");

module.exports = async (message) => {
    const target = message.mentions.users.first();
    const amount = Number(message.content.split(" ")[2]);

    if (!target)
        return message.reply("❌ منشن العضو الذي تريد التحويل له.");

    if (target.bot || target.id === message.author.id)
        return message.reply("❌ لا يمكنك التحويل لهذا العضو.");

    if (!Number.isSafeInteger(amount) || amount < config.MIN_TRANSFER)
        return message.reply("❌ أقل تحويل هو 5 SAAD COINS.");

    const senderBalance = economy.getBalance(message.author.id);

    const tax = Math.ceil(amount * config.TAX / 100);
    const total = amount + tax;

    if (senderBalance < total)
        return message.reply("❌ رصيدك لا يكفي مع الضريبة.");

    economy.addMoney(message.author.id, -total);
    economy.addMoney(target.id, amount);
    economy.addMoney(config.TREASURY_ID, tax);

    const embed = new EmbedBuilder()
        .setColor("#3498DB")
        .setTitle("💸 تحويل ناجح")
        .setDescription(
            `👤 المرسل: ${message.author}\n` +
            `👤 المستلم: ${target}\n\n` +
            `💰 المبلغ: ${amount.toLocaleString()}\n` +
            `🧾 الضريبة: ${tax.toLocaleString()}\n` +
            `💳 الإجمالي: ${total.toLocaleString()} SAAD COINS`
        )
        .setFooter({ text: "S7 SYSTEM • SAAD COINS" });

    message.reply({ embeds: [embed] });
};
