// =====================================
// S7 MINECRAFT NEWS ENGINE
// =====================================

const MC_NEWS_CHANNEL_ID = "1583601463865643053";

const MC_NEWS_API =
    "https://launchercontent.mojang.com/news.json";

const MC_NEWS_FILE = path.join(
    __dirname,
    "minecraft_news.json"
);

const MC_NEWS_INTERVAL = 5 * 60 * 1000;

let mcNewsData = {
    seen: [],
    initialized: false
};

// تحميل سجل الأخبار
if (fs.existsSync(MC_NEWS_FILE)) {
    try {
        mcNewsData = JSON.parse(
            fs.readFileSync(MC_NEWS_FILE, "utf8")
        );
    } catch (error) {
        console.error("Minecraft news data error:", error);
    }
}

function saveMCNews() {
    fs.writeFileSync(
        MC_NEWS_FILE,
        JSON.stringify(mcNewsData, null, 2)
    );
}

function getNewsID(entry) {
    return String(
        entry.id ||
        entry.readMoreLink ||
        `${entry.title}-${entry.date}`
    );
}

function getNewsImage(entry) {
    const image =
        entry.newsPageImage ||
        entry.playPageImage ||
        entry.image;

    if (typeof image === "string") {
        return image.startsWith("http")
            ? image
            : "https://launchercontent.mojang.com" + image;
    }

    if (image && image.url) {
        return image.url.startsWith("http")
            ? image.url
            : "https://launchercontent.mojang.com" + image.url;
    }

    return null;
}

async function postMCNews(entry) {
    const channel = await client.channels.fetch(
        MC_NEWS_CHANNEL_ID
    );

    if (!channel || !channel.isTextBased()) {
        throw new Error("Minecraft news channel not found");
    }

    const embed = new EmbedBuilder()
        .setColor("#36B34A")
        .setTitle("⛏️ MINECRAFT NEWS")
        .setDescription(
            `📰 **${entry.title || "Minecraft News"}**\n\n` +
            `${entry.text || "تم نشر خبر جديد من Mojang."}\n\n` +
            "🌍 المصدر: Mojang / Minecraft"
        )
        .setFooter({
            text: "S7 SYSTEM • MINECRAFT NEWS"
        })
        .setTimestamp();

    const image = getNewsImage(entry);

    if (image) {
        embed.setImage(image);
    }

    const link = entry.readMoreLink;

    await channel.send({
        embeds: [embed],
        components: link ? [
            {
                type: 1,
                components: [
                    {
                        type: 2,
                        style: 5,
                        label: "اقرأ الخبر كاملاً",
                        url: link.startsWith("http")
                            ? link
                            : "https://www.minecraft.net" + link
                    }
                ]
            }
        ] : []
    });
}

async function checkMinecraftNews() {
    try {
        console.log("Checking Minecraft news...");

        const response = await fetch(MC_NEWS_API);

        if (!response.ok) {
            throw new Error(
                `Minecraft API error: ${response.status}`
            );
        }

        const data = await response.json();

        if (!Array.isArray(data.entries)) {
            throw new Error("Invalid Minecraft news data");
        }

        const entries = data.entries;

        // أول تشغيل: حفظ الأخبار الحالية دون إغراق الروم
        if (!mcNewsData.initialized) {
            mcNewsData.seen = entries
                .map(getNewsID)
                .slice(0, 200);

            mcNewsData.initialized = true;

            saveMCNews();

            console.log(
                "Minecraft news initialized successfully."
            );

            return;
        }

        const newEntries = entries
            .filter(entry =>
                !mcNewsData.seen.includes(getNewsID(entry))
            )
            .reverse();

        for (const entry of newEntries) {
            await postMCNews(entry);

            mcNewsData.seen.push(getNewsID(entry));

            saveMCNews();

            console.log(
                "Minecraft news published:",
                entry.title
            );
        }

        mcNewsData.seen =
            mcNewsData.seen.slice(-200);

        saveMCNews();

    } catch (error) {
        console.error(
            "Minecraft News Error:",
            error.message
        );
    }
}
