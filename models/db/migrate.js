// 旧频道保留原表和记录 ID，兼容直接读取旧库的管理端和按订阅 ID 记录的推送进度。
export const legacyChannels = Object.freeze({ familyInventory: 'familyInventoryPush' })

// 保持既有的表名、时间列和索引名称。启动时仅补齐缺失对象，不重建用户表或 DLC 表。
const schema = `
  CREATE TABLE IF NOT EXISTS kv (
    key TEXT NOT NULL PRIMARY KEY, value TEXT NOT NULL,
    createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL
  );
  CREATE TABLE IF NOT EXISTS user (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId TEXT NOT NULL, steamId TEXT NOT NULL UNIQUE, isBind INTEGER DEFAULT 0,
    createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL
  );
  CREATE TABLE IF NOT EXISTS game (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    appid TEXT NOT NULL, name TEXT NOT NULL, community TEXT DEFAULT '0', header TEXT DEFAULT '0',
    createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL
  );
  CREATE TABLE IF NOT EXISTS userInventory (
    steamId TEXT NOT NULL PRIMARY KEY, appids JSON DEFAULT '[]',
    createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL
  );
  CREATE TABLE IF NOT EXISTS pushState (
    key TEXT NOT NULL PRIMARY KEY, value TEXT NOT NULL, expiresAt INTEGER
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS push_state_expiry ON pushState(expiresAt) WHERE expiresAt IS NOT NULL;
  CREATE TABLE IF NOT EXISTS apiUsage (
    day TEXT NOT NULL, endpoint TEXT NOT NULL, count INTEGER NOT NULL,
    PRIMARY KEY (day, endpoint)
  ) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS push (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId TEXT NOT NULL, steamId TEXT NOT NULL, botId TEXT NOT NULL, groupId TEXT NOT NULL,
    play INTEGER DEFAULT 1, state INTEGER DEFAULT 1, inventory INTEGER DEFAULT 0, wishlist INTEGER DEFAULT 0,
    createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL
  );
  CREATE INDEX IF NOT EXISTS push_group_id_user_id_steam_id_bot_id ON push(groupId, userId, steamId, botId);
  CREATE INDEX IF NOT EXISTS push_steam_id_user_id ON push(steamId, userId);
  CREATE TABLE IF NOT EXISTS familyInventoryPush (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId TEXT NOT NULL, steamId TEXT NOT NULL, botId TEXT NOT NULL, groupId TEXT NOT NULL,
    createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL
  );
  CREATE INDEX IF NOT EXISTS family_inventory_push_group_id_user_id_steam_id_bot_id
    ON familyInventoryPush(groupId, userId, steamId, botId);
  CREATE TABLE IF NOT EXISTS extensionPush (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    channel TEXT NOT NULL, userId TEXT NOT NULL, steamId TEXT NOT NULL, botId TEXT NOT NULL, groupId TEXT NOT NULL,
    createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL,
    UNIQUE (channel, groupId, userId, steamId, botId)
  );
  CREATE INDEX IF NOT EXISTS extension_push_group_user ON extensionPush(groupId, userId);
  CREATE TABLE IF NOT EXISTS priceChangePush (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    appid TEXT NOT NULL, botId TEXT NOT NULL, groupId TEXT NOT NULL, lastTime INTEGER DEFAULT 0,
    createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL
  );
  CREATE INDEX IF NOT EXISTS price_change_push_group_id_bot_id_appid ON priceChangePush(groupId, botId, appid);
  CREATE TABLE IF NOT EXISTS userStats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId TEXT NOT NULL, groupId TEXT NOT NULL, botId TEXT NOT NULL, steamId TEXT NOT NULL,
    playTotal INTEGER NOT NULL DEFAULT 0, playTime INTEGER NOT NULL DEFAULT 0,
    onlineTotal INTEGER NOT NULL DEFAULT 0, onlineTime INTEGER NOT NULL DEFAULT 0,
    createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL
  );
  CREATE INDEX IF NOT EXISTS user_stats_group_id_user_id_bot_id_steam_id ON userStats(groupId, userId, botId, steamId);
  CREATE TABLE IF NOT EXISTS gameStats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId TEXT NOT NULL, groupId TEXT NOT NULL, botId TEXT NOT NULL, steamId TEXT NOT NULL,
    appid TEXT NOT NULL, name TEXT NOT NULL,
    playTotal INTEGER NOT NULL DEFAULT 0, playTime INTEGER NOT NULL DEFAULT 0,
    createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL
  );
  CREATE INDEX IF NOT EXISTS game_stats_group_id_user_id_bot_id_steam_id_appid
    ON gameStats(groupId, userId, botId, steamId, appid);
`

function hasAppidIndex (db) {
  return db.prepare(`SELECT 1 FROM pragma_index_list('game') AS i
    WHERE i."unique" = 1 AND i.partial = 0
      AND (SELECT COUNT(*) FROM pragma_index_info(i.name)) = 1
      AND (SELECT name FROM pragma_index_info(i.name)) = 'appid'`).get()
}

export function migrate (db) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const firstStateTable = !db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'pushState'").get()
    db.exec(schema)
    // 升级前的游玩状态没有落库。仅为原有订阅标记一次静默采样，避免批量误报上线。
    if (firstStateTable) {
      db.exec(`INSERT INTO pushState (key, value)
        SELECT DISTINCT 'steam-plugin:user-play:' || steamId, '{"initial":true}'
        FROM push WHERE play = 1 OR state = 1`)
    }
    // 旧版允许重复 AppID。只在补建唯一索引时去重，更新时间相同则保留较大的 ID。
    if (!hasAppidIndex(db)) {
      db.exec(`DELETE FROM game WHERE id IN (
        SELECT id FROM (
          SELECT id, ROW_NUMBER() OVER (PARTITION BY appid ORDER BY updatedAt DESC, id DESC) AS rn FROM game
        ) WHERE rn > 1
      );
      CREATE UNIQUE INDEX game_appid_unique ON game (appid);`)
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
