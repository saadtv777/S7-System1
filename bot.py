import os
import random
import time
from datetime import timedelta

import discord
from discord import app_commands
from discord.ext import commands, tasks
from dotenv import load_dotenv

from levels import LevelDB, level_from_xp

load_dotenv()

CHAT_XP = (15, 25)     # نقاط كل رسالة (عشوائي)
CHAT_COOLDOWN = 60     # ثانية بين كل رسالتين محسوبة
VOICE_XP = 10          # نقاط كل دقيقة مايك
NAMES = {"chat": "الشات 💬", "voice": "المايك 🎙️"}
KIND_CHOICES = [
    app_commands.Choice(name="شات", value="chat"),
    app_commands.Choice(name="مايك", value="voice"),
]

# قاعدة البيانات بجنب ملف البوت، من أي مكان شغلته
DB_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "levels.db")
db = LevelDB(os.getenv("DB_PATH", DB_FILE))
last_message: dict[tuple[int, int], float] = {}

intents = discord.Intents.default()
intents.members = True


class LevelBot(commands.Bot):
    async def setup_hook(self):
        voice_loop.start()
        await self.tree.sync()


bot = LevelBot(command_prefix=commands.when_mentioned, intents=intents)


async def announce(channel, member, kind, level):
    try:
        await channel.send(f"🎉 {member.mention} وصلت لفل **{level}** في {NAMES[kind]}")
    except discord.HTTPException:
        pass  # البوت ما عنده صلاحية يكتب هنا


@bot.event
async def on_ready():
    print(f"شغال: {bot.user}")


@bot.event
async def on_message(message: discord.Message):
    if message.author.bot or message.guild is None:
        return
    key = (message.guild.id, message.author.id)
    now = time.monotonic()
    if now - last_message.get(key, float("-inf")) < CHAT_COOLDOWN:
        return
    last_message[key] = now
    level = db.add_xp(*key, "chat", random.randint(*CHAT_XP))
    if level:
        await announce(message.channel, message.author, "chat", level)


@tasks.loop(minutes=1)
async def voice_loop():
    for guild in bot.guilds:
        for channel in guild.voice_channels:
            if channel == guild.afk_channel:
                continue
            # ما تنحسب لمن هو لحاله أو مسكر السماعة أو المايك
            active = [
                m for m in channel.members
                if not m.bot and m.voice
                and not (m.voice.self_deaf or m.voice.deaf
                         or m.voice.self_mute or m.voice.mute)
            ]
            if len(active) < 2:
                continue
            for member in active:
                level = db.add_xp(guild.id, member.id, "voice", VOICE_XP)
                if level:
                    await announce(channel, member, "voice", level)


@voice_loop.before_loop
async def before_voice_loop():
    await bot.wait_until_ready()


# ───────────── أوامر الأعضاء ─────────────

@bot.tree.command(name="لفل", description="يعرض لفلك أو لفل عضو")
@app_commands.rename(member="العضو")
@app_commands.guild_only()
async def rank(interaction: discord.Interaction, member: discord.Member | None = None):
    member = member or interaction.user
    embed = discord.Embed(title=f"لفل {member.display_name}", color=discord.Color.blurple())
    embed.set_thumbnail(url=member.display_avatar.url)
    for kind, title in NAMES.items():
        xp = db.get_xp(interaction.guild_id, member.id, kind)
        level, current, needed = level_from_xp(xp)
        embed.add_field(name=title, value=f"لفل **{level}**\n{current}/{needed} XP")
    await interaction.response.send_message(embed=embed)


@bot.tree.command(name="توب", description="أعلى 5 في الشات والمايك")
@app_commands.guild_only()
async def top(interaction: discord.Interaction):
    embed = discord.Embed(title="🏆 أعلى 5", color=discord.Color.gold())
    for kind, title in NAMES.items():
        lines = [
            f"**{i}.** <@{user_id}> — لفل {level_from_xp(xp)[0]} ({xp} XP)"
            for i, (user_id, xp) in enumerate(db.top(interaction.guild_id, kind), 1)
        ]
        embed.add_field(name=title, value="\n".join(lines) or "لا يوجد أحد للحين", inline=False)
    await interaction.response.send_message(embed=embed)


# ───────────── أوامر الأدمن ─────────────

def admin_only(**perms):
    """يخفي الأمر عن غير المصرح لهم ويتحقق من الصلاحية وقت التنفيذ."""
    def decorator(func):
        func = app_commands.guild_only()(func)
        func = app_commands.default_permissions(**perms)(func)
        return app_commands.checks.has_permissions(**perms)(func)
    return decorator


def hierarchy_error(interaction: discord.Interaction, target) -> str | None:
    guild = interaction.guild
    if target.id in (interaction.user.id, guild.owner_id, bot.user.id):
        return "ما تقدر تطبق هذا على نفسك أو على المالك أو على البوت."
    if isinstance(target, discord.Member):
        if interaction.user.id != guild.owner_id and target.top_role >= interaction.user.top_role:
            return "رتبة العضو مساوية لرتبتك أو أعلى."
        if target.top_role >= guild.me.top_role:
            return "ارفع رتبة البوت فوق رتبة العضو."
    return None


@bot.tree.command(name="زيادة_لفل", description="يزيد لفل عضو")
@app_commands.rename(member="العضو", kind="النوع", amount="العدد")
@app_commands.choices(kind=KIND_CHOICES)
@admin_only(administrator=True)
async def add_level(interaction: discord.Interaction, member: discord.Member,
                    kind: app_commands.Choice[str], amount: app_commands.Range[int, 1, 500]):
    new = db.change_level(interaction.guild_id, member.id, kind.value, amount)
    await interaction.response.send_message(
        f"✅ صار لفل {member.mention} في {NAMES[kind.value]}: **{new}**")


@bot.tree.command(name="تنقيص_لفل", description="ينقص لفل عضو")
@app_commands.rename(member="العضو", kind="النوع", amount="العدد")
@app_commands.choices(kind=KIND_CHOICES)
@admin_only(administrator=True)
async def remove_level(interaction: discord.Interaction, member: discord.Member,
                       kind: app_commands.Choice[str], amount: app_commands.Range[int, 1, 500]):
    new = db.change_level(interaction.guild_id, member.id, kind.value, -amount)
    await interaction.response.send_message(
        f"✅ صار لفل {member.mention} في {NAMES[kind.value]}: **{new}**")


@bot.tree.command(name="تصفير_لفل", description="يصفر لفل عضو (شات ومايك)")
@app_commands.rename(member="العضو")
@admin_only(administrator=True)
async def reset_level(interaction: discord.Interaction, member: discord.Member):
    for kind in NAMES:
        db.set_xp(interaction.guild_id, member.id, kind, 0)
    await interaction.response.send_message(f"✅ تم تصفير لفل {member.mention}")


@bot.tree.command(name="تصفير_الكل", description="يصفر لفلات السيرفر كله")
@app_commands.rename(confirm="تأكيد")
@app_commands.describe(confirm="اكتب: نعم")
@admin_only(administrator=True)
async def reset_all(interaction: discord.Interaction, confirm: str):
    if confirm.strip() != "نعم":
        await interaction.response.send_message("ألغيت العملية.", ephemeral=True)
        return
    db.reset_all(interaction.guild_id)
    await interaction.response.send_message("✅ تم تصفير لفلات السيرفر كله.")


@bot.tree.command(name="تايم", description="تايم أوت لعضو")
@app_commands.rename(member="العضو", minutes="الدقائق", reason="السبب")
@admin_only(moderate_members=True)
async def timeout(interaction: discord.Interaction, member: discord.Member,
                  minutes: app_commands.Range[int, 1, 40320], reason: str = "بدون سبب"):
    if error := hierarchy_error(interaction, member):
        await interaction.response.send_message(error, ephemeral=True)
        return
    await member.timeout(timedelta(minutes=minutes), reason=f"{interaction.user}: {reason}")
    await interaction.response.send_message(
        f"⏳ {member.mention} أخذ تايم {minutes} دقيقة. السبب: {reason}")


@bot.tree.command(name="فك_تايم", description="يفك التايم عن عضو")
@app_commands.rename(member="العضو")
@admin_only(moderate_members=True)
async def untimeout(interaction: discord.Interaction, member: discord.Member):
    if error := hierarchy_error(interaction, member):
        await interaction.response.send_message(error, ephemeral=True)
        return
    await member.timeout(None, reason=str(interaction.user))
    await interaction.response.send_message(f"✅ انفك التايم عن {member.mention}")


@bot.tree.command(name="باند", description="يحظر عضو")
@app_commands.rename(user="العضو", reason="السبب")
@admin_only(ban_members=True)
async def ban(interaction: discord.Interaction, user: discord.User, reason: str = "بدون سبب"):
    target = interaction.guild.get_member(user.id) or user
    if error := hierarchy_error(interaction, target):
        await interaction.response.send_message(error, ephemeral=True)
        return
    await interaction.guild.ban(target, reason=f"{interaction.user}: {reason}",
                                delete_message_seconds=0)
    await interaction.response.send_message(f"🔨 تم حظر {user.mention}. السبب: {reason}")


@bot.tree.command(name="فك_باند", description="يفك الحظر بالآيدي")
@app_commands.rename(user_id="الايدي")
@admin_only(ban_members=True)
async def unban(interaction: discord.Interaction, user_id: str):
    if not user_id.isdecimal():
        await interaction.response.send_message("اكتب آيدي صحيح (أرقام فقط).", ephemeral=True)
        return
    try:
        await interaction.guild.unban(discord.Object(id=int(user_id)),
                                      reason=str(interaction.user))
    except discord.NotFound:
        await interaction.response.send_message("هذا الشخص مو محظور.", ephemeral=True)
        return
    await interaction.response.send_message(f"✅ انفك الحظر عن <@{user_id}>")


@bot.tree.error
async def on_app_error(interaction: discord.Interaction, error: app_commands.AppCommandError):
    if isinstance(error, app_commands.MissingPermissions):
        text = "ما عندك صلاحية لهذا الأمر."
    elif isinstance(getattr(error, "original", None), discord.Forbidden):
        text = "البوت ما عنده صلاحية كافية. تأكد من صلاحياته وترتيب رتبته."
    else:
        text = "صار خطأ، شوف الكونسول."
        print(repr(error))
    if interaction.response.
