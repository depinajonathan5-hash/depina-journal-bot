# DePina Trading Co. — Trade Journal Bot

A private, per-member trade journal built right into your Discord server.
Every command reply is **ephemeral** (only visible to the person who ran it),
so each trader's entries stay private even though everyone uses the same bot.

## Commands

- `/journal add` — log a trade (symbol, long/short, entry, size, optional exit + notes)
- `/journal view` — see your most recent entries (default 10, max 25)
- `/journal stats` — win rate, total P&L, average win/loss
- `/journal delete` — remove one of your entries by ID
- `/journal export` — download your full journal as a CSV file

Data is stored per Discord user ID + server ID, so members only ever see their own trades.

---

## 1. Create the Discord application & bot

1. Go to https://discord.com/developers/applications → **New Application**
2. Name it (e.g. "DePina Journal") → **Create**
3. Left sidebar → **Bot** → **Add Bot**
4. Under **Privileged Gateway Intents**, you don't need any of the toggles for this bot — leave them off
5. Click **Reset Token** → copy it → this is your `DISCORD_TOKEN`
6. Left sidebar → **OAuth2** → **General** → copy the **Client ID** → this is your `CLIENT_ID`
7. Left sidebar → **OAuth2** → **URL Generator**:
   - Scopes: check `bot` and `applications.commands`
   - Bot Permissions: check `Send Messages`, `Use Slash Commands`, `Embed Links`, `Attach Files`
   - Copy the generated URL, open it in your browser, and invite the bot to your server
8. In Discord, right-click your server icon → **Copy Server ID** (enable Developer Mode first: User Settings → Advanced → Developer Mode) → this is your `GUILD_ID`

## 2. Get the files onto your VPS

Upload this whole folder to your VPS (via `scp`, `git`, or `sftp`), e.g.:

```bash
scp -r depina-journal-bot user@your-vps-ip:/home/user/
```

## 3. Install Node.js (if not already on the VPS)

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
node --version   # should print v20.x or later
```

## 4. Configure environment variables

```bash
cd depina-journal-bot
cp .env.example .env
nano .env   # paste in your DISCORD_TOKEN, CLIENT_ID, GUILD_ID
```

## 5. Install dependencies and register commands

```bash
npm install
npm run deploy-commands
```

You should see `Slash commands registered successfully.` — the `/journal` command
will now appear instantly in your server (guild-scoped commands show up right away,
unlike global commands which can take up to an hour).

## 6. Run the bot

**Quick test:**
```bash
npm start
```

**Keep it running permanently with pm2** (recommended for a VPS):
```bash
sudo npm install -g pm2
pm2 start index.js --name depina-journal-bot
pm2 save
pm2 startup   # follow the printed instructions to enable pm2 on server reboot
```

Useful pm2 commands:
```bash
pm2 logs depina-journal-bot   # view live logs
pm2 restart depina-journal-bot
pm2 stop depina-journal-bot
```

## Data & backups

All trade data lives in `journal.db` (SQLite) in this folder, along with two
companion files (`journal.db-shm`, `journal.db-wal`) that SQLite creates in
WAL mode — leave those in place. Back up the whole folder periodically:

```bash
cp journal.db journal.db.backup-$(date +%F)
```

## Extending it later

Some natural next steps if you want to grow this:
- A `/journal edit` command to fix a typo'd entry instead of delete + re-add
- A leaderboard command that aggregates (anonymized) win rates across members
- Auto-posting a weekly summary to a `#leaderboard` channel
- Tagging trades by setup/strategy for pattern analysis over time

Just let me know and the code can be extended.
