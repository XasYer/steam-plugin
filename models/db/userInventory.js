import * as db from './base.js'
import { row } from './rows.js'

export async function set (steamId, appids) {
  const now = new Date()
  const result = await db.get(`INSERT INTO userInventory (steamId, appids, createdAt, updatedAt) VALUES (?, ?, ?, ?)
    ON CONFLICT(steamId) DO UPDATE SET appids = excluded.appids, updatedAt = excluded.updatedAt
    RETURNING *`, [String(steamId), JSON.stringify(appids), now, now])
  return row({ ...result, appids: JSON.parse(result.appids) })
}

export async function get (steamId) {
  const entry = await db.get('SELECT appids FROM userInventory WHERE steamId = ?', [String(steamId)])
  return entry && JSON.parse(entry.appids)
}
