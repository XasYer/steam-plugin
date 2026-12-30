import { hook } from '../../components/services/registry.js'
import * as db from './base.js'
import { delBySteamId } from './push.js'
import { del as deleteStats } from './stats.js'
import { removePushes, subscriptionTables } from './pushQuery.js'
import { row } from './rows.js'

/**
 * @typedef {Object} UserColumns
 * @property {number} id 表id
 * @property {string} userId 用户id
 * @property {string} steamId steamId
 * @property {boolean} isBind 是否绑定
 */

export function add (userId, steamId) {
  return db.transaction(async tx => {
    const now = new Date()
    await tx.run('UPDATE user SET isBind = 0, updatedAt = ? WHERE userId = ? AND isBind = 1', [now, String(userId)])
    return row(await tx.get(`INSERT INTO user (userId, steamId, isBind, createdAt, updatedAt)
      VALUES (?, ?, 1, ?, ?) RETURNING *`, [String(userId), String(steamId), now, now]))
  })
}

export function set (userId, steamId, isBind = true) {
  return db.transaction(async tx => {
    const ids = [String(userId), String(steamId)]
    const now = new Date()
    const target = await tx.get('SELECT id FROM user WHERE userId = ? AND steamId = ?', ids)
    if (!target) return [0]
    if (isBind) await tx.run('UPDATE user SET isBind = 0, updatedAt = ? WHERE userId = ? AND isBind = 1', [now, ids[0]])
    const { changes } = await tx.run('UPDATE user SET isBind = ?, updatedAt = ? WHERE id = ?', [isBind, now, target.id])
    return [changes]
  })
}

export function del (userId, steamId) {
  userId = String(userId)
  steamId = String(steamId)
  return db.transaction(async tx => {
    const target = await tx.get('DELETE FROM user WHERE userId = ? AND steamId = ? RETURNING isBind', [userId, steamId])
    if (!target) return 0
    if (target.isBind) {
      await tx.run(`UPDATE user SET isBind = 1, updatedAt = ?
        WHERE id = (SELECT id FROM user WHERE userId = ? ORDER BY id LIMIT 1)`, [new Date(), userId])
    }
    // 指令、后台和直接数据库调用共用此通知，最外层事务回滚时不触发。
    db.afterCommit(() => hook('binding.removed', { userId, steamId }))
    await delBySteamId(steamId, tx)
    await deleteStats(steamId, tx)
    for (const table of subscriptionTables) await removePushes(table, { userId, steamId }, tx)
    return 1
  })
}

export async function getBind (userId) {
  const account = await db.get('SELECT steamId FROM user WHERE userId = ? AND isBind = 1 ORDER BY id LIMIT 1', [String(userId)])
  return account?.steamId
}

export async function getBySteamId (steamId) {
  return row(await db.get('SELECT * FROM user WHERE steamId = ?', [String(steamId)]))
}

export async function getAllByUserId (userId) {
  return (await db.all('SELECT * FROM user WHERE userId = ? ORDER BY id', [String(userId)])).map(row)
}

export async function getAll () {
  return (await db.all('SELECT * FROM user ORDER BY id')).map(row)
}

export async function count () {
  return (await db.get('SELECT COUNT(*) AS count FROM user')).count
}
