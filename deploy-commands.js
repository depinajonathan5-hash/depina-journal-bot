require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const journalCommand = new SlashCommandBuilder()
  .setName('journal')
  .setDescription('Your personal trade journal (only visible to you)')
  .addSubcommand(sub =>
    sub.setName('add')
      .setDescription('Log a new trade')
      .addStringOption(opt => opt.setName('symbol').setDescription('Ticker, e.g. ES, NQ, AAPL').setRequired(true))
      .addStringOption(opt => opt.setName('direction').setDescription('Long or short').setRequired(true)
        .addChoices({ name: 'Long', value: 'long' }, { name: 'Short', value: 'short' }))
      .addNumberOption(opt => opt.setName('entry').setDescription('Entry price').setRequired(true))
      .addNumberOption(opt => opt.setName('size').setDescription('Position size / contracts / shares').setRequired(true))
      .addNumberOption(opt => opt.setName('exit').setDescription('Exit price (leave blank if still open)').setRequired(false))
      .addStringOption(opt => opt.setName('notes').setDescription('Setup, reasoning, mistakes, lessons').setRequired(false))
  )
  .addSubcommand(sub =>
    sub.setName('view')
      .setDescription('View your recent trade entries')
      .addIntegerOption(opt => opt.setName('count').setDescription('How many entries to show (default 10)').setRequired(false))
  )
  .addSubcommand(sub =>
    sub.setName('stats')
      .setDescription('View your win rate and P&L summary')
  )
  .addSubcommand(sub =>
    sub.setName('delete')
      .setDescription('Delete one of your trade entries')
      .addIntegerOption(opt => opt.setName('id').setDescription('The trade ID (shown in /journal view)').setRequired(true))
  )
  .addSubcommand(sub =>
    sub.setName('export')
      .setDescription('Export your full journal as a CSV file')
  );

const commands = [journalCommand.toJSON()];

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log('Registering slash commands...');

    // Guild-scoped registration: commands appear instantly in your one server.
    // Switch to Routes.applicationCommands(CLIENT_ID) for global commands,
    // which work in every server the bot is in but take up to an hour to propagate.
    await rest.put(
      Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
      { body: commands },
    );

    console.log('Slash commands registered successfully.');
  } catch (error) {
    console.error(error);
  }
})();
