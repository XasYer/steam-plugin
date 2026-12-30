import _ from 'lodash'
import { LruCache } from '../utils/cache.js'
import * as db from './base.js'
import { row } from './rows.js'

/**
 * @typedef {Object} GameColumns
 * @property {string} appid appid
 * @property {string} name 游戏名称
 * @property {string} community 社区icon
 * @property {string} header header图片
 */

const memory = new LruCache(2000, 30 * 60 * 1000)

export async function add (games) {
  if (!games) return []
  const list = Array.isArray(games) ? games : games.appid != null ? [games] : Object.values(games)
  const rows = _.uniqBy(list.filter(game => game?.appid != null).map(game => ({
    appid: String(game.appid), name: game.name, community: game.community, header: game.header
  })), 'appid')
  for (const batch of _.chunk(rows, 100)) {
    const now = new Date()
    const values = batch.flatMap(game => [game.appid, game.name, game.community ?? '0', game.header ?? '0', now, now])
    await db.run(`INSERT INTO game (appid, name, community, header, createdAt, updatedAt)
      VALUES ${batch.map(() => '(?, ?, ?, ?, ?, ?)').join(', ')}
      ON CONFLICT(appid) DO UPDATE SET name = excluded.name, community = excluded.community,
        header = excluded.header, updatedAt = excluded.updatedAt`, values)
    db.afterCommit(() => { for (const game of batch) memory.delete(game.appid) })
  }
  return rows
}

export async function get (appids) {
  if (!Array.isArray(appids)) appids = [appids]
  const result = {}
  const missing = []
  // 事务内必须看到自身未提交的写入，也不能把这些数据发布到共享缓存。
  const cache = !db.inTransaction()
  for (const appid of new Set(appids.map(String))) {
    const hit = cache && memory.get(appid)
    if (hit) result[appid] = { ...hit }
    else missing.push(appid)
  }
  if (missing.length) {
    const games = await db.all('SELECT * FROM game WHERE appid IN (SELECT value FROM json_each(?))', [JSON.stringify(missing)])
    for (const item of games) {
      const game = row(item)
      if (cache) memory.set(game.appid, game)
      result[game.appid] = { ...game }
    }
  }
  return result
}

export async function set (appid, info = {}) {
  appid = String(appid)
  const keys = ['name', 'community', 'header'].filter(key => info[key] !== undefined)
  if (!keys.length) return false
  const { changes } = await db.run(`UPDATE game SET ${keys.map(key => key + ' = ?').join(', ')}, updatedAt = ?
    WHERE appid = ?`, [...keys.map(key => info[key]), new Date(), appid])
  db.afterCommit(() => memory.delete(appid))
  return changes > 0
}
