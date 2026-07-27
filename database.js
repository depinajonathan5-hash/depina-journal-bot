const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'journal.db'));
db.pragma('journal_mode = WAL');

// Each row belongs to one Discord user (user_id) within one server (guild_id).
// Users only ever see/edit/delete their own rows — enforced in index.js by
// always filtering queries on user_id.
db.exec(`
  CREATE TABLE IF NOT EXISTS trades (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    symbol TEXT NOT NULL,
    direction TEXT NOT NULL CHECK (direction IN ('long', 'short')),
    entry_price REAL NOT NULL,
    exit_price REAL,
    size REAL NOT NULL,
    notes TEXT,
    pnl REAL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_trades_user
  ON trades (guild_id, user_id);
`);

function calcPnl(direction, entry, exit, size) {
  if (exit === null || exit === undefined) return null;
  const diff = direction === 'long' ? (exit - entry) : (entry - exit);
  return diff * size;
}

const statements = {
  insert: db.prepare(`
    INSERT INTO trades (guild_id, user_id, symbol, direction, entry_price, exit_price, size, notes, pnl)
    VALUES (@guild_id, @user_id, @symbol, @direction, @entry_price, @exit_price, @size, @notes, @pnl)
  `),
  listRecent: db.prepare(`
    SELECT * FROM trades
    WHERE guild_id = ? AND user_id = ?
    ORDER BY created_at DESC
    LIMIT ?
  `),
  listAll: db.prepare(`
    SELECT * FROM trades
    WHERE guild_id = ? AND user_id = ?
    ORDER BY created_at ASC
  `),
  getOne: db.prepare(`
    SELECT * FROM trades WHERE id = ? AND guild_id = ? AND user_id = ?
  `),
  deleteOne: db.prepare(`
    DELETE FROM trades WHERE id = ? AND guild_id = ? AND user_id = ?
  `),
  stats: db.prepare(`
    SELECT
      COUNT(*) AS total_trades,
      SUM(CASE WHEN pnl > 0 THEN 1 ELSE 0 END) AS wins,
      SUM(CASE WHEN pnl < 0 THEN 1 ELSE 0 END) AS losses,
      SUM(CASE WHEN pnl IS NULL THEN 1 ELSE 0 END) AS open_trades,
      COALESCE(SUM(pnl), 0) AS total_pnl,
      COALESCE(AVG(CASE WHEN pnl > 0 THEN pnl END), 0) AS avg_win,
      COALESCE(AVG(CASE WHEN pnl < 0 THEN pnl END), 0) AS avg_loss
    FROM trades
    WHERE guild_id = ? AND user_id = ?
  `),
};

function addTrade({ guildId, userId, symbol, direction, entryPrice, exitPrice, size, notes }) {
  const pnl = calcPnl(direction, entryPrice, exitPrice, size);
  const info = statements.insert.run({
    guild_id: guildId,
    user_id: userId,
    symbol: symbol.toUpperCase(),
    direction,
    entry_price: entryPrice,
    exit_price: exitPrice ?? null,
    size,
    notes: notes ?? null,
    pnl,
  });
  return info.lastInsertRowid;
}

function listRecentTrades(guildId, userId, limit = 10) {
  return statements.listRecent.all(guildId, userId, limit);
}

function listAllTrades(guildId, userId) {
  return statements.listAll.all(guildId, userId);
}

function getTrade(id, guildId, userId) {
  return statements.getOne.get(id, guildId, userId);
}

function deleteTrade(id, guildId, userId) {
  const info = statements.deleteOne.run(id, guildId, userId);
  return info.changes > 0;
}

function getStats(guildId, userId) {
  return statements.stats.get(guildId, userId);
}

module.exports = {
  addTrade,
  listRecentTrades,
  listAllTrades,
  getTrade,
  deleteTrade,
  getStats,
};
