import { service } from '../../components/services/registry.js'
import * as db from './base.js'

/**
 * @typedef {Object} GameStatsColumns
 * @property {number} id
 * @property {string} userId 用户id
 * @property {string} groupId 群id
 * @property {string} botId 机器人id
 * @property {string} steamId steamId
 * @property {string} appid 游戏id
 * @property {string} name 游戏名称
 * @property {number} playTotal 游玩总次数
 * @property {number} playTime 游玩总时间
 */

/**
 * @typedef {Object} UserStatsColumns
 * @property {number} id
 * @property {string} userId 用户id
 * @property {string} groupId 群id
 * @property {string} botId 机器人id
 * @property {string} steamId steamId
 * @property {number} playTotal 游玩总次数
 * @property {number} playTime 游玩总时间 单位秒
 * @property {number} onlineTotal 上线总次数
 * @property {number} onlineTime 在线总时间 单位秒
 */

const userKeys = ['userId', 'groupId', 'botId', 'steamId']
const gameKeys = [...userKeys, 'appid']

// 历史统计表只有普通索引。同一事务内先累加、再按需插入，不能假定存在唯一约束。
async function increment (tx, ids, increments, game) {
  const table = game ? 'gameStats' : 'userStats'
  const keys = game ? gameKeys : userKeys
  const values = game ? [...ids, game.appid] : ids
  const fields = Object.keys(increments)
  const now = new Date()
  const updates = fields.map(field => `${field} = ${field} + ?`)
  const where = keys.map(key => key + ' = ?').join(' AND ')
  const result = await tx.run(`UPDATE ${table} SET ${updates.join(', ')}, updatedAt = ? WHERE ${where}`,
    [...Object.values(increments), now, ...values])
  if (result.changes) return

  const row = { ...increments }
  if (game) row.name = game.name || game.appid
  if (row.playTime && !row.playTotal) row.playTotal = 1
  if (row.onlineTime && !row.onlineTotal) row.onlineTotal = 1
  const columns = [...keys, ...Object.keys(row), 'createdAt', 'updatedAt']
  await tx.run(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    [...values, ...Object.values(row), now, now])
}

export const record = service('db.stats.record', async function record ({ userId, groupId, botId, steamId }, events) {
  const ids = [userId, groupId, botId, steamId].map(String)
  const user = {}
  const games = new Map()
  for (const { field, value = 1, appid, name } of events) {
    if (!['playTotal', 'playTime', 'onlineTotal', 'onlineTime'].includes(field)) continue
    if (!Number.isSafeInteger(value) || value <= 0) continue
    user[field] = (user[field] || 0) + value
    if (field === 'playTotal' || field === 'playTime') {
      const id = String(appid)
      if (!games.has(id)) games.set(id, { name, increments: {} })
      const { increments } = games.get(id)
      increments[field] = (increments[field] || 0) + value
    }
  }
  if (!Object.keys(user).length) return false

  await db.transaction(async tx => {
    await increment(tx, ids, user)
    for (const [appid, { name, increments }] of games) {
      await increment(tx, ids, increments, { appid, name })
    }
  })
  return true
})

export function set (userId, groupId, botId, steamId, appid, name, field, value = 1) {
  return record({ userId, groupId, botId, steamId }, [{ appid, name, field, value: Number(value) }])
}

export function del (steamId, transaction) {
  async function remove (tx) {
    await tx.run('DELETE FROM userStats WHERE steamId = ?', [String(steamId)])
    await tx.run('DELETE FROM gameStats WHERE steamId = ?', [String(steamId)])
    return true
  }
  return transaction ? remove(transaction) : db.transaction(remove)
}

/**
 * 获取指定群的Topx: 游戏次数最多的x个游戏, 游戏时间最长的x个游戏, 上线次数最多的x个用户, 在线时间最长的x个用户, 总游戏次数最多的x个用户, 总游戏时间最长的x个用户
 * @param {string} groupId
 * @param {number} limit 获取的数量 默认10
 * @returns {Promise<{
 *   gamePlayTotal: Array<{ appid: string, name: string, steamId: string, playTotal: number }>,
 *   gamePlayTime: Array<{ appid: string, name: string, steamId: string, playTime: number }>,
 *   userOnlineTotal: Array<{ userId: string, botId: string, steamId: string, onlineTotal: number }>,
 *   userOnlineTime: Array<{ userId: string, botId: string, steamId: string, onlineTime: number }>,
 *   userPlayTotal: Array<{ userId: string, botId: string, steamId: string, playTotal: number }>,
 *   userPlayTime: Array<{ userId: string, botId: string, steamId: string, playTime: number }>
 * }>}
 */
export async function getAllByGroupId (groupId, limit = 10) {
  const params = [String(groupId), limit]
  const result = {}
  for (const metric of ['playTotal', 'playTime', 'onlineTotal', 'onlineTime']) {
    const suffix = metric[0].toUpperCase() + metric.slice(1)
    result['user' + suffix] = await db.all(`SELECT userId, botId, steamId, ${metric}
      FROM userStats WHERE groupId = ? ORDER BY ${metric} DESC, id LIMIT ?`, params)
    if (metric.startsWith('play')) {
      result['game' + suffix] = await db.all(`SELECT botId, steamId, appid, name, SUM(${metric}) AS ${metric}
        FROM gameStats WHERE groupId = ? GROUP BY appid ORDER BY SUM(${metric}) DESC, appid LIMIT ?`, params)
    }
  }
  return result
}
