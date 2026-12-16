# S7-System1
# Discord Moderation Bot

Commands: /ban /kick /timeout /untimeout /warn /warnings /clearwarnings /purge

## Setup
1. Install Node.js 24 LTS.
2. At https://discord.com/developers/applications create an application, open **Bot**, and copy the token.
3. Under **OAuth2 > URL Generator** pick `bot` and `applications.commands`, then the permissions
   View Channels, Send Messages, Read Message History, Manage Messages, Kick Members, Ban Members,
   Moderate Members. Open the URL to invite the bot.
4. In your server, drag the bot's role above the roles it should moderate.
5. Copy `.env.example` to `.env` and fill it in (turn on Developer Mode in Discord to copy IDs).
6. Run `npm install`, then `npm start`.

Never commit `.env`. If the token leaks, reset it in the developer portal.

Warnings are saved in `data/warnings.json`, so use a host with persistent storage.
