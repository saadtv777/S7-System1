import { Client, Events, GatewayIntentBits, MessageFlags } from 'discord.js';
import { commands } from './commands.js';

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
