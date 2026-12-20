require("dotenv").config();

console.log("S7 SYSTEM STARTING...");

const {
    Client,
    GatewayIntentBits,
    ActivityType,
    EmbedBuilder
} = require("discord.js");

const {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus,
    VoiceConnectionStatus,
    StreamType,
    entersState
} = require("@discordjs/voice");

const ffmpeg = require("ffmpeg-static");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

// =====================================
// S7 SYSTEM CLIENT
// =====================================

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ]
});

// =====================================
// MUSIC SYSTEM
// =====================================

let connection = null;
let player = null;
let ffmpegProcess = null;
let loop = false;
let isPlaying = false;
let currentPosition = 0;
let musicStartedAt = 0;

const audioPath = path.join(__dirname, "audio.m4a");

function stopFFmpeg() {
    if (ffmpegProcess) {
        ffmpegProcess.kill();
        ffmpegProcess = null;
    }
}

function getCurrentPosition() {
    if (!isPlaying) return currentPosition;

    return currentPosition +
        (Date.now() - musicStartedAt) / 1000;
}

function playMusic(startAt = 0) {

    if (!player || !fs.existsSync(audioPath) || !ffmpeg) {
        console.error("Audio file or FFmpeg missing");
        return;
    }

    stopFFmpeg();

    currentPosition = Math.max(0, startAt);
    musicStartedAt = Date.now();

    ffmpegProcess = spawn(ffmpeg, [
        "-hide_banner",
        "-loglevel", "error",
        "-re",
        "-ss", String(currentPosition),
        "-i", audioPath,
        "-f", "s16le",
        "-ar", "48000",
        "-ac", "2",
        "pipe:1"
    ]);

    ffmpegProcess.on("error", error => {
        console.error("FFmpeg error:", error);
    });

    const resource = createAudioResource(
        ffmpegProcess.stdout,
        {
            inputType: StreamType.Raw
        }
    );

    player.play(resource);

    isPlaying = true;
}

// =====================================
// SEASON 5 COUNTDOWN SYSTEM
// =====================================

const SEASON_CHANNEL_ID = "1581253376379850763";

const SEASON_FILE = path.join(
    __dirname,
    "season.json"
);

const SEASON_DURATION = 4 * 24 * 60 * 60 * 1000;

let seasonData = {
    season: 5,
    endTime: null,
    messageId: null,
    channelId: SEASON_CHANNEL_ID
};

if (fs.existsSync(SEASON_FILE)) {
    try {
        const saved = JSON.parse(
            fs.readFileSync(SEASON_FILE, "utf8")
        );

        if (saved.season === 5) {
            seasonData = {
                ...seasonData,
                ...saved
            };
        }
    } catch (error) {
        console.error("Season data error:", error);
    }
}

function saveSeason() {
    fs.writeFileSync(
        SEASON_FILE,
        JSON.stringify(seasonData, null, 2)
    );
}

function createSeasonEmbed() {

    const remaining = Math.max(
        0,
        seasonData.endTime - Date.now()
    );

    const days = Math.floor(remaining / 86400000);
    const hours = Math.floor((remaining % 86400000) / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);

    const finished = remaining <= 0;

    return new EmbedBuilder()
        .setColor(finished ? "#FF0000" : "#8B1AFF")
        .setTitle("🦸 SEASON 5")
        .setDescription(
            finished
                ? "🏁 **انتهى الموسم الخامس!**\n\n✨ شكراً لجميع المشاركين!"
                : "⏳ **العد التنازلي:**\n\n" +
                  `\`\`\`${days} يوم | ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}\`\`\`\n\n` +
                  "🏁 عند الصفر: انتهى الموسم الخامس!\n\n" +
                  "✨ S7 | saadxdq754"
        )
        .setFooter({
            text: "S7 SYSTEM • SEASON 5"
        });
}

async function updateSeason() {

    try {
        if (!seasonData.endTime || !seasonData.messageId) {
            return;
        }

        const channel = await client.channels.fetch(
            seasonData.channelId
        );

        if (!channel || !channel.isTextBased()) return;

        const msg = await channel.messages.fetch(
            seasonData.messageId
        );

        await msg.edit({
            embeds: [createSeasonEmbed()]
        });

    } catch (error) {
        console.error("Season update error:", error.message);
    }
}

async function startSeason(message) {

    if (!message.member.permissions.has("Administrator")) {
        return message.reply("❌ هذا الأمر للإدارة فقط.");
    }

    if (
        seasonData.endTime &&
        seasonData.endTime > Date.now()
    ) {
        return message.reply("⚠️ الموسم بدأ بالفعل!");
    }

    try {
        const channel = await client.channels.fetch(
            SEASON_CHANNEL_ID
        );

        if (!channel || !channel.isTextBased()) {
            return message.reply("❌ روم العداد غير موجود.");
        }

        seasonData.endTime = Date.now() + SEASON_DURATION;
        seasonData.channelId = SEASON_CHANNEL_ID;

        const sentMessage = await channel.send({
            embeds: [createSeasonEmbed()]
        });

        seasonData.messageId = sentMessage.id;

        saveSeason();

        return message.reply(
            "🦸 تم تشغيل الموسم الخامس!\n⏳ مدة الموسم: 4 أيام."
        );

    } catch (error) {
        console.error("Season start error:", error);

        return message.reply(
            "❌ حدث خطأ أثناء تشغيل العداد."
        );
    }
}

// =====================================
// S7 MINECRAFT NEWS ENGINE
// =====================================

const MC_NEWS_CHANNEL_ID = "1583601463865643053";

const MC_NEWS_FILE = path.join(
    __dirname,
    "minecraft_news.json"
);

const MC_NEWS_INTERVAL = 5 * 60 * 1000;

const MC_SOURCES = [
    {
        name: "Minecraft News",
        url: "https://launchercontent.mojang.com/news.json",
        type: "news"
    },
    {
        name: "Java Patch Notes",
        url: "https://launchercontent.mojang.com/javaPatchNotes.json",
        type: "patch"
    },
    {
        name: "Bedrock Patch Notes",
        url: "https://launchercontent.mojang.com/bedrockPatchNotes.json",
        type: "patch"
    }
];

const MC_VERSION_API =
    "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";

let mcNewsData = {
    seen: [],
    initialized: false,
    latestRelease: null,
    latestSnapshot: null
};

let mcNewsChecking = false;

// =====================================
// S7 SYSTEM - TOP 5 ENGINE
// =====================================

const TOP_FILE = path.join(__dirname, "s7_top_data.json");

const TOP_SAVE_INTERVAL = 60 * 1000;

let topData = {
    chat: {},
    voice: {},
    sessions: {}
};

// =====================================
// S7 TOP COMMAND
// =====================================

if (command === "توب") {

    console.log("S7 TOP COMMAND RECEIVED");

    try {

        const embed = await createTopEmbed(message.guild);

        await message.reply({
            embeds: [embed]
        });

    } catch (error) {

        console.error("TOP ERROR:", error);

        await message.reply(
            "❌ حدث خطأ في نظام التوبات."
        );
    }

    return;
}

// LOAD DATA

if (fs.existsSync(TOP_FILE)) {
    try {
        const saved = JSON.parse(
            fs.readFileSync(TOP_FILE, "utf8")
        );

        topData = {
            ...topData,
            ...saved
        };
    } catch (error) {
        console.error("TOP LOAD ERROR:", error);
    }
}

// SAVE DATA

function saveTopData() {
    try {
        fs.writeFileSync(
            TOP_FILE,
            JSON.stringify(topData, null, 2)
        );
    } catch (error) {
        console.error("TOP SAVE ERROR:", error);
    }
}

// GET MEMBER KEY

function getTopKey(guildId, userId) {
    return `${guildId}_${userId}`;
}

// ADD VOICE TIME

function addVoiceTime(guildId, userId, seconds) {

    const key = getTopKey(guildId, userId);

    if (!topData.voice[key]) {
        topData.voice[key] = 0;
    }

    topData.voice[key] += seconds;
}

// CLOSE VOICE SESSION

function closeVoiceSession(guildId, userId) {

    const key = getTopKey(guildId, userId);

    const started = topData.sessions[key];

    if (!started) return;

    const elapsed = Math.floor(
        (Date.now() - started) / 1000
    );

    addVoiceTime(
        guildId,
        userId,
        Math.max(0, elapsed)
    );

    delete topData.sessions[key];
}

// FORMAT TIME

function formatTopTime(seconds) {

    const hours = Math.floor(seconds / 3600);

    const minutes = Math.floor(
        (seconds % 3600) / 60
    );

    return `${hours} ساعة و ${minutes} دقيقة`;
}

// CHAT TRACKING

client.on("messageCreate", message => {

    if (!message.guild || message.author.bot) return;

    const key = getTopKey(
        message.guild.id,
        message.author.id
    );

    if (!topData.chat[key]) {
        topData.chat[key] = 0;
    }

    topData.chat[key]++;

});

// VOICE TRACKING

client.on("voiceStateUpdate", (oldState, newState) => {

    const member = newState.member || oldState.member;

    if (!member || member.user.bot) return;

    const guildId = newState.guild.id;
    const userId = member.id;

    if (oldState.channelId === newState.channelId) return;

    if (oldState.channelId) {
        closeVoiceSession(guildId, userId);
    }

    if (newState.channelId) {

        const key = getTopKey(guildId, userId);

        topData.sessions[key] = Date.now();
    }

    saveTopData();

});

// RESTORE VOICE SESSIONS

client.on("ready", () => {

    for (const guild of client.guilds.cache.values()) {

        for (const [memberId, voiceState] of guild.voiceStates.cache) {

            if (!voiceState.channelId) continue;

            const member = voiceState.member;

            if (!member || member.user.bot) continue;

            const key = getTopKey(
                guild.id,
                memberId
            );

            // Start a new session from bot startup.
            topData.sessions[key] = Date.now();
        }
    }

    saveTopData();

});

// GET TOP EMBED

async function createTopEmbed(guild) {

    const chatMembers = Object.entries(topData.chat)
        .filter(([key]) => key.startsWith(guild.id + "_"))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

    const voiceMembers = [];

    for (const [key, seconds] of Object.entries(topData.voice)) {

        if (!key.startsWith(guild.id + "_")) continue;

        voiceMembers.push([key, seconds]);
    }

    // INCLUDE ACTIVE VOICE TIME

    for (const [key, started] of Object.entries(topData.sessions)) {

        if (!key.startsWith(guild.id + "_")) continue;

        const elapsed = Math.floor(
            (Date.now() - started) / 1000
        );

        const existing = voiceMembers.find(
            item => item[0] === key
        );

        if (existing) {
            existing[1] += elapsed;
        } else {
            voiceMembers.push([key, elapsed]);
        }
    }

    voiceMembers.sort((a, b) => b[1] - a[1]);

    const voiceTop = voiceMembers.slice(0, 5);

    const medals = ["🥇", "🥈", "🥉", "🏅", "🏅"];

    async function buildList(entries, type) {

        let result = "";

        for (let i = 0; i < 5; i++) {

            const entry = entries[i];

            if (!entry) {
                result += `${medals[i]} — لا يوجد عضو\n`;
                continue;
            }

            const userId = entry[0].split("_").slice(1).join("_");

            const member = await guild.members.fetch(userId)
                .catch(() => null);

            const username = member
                ? member.user.username
                : "عضو غير موجود";

            const value = type === "chat"
                ? `${entry[1].toLocaleString("en-US")} رسالة`
                : formatTopTime(entry[1]);

            result += `${medals[i]} **${username}**\n┗ ${value}\n\n`;
        }

        return result;
    }

    const chatText = await buildList(
        chatMembers,
        "chat"
    );

    const voiceText = await buildList(
        voiceTop,
        "voice"
    );

    return new EmbedBuilder()
        .setColor("#5865F2")
        .setAuthor({
            name: "S7 SYSTEM LEADERBOARDS"
        })
        .setTitle("🏆 TOP 5")
        .setDescription(
            "أفضل الأعضاء نشاطاً في السيرفر"
        )
        .addFields(
            {
                name: "💬 TOP CHAT",
                value: chatText,
                inline: false
            },
            {
                name: "🎙️ TOP VOICE",
                value: voiceText,
                inline: false
            }
        )
        .setFooter({
            text: "S7 SYSTEM • TOP 5"
        })
        .setTimestamp();
}

// AUTO SAVE

setInterval(() => {

    // Accumulate active sessions before saving.

    for (const [key, started] of Object.entries(topData.sessions)) {

        const elapsed = Math.floor(
            (Date.now() - started) / 1000
        );

        if (elapsed > 0) {

            const parts = key.split("_");

            const guildId = parts.shift();
            const userId = parts.join("_");

            addVoiceTime(
                guildId,
                userId,
                elapsed
            );

            topData.sessions[key] = Date.now();
        }
    }

    saveTopData();

}, TOP_SAVE_INTERVAL);

"`!توب` عرض أفضل 5 شات وفويس\n"

// =====================================
// LOAD MINECRAFT DATA
// =====================================

if (fs.existsSync(MC_NEWS_FILE)) {
    try {
        const saved = JSON.parse(
            fs.readFileSync(MC_NEWS_FILE, "utf8")
        );

        mcNewsData = {
            ...mcNewsData,
            ...saved
        };

        if (!Array.isArray(mcNewsData.seen)) {
            mcNewsData.seen = [];
        }

    } catch (error) {
        console.error("Minecraft data error:", error);
    }
}

// =====================================
// SAVE MINECRAFT DATA
// =====================================

function saveMCNews() {
    try {
        fs.writeFileSync(
            MC_NEWS_FILE,
            JSON.stringify(mcNewsData, null, 2)
        );
    } catch (error) {
        console.error("Minecraft save error:", error);
    }
}

// =====================================
// FETCH JSON
// =====================================

async function fetchMCJSON(url) {

    const controller = new AbortController();

    const timeout = setTimeout(
        () => controller.abort(),
        20000
    );

    try {
        const response = await fetch(url, {
            signal: controller.signal,
            headers: {
                "User-Agent": "S7-System-Minecraft-News/3.0"
            }
        });

        if (!response.ok) {
            throw new Error(
                `HTTP ${response.status}`
            );
        }

        return await response.json();

    } finally {
        clearTimeout(timeout);
    }
}

// =====================================
// GET NEWS ID
// =====================================

function getMCNewsID(entry, sourceName) {

    return sourceName + ":" + String(
        entry.id ||
        entry.readMoreLink ||
        entry.url ||
        `${entry.title || "Minecraft"}-${entry.date || entry.version || ""}`
    );
}

// =====================================
// GET NEWS IMAGE
// =====================================

function getMCNewsImage(entry) {

    const image =
        entry.newsPageImage ||
        entry.playPageImage ||
        entry.image ||
        entry.imageUrl;

    let imageURL = null;

    if (typeof image === "string") {
        imageURL = image;
    } else if (image && image.url) {
        imageURL = image.url;
    }

    if (!imageURL) return null;

    if (imageURL.startsWith("http")) {
        return imageURL;
    }

    return "https://launchercontent.mojang.com/" +
        imageURL.replace(/^\/+/, "");
}

// =====================================
// GET NEWS LINK
// =====================================

function getMCNewsLink(entry) {

    const link =
        entry.readMoreLink ||
        entry.url ||
        entry.link;

    if (!link) return null;

    if (link.startsWith("http")) {
        return link;
    }

    return "https://www.minecraft.net/" +
        link.replace(/^\/+/, "");
}

// =====================================
// PUBLISH MINECRAFT NEWS
// =====================================

async function postMCNews(entry, sourceName, type = "news") {

    const channel = await client.channels.fetch(
        MC_NEWS_CHANNEL_ID
    );

    if (!channel || !channel.isTextBased()) {
        throw new Error("Minecraft news channel unavailable");
    }

    const title = String(
        entry.title ||
        entry.name ||
        entry.version ||
        "Minecraft Update"
    );

    const description = String(
        entry.text ||
        entry.description ||
        entry.summary ||
        "صدر تحديث جديد من Minecraft!"
    );

    const embed = new EmbedBuilder()
        .setColor(
            type === "version"
                ? "#5865F2"
                : "#36B34A"
        )
        .setAuthor({
            name: "S7 SYSTEM • MINECRAFT NEWS"
        })
        .setTitle(
            (type === "version" ? "🆕 " : "⛏️ ") +
            title.slice(0, 240)
        )
        .setDescription(
            description.slice(0, 3900)
        )
        .addFields({
            name: "📡 المصدر",
            value: sourceName,
            inline: true
        })
        .setFooter({
            text: "MINECRAFT OFFICIAL UPDATES"
        })
        .setTimestamp();

    const image = getMCNewsImage(entry);

    if (image) {
        embed.setImage(image);
    }

    const link = getMCNewsLink(entry);

    const components = [];

    if (link) {
        components.push({
            type: 1,
            components: [
                {
                    type: 2,
                    style: 5,
                    label: "اقرأ التفاصيل",
                    url: link
                }
            ]
        });
    }

    await channel.send({
        embeds: [embed],
        components,
        allowedMentions: {
            parse: []
        }
    });
}

// =====================================
// EXTRACT SOURCE ENTRIES
// =====================================

function extractMCEntries(data) {

    if (Array.isArray(data)) {
        return data;
    }

    if (Array.isArray(data.entries)) {
        return data.entries;
    }

    if (Array.isArray(data.articles)) {
        return data.articles;
    }

    if (Array.isArray(data.news)) {
        return data.news;
    }

    return [];
}

// =====================================
// CHECK NEWS SOURCES
// =====================================

async function checkMCNewsSources() {

    for (const source of MC_SOURCES) {

        try {
            console.log(
                `⛏️ Checking ${source.name}...`
            );

            const data = await fetchMCJSON(source.url);

            const entries = extractMCEntries(data);

            if (!entries.length) {
                console.log(
                    `ℹ️ No entries found in ${source.name}`
                );
                continue;
            }

            // FIRST INITIALIZATION
            if (!mcNewsData.initialized) {

                for (const entry of entries) {
                    mcNewsData.seen.push(
                        getMCNewsID(entry, source.name)
                    );
                }

                mcNewsData.seen =
                    mcNewsData.seen.slice(-500);

                console.log(
                    `✅ Initialized ${source.name}`
                );

                continue;
            }

            const newEntries = entries
                .filter(entry => {
                    const id = getMCNewsID(
                        entry,
                        source.name
                    );

                    return !mcNewsData.seen.includes(id);
                })
                .reverse();

            console.log(
                `📰 ${source.name}: ${newEntries.length} new entries`
            );

            for (const entry of newEntries) {

                const newsID = getMCNewsID(
                    entry,
                    source.name
                );

                try {

                    await postMCNews(
                        entry,
                        source.name,
                        source.type
                    );

                    mcNewsData.seen.push(newsID);

                    mcNewsData.seen =
                        mcNewsData.seen.slice(-500);

                    saveMCNews();

                    console.log(
                        `✅ Published: ${entry.title || entry.version}`
                    );

                } catch (error) {

                    console.error(
                        `${source.name} publish error:`,
                        error.message
                    );
                }
            }

        } catch (error) {

            console.error(
                `${source.name} API error:`,
                error.message
            );
        }
    }

    if (!mcNewsData.initialized) {
        mcNewsData.initialized = true;
        saveMCNews();
    }
}

// =====================================
// CHECK JAVA RELEASES AND SNAPSHOTS
// =====================================

async function checkMCVersions() {

    try {

        console.log("🔍 Checking Minecraft Java versions...");

        const data = await fetchMCJSON(
            MC_VERSION_API
        );

        const latestRelease =
            data.latest?.release || null;

        const latestSnapshot =
            data.latest?.snapshot || null;

        if (!latestRelease && !latestSnapshot) {
            throw new Error("Version manifest is invalid");
        }

        // FIRST RUN: SAVE CURRENT VERSIONS
        if (!mcNewsData.latestRelease) {

            mcNewsData.latestRelease = latestRelease;
            mcNewsData.latestSnapshot = latestSnapshot;

            saveMCNews();

            console.log(
                "✅ Java versions initialized"
            );

            return;
        }

        // NEW RELEASE
        if (
            latestRelease &&
            latestRelease !== mcNewsData.latestRelease
        ) {

            await postMCNews(
                {
                    title: `Minecraft Java Release ${latestRelease}`,
                    text:
                        `🆕 صدر إصدار Minecraft Java جديد!\n\n` +
                        `الإصدار: **${latestRelease}**\n\n` +
                        "تابع الموقع الرسمي لمعرفة تفاصيل التحديث."
                },
                "Minecraft Java Version",
                "version"
            );

            mcNewsData.latestRelease = latestRelease;

            saveMCNews();

            console.log(
                "🆕 New Java release:",
                latestRelease
            );
        }

        // NEW SNAPSHOT
        if (
            latestSnapshot &&
            latestSnapshot !== mcNewsData.latestSnapshot
        ) {

            await postMCNews(
                {
                    title: `Minecraft Java Snapshot ${latestSnapshot}`,
                    text:
                        `🧪 تم إصدار Minecraft Java Snapshot جديد!\n\n` +
                        `الإصدار: **${latestSnapshot}**\n\n` +
                        "هذا إصدار تجريبي من Minecraft Java."
                },
                "Minecraft Java Snapshot",
                "version"
            );

            mcNewsData.latestSnapshot = latestSnapshot;

            saveMCNews();

            console.log(
                "🧪 New Java snapshot:",
                latestSnapshot
            );
        }

    } catch (error) {

        console.error(
            "Minecraft versions error:",
            error.message
        );
    }
}

// =====================================
// MAIN MINECRAFT CHECK
// =====================================

async function checkMinecraftNews() {

    if (mcNewsChecking) return;

    mcNewsChecking = true;

    try {

        console.log(
            "================================"
        );

        console.log(
            "⛏️ S7 MINECRAFT NEWS CHECKING"
        );

        await checkMCNewsSources();

        await checkMCVersions();

        console.log(
            "✅ Minecraft check completed"
        );

        console.log(
            "================================"
        );

    } catch (error) {

        console.error(
            "Minecraft system error:",
            error.message
        );

    } finally {

        mcNewsChecking = false;
    }
}

// =====================================
// BOT READY
// =====================================

client.once("ready", async () => {

    console.log(
        `S7 SYSTEM ONLINE: ${client.user.tag}`
    );

    client.user.setActivity(
        "MINECRAFT NEWS",
        {
            type: ActivityType.Watching
        }
    );

    // SEASON SYSTEM

    await updateSeason();

    setInterval(
        updateSeason,
        15000
    );

    // MINECRAFT NEWS SYSTEM

    await checkMinecraftNews();

    setInterval(
        checkMinecraftNews,
        MC_NEWS_INTERVAL
    );

    console.log("================================");
    console.log("S7 MINECRAFT NEWS ENGINE ONLINE");
    console.log("NEWS CHANNEL:", MC_NEWS_CHANNEL_ID);
    console.log("CHECK INTERVAL: 5 MINUTES");
    console.log("SOURCES: NEWS / JAVA / BEDROCK");
    console.log("VERSION TRACKING: RELEASE / SNAPSHOT");
    console.log("================================");

});

// =====================================
// COMMANDS
// =====================================

client.on("messageCreate", async message => {

    if (message.author.bot || !message.guild) return;

    if (!message.content.startsWith("!")) return;

    const args = message.content
        .slice(1)
        .trim()
        .split(/\s+/);

    const command = args.shift().toLowerCase();

    // =====================================
    // SAY COMMAND
    // =====================================

    if (command === "say") {

        if (!message.member.permissions.has("Administrator")) {
            return message.reply(
                "❌ هذا الأمر للإدارة فقط."
            );
        }

        const match = message.content.match(
            /^!say\s+<#(\d+)>\s+([\s\S]+)$/i
        );

        if (!match) {
            return message.reply(
                "❌ الاستخدام الصحيح:\n`!say #الروم الرسالة`"
            );
        }

        const channelId = match[1];
        const text = match[2].trim();

        const targetChannel =
            message.guild.channels.cache.get(channelId);

        if (!targetChannel || !targetChannel.isTextBased()) {
            return message.reply(
                "❌ الروم المحدد غير صالح."
            );
        }

        try {

            await targetChannel.send({
                content: text,
                allowedMentions: {
                    parse: []
                }
            });

            await message.delete().catch(() => {});

        } catch (error) {

            console.error("SAY ERROR:", error);

            return message.reply(
                "❌ تعذر إرسال الرسالة."
            );
        }

        return;
    }

    // =====================================
    // HELP COMMAND
    // =====================================

    if (command === "الاوامر") {

        return message.reply(

            "🎵 **S7 SYSTEM**\n\n" +

            "`!تشغيل` تشغيل الموسيقى أو رفع أغنية جديدة\n" +
            "`!تكرار` تشغيل التكرار\n" +
            "`!الغاء_التكرار` إلغاء التكرار\n" +
            "`!رجوع` الرجوع 5 ثوانٍ ⏪\n" +
            "`!تقديم` التقديم 5 ثوانٍ ⏩\n" +
            "`!ايقاف` إيقاف الموسيقى\n" +
            "`!مغادرة` مغادرة الروم\n" +
            "`!say #الروم الرسالة` إرسال رسالة في روم محدد\n\n" +

            "🦸 **SEASON 5**\n" +
            "`!بدءالسيزون` تشغيل عداد الموسم\n\n" +

            "⛏️ **MINECRAFT NEWS**\n" +
            "نشر أخبار Minecraft وتحديثات Java وBedrock تلقائياً كل 5 دقائق."

        );
    }

    // =====================================
    // START SEASON
    // =====================================

    if (command === "بدءالسيزون") {
        return startSeason(message);
    }

    // =====================================
    // PLAY MUSIC + M4A UPLOAD
    // =====================================

    if (command === "تشغيل") {

        const voiceChannel =
            message.member.voice.channel;

        if (!voiceChannel) {
            return message.reply(
                "❌ ادخل روم صوتي أولاً."
            );
        }

        const attachment =
            message.attachments.first();

        try {

            if (attachment) {

                if (!message.member.permissions.has("Administrator")) {
                    return message.reply(
                        "❌ رفع الأغاني للإدارة فقط."
                    );
                }

                if (!attachment.name.toLowerCase().endsWith(".m4a")) {
                    return message.reply(
                        "❌ يجب أن يكون الملف بصيغة M4A."
                    );
                }

                if (attachment.size > 25 * 1024 * 1024) {
                    return message.reply(
                        "❌ حجم الملف أكبر من 25MB."
                    );
                }

                const response = await fetch(
                    attachment.url
                );

                if (!response.ok) {
                    return message.reply(
                        "❌ تعذر تحميل الملف."
                    );
                }

                const buffer = Buffer.from(
                    await response.arrayBuffer()
                );

                const tempPath = audioPath + ".tmp";

                fs.writeFileSync(tempPath, buffer);

                fs.renameSync(tempPath, audioPath);
            }

            if (!fs.existsSync(audioPath)) {
                return message.reply(
                    "❌ لا توجد أغنية محفوظة. أرفق ملف M4A مع الأمر."
                );
            }

            loop = false;
            isPlaying = false;
            currentPosition = 0;

            stopFFmpeg();

            if (player) {
                player.stop();
                player = null;
            }

            if (connection) {
                connection.destroy();
                connection = null;
            }

            connection = joinVoiceChannel({
                channelId: voiceChannel.id,
                guildId: message.guild.id,
                adapterCreator: message.guild.voiceAdapterAdapterCreator ||
                    message.guild.voiceAdapterCreator,
                selfDeaf: true
            });

            await entersState(
                connection,
                VoiceConnectionStatus.Ready,
                30000
            );

            player = createAudioPlayer();

            connection.subscribe(player);

            player.on(
                AudioPlayerStatus.Idle,
                () => {

                    isPlaying = false;

                    stopFFmpeg();

                    if (loop && connection && player) {

                        setTimeout(() => {

                            if (loop && connection && player) {
                                playMusic(0);
                            }

                        }, 500);
                    }
                }
            );

            player.on("error", error => {

                console.error("Player error:", error);

                isPlaying = false;

                stopFFmpeg();
            });

            playMusic(0);

            return message.reply(
                attachment
                    ? "🎵 تم حفظ الأغنية الجديدة وتشغيلها!"
                    : "🎵 بدأ تشغيل آخر أغنية محفوظة!"
            );

        } catch (error) {

            console.error("Music error:", error);

            return message.reply(
                "❌ حدث خطأ أثناء تحميل الأغنية أو تشغيلها."
            );
        }
    }

    // =====================================
    // LOOP ON
    // =====================================

    if (command === "تكرار") {

        if (!player || !isPlaying) {
            return message.reply(
                "❌ شغّل الموسيقى أولاً."
            );
        }

        if (loop) {
            return message.reply(
                "🔁 التكرار مفعّل بالفعل."
            );
        }

        loop = true;

        return message.reply(
            "🔁 تم تفعيل التكرار المستمر."
        );
    }

    // =====================================
    // LOOP OFF
    // =====================================

    if (command === "الغاء_التكرار") {

        if (!loop) {
            return message.reply(
                "➡️ التكرار غير مفعّل أصلاً."
            );
        }

        loop = false;

        return message.reply(
            "✅ تم إلغاء التكرار بنجاح!"
        );
    }

    // =====================================
    // BACKWARD 5 SECONDS
    // =====================================

    if (command === "رجوع") {

        if (!player || !isPlaying) {
            return message.reply(
                "❌ شغّل الموسيقى أولاً."
            );
        }

        const newPosition = Math.max(
            0,
            getCurrentPosition() - 5
        );

        playMusic(newPosition);

        return message.reply(
            "⏪ تم الرجوع 5 ثوانٍ."
        );
    }

    // =====================================
    // FORWARD 5 SECONDS
    // =====================================

    if (command === "تقديم") {

        if (!player || !isPlaying) {
            return message.reply(
                "❌ شغّل الموسيقى أولاً."
            );
        }

        const newPosition =
            getCurrentPosition() + 5;

        playMusic(newPosition);

        return message.reply(
            "⏩ تم التقديم 5 ثوانٍ."
        );
    }

    // =====================================
    // STOP MUSIC
    // =====================================

    if (command === "ايقاف") {

        loop = false;
        isPlaying = false;
        currentPosition = 0;

        if (player) {
            player.stop();
        }

        stopFFmpeg();

        return message.reply(
            "⏹️ تم إيقاف الموسيقى."
        );
    }

    // =====================================
    // LEAVE VOICE
    // =====================================

    if (command === "مغادرة") {

        loop = false;
        isPlaying = false;
        currentPosition = 0;

        if (player) {
            player.stop();
            player = null;
        }

        stopFFmpeg();

        if (connection) {
            connection.destroy();
            connection = null;
        }

        return message.reply(
            "👋 غادرت الروم الصوتي."
        );
    }

});

// =====================================
// LOGIN
// =====================================

if (!process.env.TOKEN) {

    console.error(
        "❌ TOKEN NOT FOUND IN .env"
    );

    process.exit(1);
}

client.login(process.env.TOKEN);
