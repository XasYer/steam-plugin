import { legacyChannels } from './migrate.js'
import { findPushes, removePushes, savePush } from './pushQuery.js'

// 频道是参数而非 SQL 标识符，只有历史表可以使用预先声明的物理表名。
function source (channel, scope) {
  if (typeof channel !== 'string' || !/^[\w.-]{1,100}$/.test(channel)) throw new Error('无效的订阅频道')
  // 公开的退订和查询只接受单个目标，不能把数组传给底层的批量条件。
  if (Object.values(scope).some(Array.isArray)) throw new Error('订阅条件只能指定单个目标')
  if (Object.hasOwn(legacyChannels, channel)) return [legacyChannels[channel], scope]
  return ['extensionPush', { channel, ...scope }]
}

export function add (channel, userId, steamId, botId, groupId, transaction) {
  const [table, scope] = source(channel, { userId, steamId, botId, groupId })
  return savePush(table, scope, { transaction })
}

export function del (channel, userId, steamId, botId, groupId, transaction) {
  const [table, scope] = source(channel, { userId, steamId, botId, groupId })
  return removePushes(table, scope, transaction)
}

export function getAllByGroupId (channel, groupId) {
  const [table, scope] = source(channel, { groupId })
  return findPushes(table, { scope })
}

export function getAll (channel, filter = true) {
  const [table, scope] = source(channel, {})
  return findPushes(table, { filter, scope })
}
