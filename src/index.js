import { Client, Events, GatewayIntentBits, MessageFlags, SlashCommandBuilder, PermissionFlagsBits as P, InteractionContextType } from 'discord.js';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const FILE = 'data/warnings.json';
const store = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};

function save() {
  mkdirSync('data', { recursive: true });
  writeFileSync(FILE, JSON.stringify(store, null, 2));
}

const key = (guildId, userId) => `${guildId}:${userId}`;
const getWarnings = (guildId, userId) => store[key(guildId, userId)] ?? [];

function addWarning(guildId, userId, warning) {
  (store[key(guildId, userId)] ??= []).push(warning);
  save();
  return store[key(guildId, userId)].length;
}

function clearWarnings(guildId, userId) {
  delete store[key(guildId, userId)];
  save();
}

function command(name, description, permission) {
  return new SlashCommandBuilder()
    .setName(name)
    .setDescription(description)
    .setDefaultMemberPermissions(permission)
    .setContexts(InteractionContextType.Guild);
}

const withUser = (c) => c.addUserOption((o) => o.setName('user').setDescription('Target user').setRequired(true));
const withReason = (c) => c.addStringOption((o) => o.setName('reason').setDescription('Reason').setMaxLength(400));

// Stops moderators from acting on themselves, the owner, or equal/higher roles.
function checkTarget(i, member) {
  const { id } = i.options.getUser('user');
  if (id === i.user.id) return 'You cannot do that to yourself.';
  if (id === i.guild.ownerId) return 'You cannot do that to the server owner.';
  if (member && i.user.id !== i.guild.ownerId &&
      member.roles.highest.comparePositionTo(i.member.roles.highest) >= 0) {
    return 'That member has an equal or higher role than you.';
  }
  return null;
}

const fetchTarget = (i) => i.guild.members.fetch(i.options.getUser('user').id).catch(() => null);
const reasonOf = (i) => i.options.getString('reason') ?? 'No reason given';
const audit = (i) => `${i.user.tag}: ${reasonOf(i)}`;

// Each run() returns { reply, log? }
const commands = [
  {
    data: withReason(withUser(command('ban', 'Ban a user', P.BanMembers))),
    async run(i) {
      const user = i.options.getUser('user');
      const member = await fetchTarget(i);
      const problem = checkTarget(i, member);
      if (problem) return { reply: problem };
      if (member && !member.bannable) return { reply: 'I cannot ban that member. Check my role position.' };
      await i.guild.members.ban(user, { reason: audit(i) });
      return { reply: `Banned ${user.tag}.`, log: `Ban: ${user} by ${i.user}. ${reasonOf(i)}` };
    },
  },
  {
    data: withReason(withUser(command('kick', 'Kick a member', P.KickMembers))),
    async run(i) {
      const member = await fetchTarget(i);
      if (!member) return { reply: 'That user is not in this server.' };
      const problem = checkTarget(i, member);
      if (problem) return { reply: problem };
      if (!member.kickable) return { reply: 'I cannot kick that member. Check my role position.' };
      await member.kick(audit(i));
      return { reply: `Kicked ${member.user.tag}.`, log: `Kick: ${member.user} by ${i.user}. ${reasonOf(i)}` };
    },
  },
  {
    data: withReason(withUser(command('timeout', 'Time out a member', P.ModerateMembers))
      .addIntegerOption((o) => o.setName('minutes').setDescription('Length in minutes')
        .setRequired(true).setMinValue(1).setMaxValue(40320))),
    async run(i) {
      const member = await fetchTarget(i);
      if (!member) return { reply: 'That user is not in this server.' };
      const problem = checkTarget(i, member);
      if (problem) return { reply: problem };
      if (!member.moderatable) return { reply: 'I cannot time out that member.' };
      const minutes = i.options.getInteger('minutes');
      await member.timeout(minutes * 60_000, audit(i));
      return { reply: `Timed out ${member.user.tag} for ${minutes} min.`, log: `Timeout (${minutes} min): ${member.user} by ${i.user}. ${reasonOf(i)}` };
    },
  },
  {
    data: withUser(command('untimeout', 'Remove a timeout', P.ModerateMembers)),
    async run(i) {
      const member = await fetchTarget(i);
      if (!member) return { reply: 'That user is not in this server.' };
      const problem = checkTarget(i, member);
      if (problem) return { reply: problem };
      if (!member.moderatable) return { reply: 'I cannot change that member.' };
      await member.timeout(null, `${i.user.tag}: timeout removed`);
      return { reply: `Removed timeout from ${member.user.tag}.`, log: `Untimeout: ${member.user} by ${i.user}` };
    },
  },
  {
    data: withReason(withUser(command('warn', 'Warn a user', P.ModerateMembers))),
    async run(i) {
      const user = i.options.getUser('user');
      const problem = checkTarget(i, await fetchTarget(i));
      if (problem) return { reply: problem };
      const count = addWarning(i.guildId, user.id, { by: i.user.id, reason: reasonOf(i), at: Date.now() });
      return { reply: `Warned ${user.tag}. Total warnings: ${count}.`, log: `Warning #${count}: ${user} by ${i.user}. ${reasonOf(i)}` };
    },
  },
  {
    data: withUser(command('warnings', "Show a user's warnings", P.ModerateMembers)),
    async run(i) {
      const user = i.options.getUser('user');
      const list = getWarnings(i.guildId, user.id);
      if (!list.length) return { reply: `${user.tag} has no warnings.` };
      const lines = list.slice(-10).map((w) => `<t:${Math.floor(w.at / 1000)}:d> by <@${w.by}>: ${w.reason.slice(0, 120)}`);
      return { reply: `${user.tag} has ${list.length} warning(s). Latest:\n${lines.join('\n')}` };
    },
  },
  {
    data: withUser(command('clearwarnings', "Clear a user's warnings", P.ModerateMembers)),
    async run(i) {
      const user = i.options.getUser('user');
      const problem = checkTarget(i, await fetchTarget(i));
      if (problem) return { reply: problem };
      clearWarnings(i.guildId, user.id);
      return { reply: `Cleared warnings for ${user.tag}.`, log: `Warnings cleared: ${user} by ${i.user}` };
    },
  },
  {
    data: command('purge', 'Delete recent messages', P.ManageMessages)
      .addIntegerOption((o) => o.setName('amount').setDescription('1 to 100')
        .setRequired(true).setMinValue(1).setMaxValue(100)),
    async run(i) {
      // Discord only bulk-deletes messages newer than 14 days.
      const deleted = await i.channel.bulkDelete(i.options.getInteger('amount'), true);
      return { reply: `Deleted ${deleted.size} message(s).`, log: `Purge: ${deleted.size} in ${i.channel} by ${i.user}` };
    },
  },
];

const { DISCORD_TOKEN, GUILD_ID, LOG_CHANNEL_ID } = process.env;
if (!DISCORD_TOKEN || !GUILD_ID) throw new Error('Set DISCORD_TOKEN and GUILD_ID in .env');

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const byName = new Map(commands.map((c) => [c.data.name, c]));
const noPings = { parse: [] };

client.once(Events.ClientReady, async (ready) => {
  await ready.application.commands.set(commands.map((c) => c.data.toJSON()), GUILD_ID);
  console.log(`Logged in as ${ready.user.tag}`);
});

async function sendLog(guild, content) {
  if (!LOG_CHANNEL_ID) return;
  try {
    const channel = await guild.channels.fetch(LOG_CHANNEL_ID);
    await channel.send({ content, allowedMentions: noPings });
  } catch (error) {
    console.error('Could not write to the log channel:', error.message);
  }
}

client.on(Events.InteractionCreate, async (i) => {
  if (!i.isChatInputCommand() || !i.inGuild()) return;
  const command = byName.get(i.commandName);
  if (!command) return;
  try {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const { reply, log } = await command.run(i);
    await i.editReply({ content: reply, allowedMentions: noPings });
    if (log) await sendLog(i.guild, log);
  } catch (error) {
    console.error(error);
    await i.editReply('Something went wrong. Check my permissions.').catch(() => {});
  }
});

client.login(DISCORD_TOKEN);
