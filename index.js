// ===== S7 TOP SYSTEM =====

const fs = require("fs");
const path = require("path");

const topFile = path.join(__dirname, "activity.json");

let topData = {
    messages: {},
    voice: {},
    sessions: {}
};

// تحميل البيانات
try {
    if (fs.existsSync(topFile)) {
        const saved = JSON.parse(fs.readFileSync(topFile, "utf8"));

        topData.messages = saved.messages || {};
        topData.voice = saved.voice || {};
    }
} catch (err) {
    console.error("TOP LOAD ERROR:", err);
}

// حفظ البيانات
function saveTop() {
    try {
        fs.writeFileSync(topFile, JSON.stringify(topData, null, 2));
    } catch (err) {
        console.error("TOP SAVE ERROR:", err);
    }
}

// حساب الرسائل
client.on("messageCreate", message => {
    if (!message.guild || message.author.bot) return;

    const id = message.author.id;
    topData.messages[id] = (topData.messages[id] || 0) + 1;
});

// حساب الصوت
client.on("voiceStateUpdate", (oldState, newState) => {
    const member = newState.member || oldState.member;
    if (!member || member.user.bot) return;

    const id = member.id;
    const wasConnected = !!oldState.channelId;
    const isConnected = !!newState.channelId;

    if (!wasConnected && isConnected) {
        topData.sessions[id] = Date.now();
    }

    if (wasConnected && !isConnected) {
        const start = topData.sessions[id];

        if (start) {
            topData.voice[id] = (topData.voice[id] || 0) + Date.now() - start;
            delete topData.sessions[id];
        }
    }

    if (wasConnected && isConnected && oldState.channelId !== newState.channelId) {
        // الانتقال بين الرومات لا ينهي جلسة الصوت
    }

    saveTop();
});

// حساب الوقت
function getVoiceTime(id) {
    return (topData.voice[id] || 0) +
        (topData.sessions[id] ? Date.now() - topData.sessions[id] : 0);
}

// ترتيب النتائج
function getTopList(data, format) {
    return Object.entries(data)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([id, value], index) =>
            `**${index + 1}.** <@${id}> — ${format(value)}`
        )
        .join("\n") || "لا توجد بيانات بعد.";
}

// أوامر التوب
client.on("messageCreate", async message => {
    if (!message.guild || message.author.bot) return;

    if (message.content === "!توب_كتابي") {
        return message.reply(
            "🏆 **S7 TOP TEXT**\n\n" +
            getTopList(topData.messages, v => `${v} رسالة`)
        );
    }

    if (message.content === "!توب_صوتي") {
        const users = new Set([
            ...Object.keys(topData.voice),
            ...Object.keys(topData.sessions)
        ]);

        const data = {};

        for (const id of users) {
            data[id] = getVoiceTime(id);
        }

        return message.reply(
            "🎙️ **S7 TOP VOICE**\n\n" +
            getTopList(data, v => `${Math.floor(v / 60000)} دقيقة`)
        );
    }
});

// حفظ تلقائي
setInterval(saveTop, 60000);

console.log("S7 TOP SYSTEM LOADED");
