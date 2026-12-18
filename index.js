// ===== S7 TOP SYSTEM FIXED =====

const topFs = require("fs");
const topPath = require("path");

const topFile = topPath.join(__dirname, "activity.json");

let topData = {
    messages: {},
    voice: {},
    sessions: {}
};

// تحميل البيانات
try {
    if (topFs.existsSync(topFile)) {
        const saved = JSON.parse(
            topFs.readFileSync(topFile, "utf8")
        );

        topData.messages = saved.messages || {};
        topData.voice = saved.voice || {};
        topData.sessions = {};
    }
} catch (error) {
    console.error("S7 TOP LOAD ERROR:", error);
}

// حفظ البيانات
function saveTop() {
    try {
        topFs.writeFileSync(
            topFile,
            JSON.stringify(topData, null, 2)
        );
    } catch (error) {
        console.error("S7 TOP SAVE ERROR:", error);
    }
}

// حساب الرسائل
client.on("messageCreate", message => {
    if (!message.guild || message.author.bot) return;

    const id = message.author.id;

    topData.messages[id] =
        (topData.messages[id] || 0) + 1;

    saveTop();
});

// حساب الصوت
client.on("voiceStateUpdate", (oldState, newState) => {
    const member = newState.member || oldState.member;

    if (!member || member.user.bot) return;

    const id = member.id;

    const wasConnected = !!oldState.channelId;
    const isConnected = !!newState.channelId;

    // دخول الصوت
    if (!wasConnected && isConnected) {
        topData.sessions[id] = Date.now();
    }

    // خروج الصوت
    if (wasConnected && !isConnected) {
        const start = topData.sessions[id];

        if (start) {
            topData.voice[id] =
                (topData.voice[id] || 0) +
                (Date.now() - start);

            delete topData.sessions[id];
        }
    }

    // انتقال بين الرومات
    saveTop();
});

// حساب الوقت الحالي للجلسات المفتوحة
function getVoiceTime(id) {
    let total = topData.voice[id] || 0;

    const start = topData.sessions[id];

    if (start) {
        total += Date.now() - start;
    }

    return total;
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
            getTopList(
                topData.messages,
                value => `${value} رسالة`
            )
        );
    }

    if (message.content === "!توب_صوتي") {
        const users = new Set([
            ...Object.keys(topData.voice),
            ...Object.keys(topData.sessions)
        ]);

        const voiceData = {};

        for (const id of users) {
            voiceData[id] = getVoiceTime(id);
        }

        return message.reply(
            "🎙️ **S7 TOP VOICE**\n\n" +
            getTopList(
                voiceData,
                value => `${Math.floor(value / 60000)} دقيقة`
            )
        );
    }
});

// حفظ تلقائي
setInterval(saveTop, 60000);

console.log("S7 TOP SYSTEM LOADED");
