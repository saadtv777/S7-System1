// ===== S7 TOP SYSTEM =====

const topFs = require("fs");
const topPath = require("path");

const topFile = topPath.join(__dirname, "activity.json");

let topData = {
    messages: {},
    voice: {},
    sessions: {}
};

// تحميل البيانات
if (topFs.existsSync(topFile)) {
    try {
        const saved = JSON.parse(topFs.readFileSync(topFile, "utf8"));

        topData.messages = saved.messages || {};
        topData.voice = saved.voice || {};
        topData.sessions = {};
    } catch (err) {
        console.error("TOP LOAD ERROR:", err);
    }
}

// حفظ البيانات
function saveTop() {
    try {
        topFs.writeFileSync(
            topFile,
            JSON.stringify(topData, null, 2)
        );
    } catch (err) {
        console.error("TOP SAVE ERROR:", err);
    }
}

// حساب الرسائل والأوامر
client.on("messageCreate", message => {
    if (!message.guild || message.author.bot) return;

    const id = message.author.id;

    topData.messages[id] =
        (topData.messages[id] || 0) + 1;

    if (message.content === "!توب_كتابي") {
        const result = Object.entries(topData.messages)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([user, count], i) =>
                `${i + 1}. <@${user}> — ${count} رسالة`
            );

        return message.reply(
            "🏆 **S7 TOP TEXT**\n\n" +
            (result.join("\n") || "لا توجد بيانات.")
        );
    }

    if (message.content === "!توب_صوتي") {
        const result = Object.entries(topData.voice)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([user, time], i) =>
                `${i + 1}. <@${user}> — ${Math.floor(time / 60000)} دقيقة`
            );

        return message.reply(
            "🎙️ **S7 TOP VOICE**\n\n" +
            (result.join("\n") || "لا توجد بيانات.")
        );
    }

    saveTop();
});

// حساب الوقت الصوتي
client.on("voiceStateUpdate", (oldState, newState) => {
    const member = newState.member || oldState.member;

    if (!member || member.user.bot) return;

    const id = member.id;

    if (!oldState.channelId && newState.channelId) {
        topData.sessions[id] = Date.now();
    }

    if (oldState.channelId && !newState.channelId) {
        const start = topData.sessions[id];

        if (start) {
            topData.voice[id] =
                (topData.voice[id] || 0) +
                (Date.now() - start);

            delete topData.sessions[id];
            saveTop();
        }
    }
});

// حفظ تلقائي
setInterval(saveTop, 60000);
