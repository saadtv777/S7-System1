// ===== S7 TOP SYSTEM =====

const fs = require(“fs”);
const path = require(“path”);

const activityFile = path.join(__dirname, “activity.json”);

let activity = {
voice: {},
messages: {},
sessions: {}
};

// تحميل البيانات
if (fs.existsSync(activityFile)) {
try {
const saved = JSON.parse(fs.readFileSync(activityFile, “utf8”));

    activity.voice = saved.voice || {};
    activity.messages = saved.messages || {};
    activity.sessions = saved.sessions || {};
} catch (error) {
    console.error("S7 TOP DATA ERROR:", error);
}

}

// حفظ البيانات
function saveActivity() {
try {
fs.writeFileSync(
activityFile,
JSON.stringify(activity, null, 2)
);
} catch (error) {
console.error(“S7 TOP SAVE ERROR:”, error);
}
}

// تنسيق الوقت
function formatTime(ms) {
const totalMinutes = Math.floor(ms / 60000);
const hours = Math.floor(totalMinutes / 60);
const minutes = totalMinutes % 60;

return `${hours} ساعة و ${minutes} دقيقة`;

}

// ===== TOP كتابي =====

client.on(“messageCreate”, message => {
if (message.author.bot || !message.guild) return;

const id = message.author.id;
activity.messages[id] =
    (activity.messages[id] || 0) + 1;
saveActivity();

});

// ===== TOP صوتي =====

client.on(“voiceStateUpdate”, (oldState, newState) => {
const member = newState.member || oldState.member;

if (!member || member.user.bot) return;
const id = member.id;
// دخول الروم
if (!oldState.channelId && newState.channelId) {
    activity.sessions[id] = Date.now();
    saveActivity();
}
// الخروج من الروم
if (oldState.channelId && !newState.channelId) {
    const joinedAt = activity.sessions[id];
    if (joinedAt) {
        const duration = Date.now() - joinedAt;
        activity.voice[id] =
            (activity.voice[id] || 0) + duration;
        delete activity.sessions[id];
        saveActivity();
    }
}

});

// حفظ كل دقيقة
setInterval(saveActivity, 60000);

// ===== ترتيب TOP =====

function getTop(data, format) {
const entries = Object.entries(data)
.sort((a, b) => b[1] - a[1])
.slice(0, 5);

if (!entries.length) return "لا توجد بيانات بعد.";
return entries.map(([id, value], index) => {
    return `**${index + 1}.** <@${id}> — ${format(value)}`;
}).join("\n");

}

// ===== أوامر TOP =====

client.on(“messageCreate”, async message => {
if (message.author.bot || !message.guild) return;

if (message.content === "!توب_كتابي") {
    const result = getTop(
        activity.messages,
        value => `${value} رسالة`
    );
    return message.reply({
        embeds: [{
            color: 0x3498DB,
            title: "🏆 S7 TOP TEXT",
            description: result,
            footer: { text: "S7 SYSTEM" }
        }]
    });
}
if (message.content === "!توب_صوتي") {
    const result = getTop(
        activity.voice,
        formatTime
    );
    return message.reply({
        embeds: [{
            color: 0x9B59B6,
            title: "🎙️ S7 TOP VOICE",
            description: result,
            footer: { text: "S7 SYSTEM" }
        }]
    });
}

});
