import * as db from './base.js'
import { row } from './rows.js'

/**
 * @typedef {Object} KVColumns
 * @property {string} key 键
 * @property {string} value 值
 */

export async function get (key) {
  return row(await db.get('SELECT * FROM kv WHERE key = ?', [key]))
}

export async function set (key, value) {
  if (!key || !value) throw new Error('更新数据时，key和value不能为空')
  const now = new Date()
  return row(await db.get(`INSERT INTO kv (key, value, createdAt, updatedAt) VALUES (?, ?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt
    RETURNING *`, [key, value, now, now]))
}

export async function del (key) {
  return (await db.run('DELETE FROM kv WHERE key = ?', [key])).changes
}
