import * as db from './base.js'
import { LruCache } from '../utils/cache.js'

// 持久化的是推送进度，内存仅用于减少重复轮询。空结果也短暂缓存，避免逐群查询冷却记录。
const memory = new LruCache(4096, 5 * 60000, 8 * 1024 * 1024)
let nextCleanup = 0

function remember (key, value, expiresAt) {
  const ttl = expiresAt == null ? memory.ttl : Math.min(memory.ttl, expiresAt - Date.now())
  memory.set(key, value, value == null ? 0 : Buffer.byteLength(value), ttl)
}

async function cleanup () {
  const now = Date.now()
  if (now < nextCleanup || db.inTransaction()) return
  nextCleanup = now + 3600000
  await db.run('DELETE FROM pushState WHERE expiresAt <= ?', [now])
}

export async function readMany (keys) {
  if (!keys.length) return []
  await cleanup()
  const cache = !db.inTransaction()
  const values = new Map()
  const missing = []
  for (const key of new Set(keys)) {
    const value = cache ? memory.get(key) : undefined
    if (value === undefined) missing.push(key)
    else values.set(key, value)
  }
  if (missing.length) {
    const rows = await db.all(`SELECT key, value, expiresAt FROM pushState
      WHERE key IN (SELECT value FROM json_each(?)) AND (expiresAt IS NULL OR expiresAt > ?)`,
    [JSON.stringify(missing), Date.now()])
    const found = new Map(rows.map(row => [row.key, row]))
    for (const key of missing) {
      const row = found.get(key)
      const value = row?.value ?? null
      if (cache) remember(key, value, row?.expiresAt)
      values.set(key, value)
    }
  }
  return keys.map(key => values.get(key))
}

export async function writeMany (entries, ttl) {
  if (!entries.length) return
  const expiresAt = ttl == null || ttl === 0 ? null : Date.now() + ttl * 1000
  if (expiresAt !== null && (!Number.isSafeInteger(expiresAt) || ttl < 0)) throw new RangeError('推送进度有效期无效')
  // 一次提交整批变更，不受 SQL 绑定参数数量限制。事务回滚时不发布未提交的状态。
  const data = Object.create(null)
  for (const [key, value] of entries) {
    if (typeof key !== 'string' || !key || typeof value !== 'string') throw new TypeError('推送进度需要非空键和字符串值')
    data[key] = value
  }
  await db.run(`INSERT INTO pushState (key, value, expiresAt)
    SELECT key, value, ? FROM json_each(?) WHERE true
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, expiresAt = excluded.expiresAt`,
  [expiresAt, JSON.stringify(data)])
  db.afterCommit(() => {
    for (const [key, value] of Object.entries(data)) remember(key, value, expiresAt)
  })
}

export async function get (key) {
  return (await readMany([key]))[0]
}

export function set (key, value, ttl) {
  return writeMany([[key, value]], ttl)
}

export async function del (key) {
  const { changes } = await db.run('DELETE FROM pushState WHERE key = ?', [key])
  db.afterCommit(() => memory.delete(key))
  return changes
}
