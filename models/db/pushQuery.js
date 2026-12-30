import { Config } from '#components'
import * as db from './base.js'
import { row } from './rows.js'
import { legacyChannels } from './migrate.js'

const switches = ['play', 'state', 'inventory', 'wishlist']
const personal = ['userId', 'steamId', 'botId', 'groupId']
export const subscriptionTables = Object.freeze(['extensionPush', ...Object.values(legacyChannels)])
const tables = {
  push: personal,
  ...Object.fromEntries(Object.values(legacyChannels).map(table => [table, personal])),
  extensionPush: ['channel', ...personal],
  priceChangePush: ['appid', 'botId', 'groupId']
}

// 表名和列名来自固定集合。名单作为一个 JSON 参数传递，大群也不会超出绑定参数上限。
function conditions (table, scope) {
  if (!Object.hasOwn(tables, table)) throw new Error('无效的推送表')
  const keys = tables[table].filter(key => Object.hasOwn(scope, key))
  const where = []
  const params = []
  for (const key of keys) {
    const value = scope[key]
    // 缺少条件时不能退化为更大范围的查询或删除。
    if (value == null) throw new Error('缺少推送条件 ' + key)
    if (Array.isArray(value)) {
      where.push(key + ' IN (SELECT value FROM json_each(?))')
      params.push(JSON.stringify(value.map(String)))
    } else {
      where.push(key + ' = ?')
      params.push(String(value))
    }
  }
  return { keys, where, params }
}

export async function findPushes (table, { filter, scope = {}, columns = {} }) {
  const { where, params } = conditions(table, scope)
  const flags = switches.filter(key => columns[key] !== undefined)
  if (flags.length) {
    where.push('(' + flags.map(key => key + ' = ?').join(' OR ') + ')')
    params.push(...flags.map(key => columns[key]))
  }
  // 仅定时推送应用黑白名单，订阅管理保留所有记录。白名单优先于黑名单。
  if (filter) {
    const { whiteGroupList, blackGroupList, whiteBotList, blackBotList } = Config.push
    for (const [key, allow, deny] of [['groupId', whiteGroupList, blackGroupList], ['botId', whiteBotList, blackBotList]]) {
      const ids = allow.length ? allow : deny
      if (ids.length) {
        where.push(`${key} ${allow.length ? 'IN' : 'NOT IN'} (SELECT value FROM json_each(?))`)
        params.push(JSON.stringify(ids.map(String)))
      }
    }
  }
  const clause = where.length ? ' WHERE ' + where.join(' AND ') : ''
  return (await db.all(`SELECT * FROM ${table}${clause} ORDER BY id`, params)).map(row)
}

// 旧表没有唯一约束。在同一个写事务里查重并保存，保留个人订阅未修改的开关。
export function savePush (table, scope, { columns, transaction }) {
  const { keys, where, params } = conditions(table, scope)
  if (keys.length !== tables[table].length || keys.some(key => Array.isArray(scope[key]))) throw new Error('推送条件不完整')
  const flags = switches.filter(key => columns?.[key] !== undefined)
  const values = flags.map(key => columns[key])
  async function write (tx) {
    const match = where.join(' AND ')
    const current = await tx.get(`SELECT * FROM ${table} WHERE ${match} LIMIT 1`, params)
    const now = new Date()
    if (!current) {
      const fields = [...keys, ...flags, 'createdAt', 'updatedAt']
      return row(await tx.get(`INSERT INTO ${table} (${fields.join(', ')})
        VALUES (${fields.map(() => '?').join(', ')}) RETURNING *`, [...params, ...values, now, now]))
    }
    if (!columns) return row(current)
    if (!flags.length) return 0
    const assignments = flags.map(key => key + ' = ?').join(', ')
    return (await tx.run(`UPDATE ${table} SET ${assignments}, updatedAt = ? WHERE ${match}`, [...values, now, ...params])).changes
  }
  return transaction ? write(transaction) : db.transaction(write)
}

export async function removePushes (table, scope, tx = db) {
  const { where, params } = conditions(table, scope)
  if (!where.length) throw new Error('缺少删除推送的条件')
  return (await tx.run(`DELETE FROM ${table} WHERE ${where.join(' AND ')}`, params)).changes
}
