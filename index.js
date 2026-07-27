require('dotenv').config();
const { Client, GatewayIntentBits, EmbedBuilder, AttachmentBuilder } = require('discord.js');
const db = require('./database');

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

const BRAND_COLOR = 0x1a2b45;
const WIN_COLOR = 0x0e7c86;
const LOSS_COLOR = 0xb03a2e;

client.once('clientReady', () => {
  console.log(`Logged in as ${client.user.tag}`);
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'journal') return;

  const guildId = interaction.guildId;
  const userId = interaction.user.id;
  const sub = interaction.options.getSubcommand();

  try {
    if (sub === 'add') {
      await handleAdd(interaction, guildId, userId);
    } else if (sub === 'view') {
      await handleView(interaction, guildId, userId);
    } else if (sub === 'stats') {
      await handleStats(interaction, guildId, userId);
    } else if (sub === 'delete') {
      await handleDelete(interaction, guildId, userId);
    } else if (sub === 'export') {
      await handleExport(interaction, guildId, userId);
    }
  } catch (err) {
    console.error('Journal command error:', err);
    const payload = { content: 'Something went wrong handling that command. Please try again.', ephemeral: true };
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(payload);
    } else {
      await interaction.reply(payload);
    }
  }
});

async function handleAdd(interaction, guildId, userId) {
  const symbol = interaction.options.getString('symbol');
  const direction = interaction.options.getString('direction');
  const entryPrice = interaction.options.getNumber('entry');
  const exitPrice = interaction.options.getNumber('exit');
  const size = interaction.options.getNumber('size');
  const notes = interaction.options.getString('notes');

  if (size <= 0) {
    return interaction.reply({ content: 'Size must be greater than 0.', ephemeral: true });
  }

  const id = db.addTrade({ guildId, userId, symbol, direction, entryPrice, exitPrice, size, notes });
  const trade = db.getTrade(id, guildId, userId);

  const embed = buildTradeEmbed(trade, 'Trade logged');
  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleView(interaction, guildId, userId) {
  const count = interaction.options.getInteger('count') ?? 10;
  const trades = db.listRecentTrades(guildId, userId, Math.min(count, 25));

  if (trades.length === 0) {
    return interaction.reply({ content: "You haven't logged any trades yet. Use `/journal add` to start.", ephemeral: true });
  }

  const embed = new EmbedBuilder()
    .setColor(BRAND_COLOR)
    .setTitle(`${interaction.user.username}'s Trade Journal`)
    .setDescription(`Showing your ${trades.length} most recent ${trades.length === 1 ? 'entry' : 'entries'}`)
    .setFooter({ text: 'DePina Trading Co. — Precision over prediction' });

  for (const t of trades) {
    embed.addFields({
      name: `#${t.id} — ${t.symbol} (${t.direction.toUpperCase()})`,
      value: formatTradeLine(t),
    });
  }

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleStats(interaction, guildId, userId) {
  const s = db.getStats(guildId, userId);

  if (s.total_trades === 0) {
    return interaction.reply({ content: "You haven't logged any trades yet. Use `/journal add` to start.", ephemeral: true });
  }

  const closedTrades = s.total_trades - s.open_trades;
  const winRate = closedTrades > 0 ? ((s.wins / closedTrades) * 100).toFixed(1) : '0.0';
  const pnlColor = s.total_pnl > 0 ? WIN_COLOR : s.total_pnl < 0 ? LOSS_COLOR : BRAND_COLOR;

  const embed = new EmbedBuilder()
    .setColor(pnlColor)
    .setTitle(`${interaction.user.username}'s Performance Summary`)
    .addFields(
      { name: 'Total Trades', value: `${s.total_trades}`, inline: true },
      { name: 'Open', value: `${s.open_trades}`, inline: true },
      { name: 'Closed', value: `${closedTrades}`, inline: true },
      { name: 'Win Rate', value: `${winRate}%`, inline: true },
      { name: 'Wins / Losses', value: `${s.wins} / ${s.losses}`, inline: true },
      { name: 'Total P&L', value: formatMoney(s.total_pnl), inline: true },
      { name: 'Avg Win', value: formatMoney(s.avg_win || 0), inline: true },
      { name: 'Avg Loss', value: formatMoney(s.avg_loss || 0), inline: true },
    )
    .setFooter({ text: 'DePina Trading Co. — Precision over prediction' });

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleDelete(interaction, guildId, userId) {
  const id = interaction.options.getInteger('id');
  const trade = db.getTrade(id, guildId, userId);

  if (!trade) {
    return interaction.reply({ content: `No trade #${id} found in your journal.`, ephemeral: true });
  }

  db.deleteTrade(id, guildId, userId);
  await interaction.reply({ content: `Deleted trade #${id} (${trade.symbol}).`, ephemeral: true });
}

async function handleExport(interaction, guildId, userId) {
  const trades = db.listAllTrades(guildId, userId);

  if (trades.length === 0) {
    return interaction.reply({ content: "You haven't logged any trades yet. Use `/journal add` to start.", ephemeral: true });
  }

  const header = 'id,created_at,symbol,direction,entry_price,exit_price,size,pnl,notes\n';
  const rows = trades.map(t => {
    const notesEscaped = t.notes ? `"${t.notes.replace(/"/g, '""')}"` : '';
    return [t.id, t.created_at, t.symbol, t.direction, t.entry_price, t.exit_price ?? '', t.size, t.pnl ?? '', notesEscaped].join(',');
  });
  const csv = header + rows.join('\n');

  const buffer = Buffer.from(csv, 'utf-8');
  const attachment = new AttachmentBuilder(buffer, { name: `${interaction.user.username}-trade-journal.csv` });

  await interaction.reply({ content: 'Here is your full trade journal export.', files: [attachment], ephemeral: true });
}

function buildTradeEmbed(t, title) {
  const color = t.pnl > 0 ? WIN_COLOR : t.pnl < 0 ? LOSS_COLOR : BRAND_COLOR;
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(`${title}: #${t.id} ${t.symbol} (${t.direction.toUpperCase()})`)
    .setDescription(formatTradeLine(t))
    .setFooter({ text: 'DePina Trading Co. — Precision over prediction' });
}

function formatTradeLine(t) {
  const exitStr = t.exit_price !== null ? t.exit_price : 'open';
  const pnlStr = t.pnl !== null ? formatMoney(t.pnl) : '—';
  let line = `Entry: ${t.entry_price} → Exit: ${exitStr} | Size: ${t.size} | P&L: ${pnlStr}`;
  if (t.notes) line += `\nNotes: ${t.notes}`;
  return line;
}

function formatMoney(value) {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}`;
}

client.login(process.env.DISCORD_TOKEN);
