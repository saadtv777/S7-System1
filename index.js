// ===== S7 TOP SYSTEM =====

const activityFile = path.join(__dirname, "activity.json");

let activity = {
    voice: {},
    messages: {}
};

if (fs.existsSync(activityFile)) {
    try {
        activity = JSON.parse(fs.readFileSync(activityFile, "utf8"));
    } catch (error) {
        console.error("Activity data error:", error);
    }
}

function saveActivity() {
    fs.writeFileSync(
        activityFile,
        JSON.stringify(activity, null, 2)
    );
}

// TOP كتابي
client.on("messageCreate", message => {
    if (message.author.bot || !message.guild) return;

    const id = message.author.id;

    activity.messages[id] = (activity.messages[id] || 0) + 1;

    saveActivity();
});

// TOP صوتي
client.on("voiceStateUpdate", (oldState, newState) => {
    const member = newState.member || oldState.member;

    if (!member || member.user.bot) return;

    const id = member.id;

    if (!oldState.channelId && newState.channelId) {
        member.voice.joinedAt = Date.now();
    }

    if (oldState.channelId && !newState.channelId) {
        const joinedAt = member.voice.joinedAt;

        if (joinedAt) {
            const duration = Date.now() - joinedAt;

            activity.voice[id] =
                (activity.voice[id] || 0) + duration;

            delete member.voice.joinedAt;

            saveActivity();
        }
    }
});

// حفظ كل دقيقة
setInterval(saveActivity, 60000);

function getTop(data, format) {
    return Object.entries(data)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([id, value], index) => {
            return `${index + 1}. <@${id}> — ${format(value)}`;
        })
        .join("\n") || "لا توجد بيانات بعد.";
}
