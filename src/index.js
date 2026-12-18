import {
  Client,
  Events,
  GatewayIntentBits,
  PermissionFlagsBits,
} from 'discord.js';
import {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  entersState,
  VoiceConnectionStatus,
} from '@discordjs/voice';

const VOICE_CHANNEL_ID = '1581253376379850767';

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
});

const player = createAudioPlayer();
player.on('error', (e) => console.error('Player error:', e.message));

const commands = [
  {
    name: 'play',
    description: 'Play an audio file or direct link',
    options: [
      { type: 11, name: 'file', description: 'Audio file', required: false },
      { type: 3, name: 'url', description: 'Direct audio link', required: false },
    ],
    default_member_permissions: PermissionFlagsBits.ManageGuild.toString(),
  },
  {
    name: 'stop',
    description: 'Stop playing',
    default_member_permissions: PermissionFlagsBits.ManageGuild.toString(),
  },
];

async function connect() {
  try {
    const channel = await client.channels.fetch(VOICE_CHANNEL_ID);
    if (!channel?.isVoiceBased()) return console.error('مو روم صوتي');
    console.log(`Joining: ${channel.name} in ${channel.guild.name}`);

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
      selfDeaf: true,
    });
    connection.subscribe(player);

    connection.on(VoiceConnectionStatus.Ready, () =>
      console.log('Connected to voice channel'),
    );
    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
      } catch {
        connection.destroy();
        setTimeout(connect, 5_000);
      }
    });
    connection.on('error', (e) => console.error('Voice error:', e));
  } catch (e) {
    console.error('Could not join:', e.message);
    setTimeout(connect, 30_000);
  }
}

client.once(Events.ClientReady, async (ready) => {
  console.log(`Logged in as ${ready.user.tag}`);
  for (const guild of client.guilds.cache.values()) {
    await guild.commands.set(commands).catch((e) =>
      console.error('Commands error:', e.message),
    );
  }
  connect();
});

client.on(Events.InteractionCreate, async (i) => {
  if (!i.isChatInputCommand()) return;
  try {
    if (i.commandName === 'play') {
      const file = i.options.getAttachment('file');
      const url = file?.url ?? i.options.getString('url');
      if (!url || !/^https?:\/\//i.test(url)) {
        return i.reply({
          content: 'ارفق ملف صوت أو حط رابط مباشر',
          ephemeral: true,
        });
      }
      player.play(createAudioResource(url));
      await i.reply({ content: '▶️ بدأ التشغيل', ephemeral: true });
    } else if (i.commandName === 'stop') {
      player.stop();
      await i.reply({ content: '⏹️ تم الإيقاف', ephemeral: true });
    }
  } catch (e) {
    console.error(e);
    await i.reply({ content: 'صار خطأ', ephemeral: true }).catch(() => {});
  }
});

client.login(process.env.DISCORD_TOKEN);
